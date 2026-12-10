"""Jobs: CRUD, plus saving a listing (URL, pasted text or saved HTML) with a local backup."""

from fastapi import APIRouter, HTTPException, Response
from sqlmodel import col, or_, select

from .. import listing
from ..crud import crud_router, get_or_404
from ..db import SessionDep
from ..listing import ASK_FOR_COPY, Page, clean_url, fetch, find_job_posting, prefill
from ..models import Job, JobBase, ListingSnapshot
from ..schemas import IngestRequest, SnapshotInfo, UnparsedJob
from .applications import create_application

router = APIRouter()
ingest = APIRouter(tags=["ingest"])


@ingest.post("/jobs/ingest", response_model=Job, status_code=201)
def ingest_listing(payload: IngestRequest, session: SessionDep, response: Response):
    """Save a listing. Returns the new job (201), or the existing job with the same URL
    (200) after adding a fresh snapshot to it."""
    url = clean_url(payload.url)
    text = (payload.text or "").strip()
    if payload.html:
        source, html = "html_file", payload.html
    elif text:
        source, html = "paste", None
    elif url:
        source, html = "url", fetch(url)
    else:
        raise HTTPException(422, "Give a URL, pasted text or a saved HTML page.")

    page = Page(html or "")
    url = url or page.url
    if html:
        text = page.text
        if not text:
            raise HTTPException(422, f"No readable text found in that page. {ASK_FOR_COPY}")
        if source == "url" and len(text) < listing.MIN_TEXT and not find_job_posting(page.ld_json):
            raise HTTPException(
                422,
                "The page has almost no readable text: it probably needs a login or "
                f"JavaScript. {ASK_FOR_COPY}",
            )

    job = session.exec(select(Job).where(Job.url == url)).first() if url else None
    if job:
        response.status_code = 200
    else:
        job = Job.model_validate(prefill(page, url))
        session.add(job)
        session.flush()
        create_application(session, job)
    session.add(ListingSnapshot(job_id=job.id, source=source, source_url=url, html=html, text=text))
    session.commit()
    session.refresh(job)
    return job


@ingest.get("/jobs/unparsed", response_model=list[UnparsedJob])
def unparsed_jobs(session: SessionDep):
    """Jobs Claude Code still has to parse: no role type or no description yet."""
    jobs = session.exec(
        select(Job).where(
            or_(
                col(Job.role_type).is_(None),
                col(Job.description).is_(None),
                Job.description == "",
            )
        )
    ).all()
    result = []
    for job in jobs:
        snapshot = session.exec(
            select(ListingSnapshot)
            .where(ListingSnapshot.job_id == job.id)
            .order_by(col(ListingSnapshot.fetched_at).desc())
        ).first()
        result.append(
            UnparsedJob(
                job=job,
                snapshot_id=snapshot.id if snapshot else None,
                text=snapshot.text if snapshot else None,
            )
        )
    return result


@ingest.get("/jobs/{job_id}/snapshots", response_model=list[SnapshotInfo])
def job_snapshots(job_id: int, session: SessionDep):
    """Listing backups of a job, newest first, without the (large) html and text."""
    get_or_404(session, Job, job_id)
    rows = session.exec(
        select(
            ListingSnapshot.id,
            ListingSnapshot.job_id,
            ListingSnapshot.source,
            ListingSnapshot.source_url,
            ListingSnapshot.fetched_at,
            col(ListingSnapshot.html).is_not(None).label("has_html"),
        )
        .where(ListingSnapshot.job_id == job_id)
        .order_by(col(ListingSnapshot.fetched_at).desc(), col(ListingSnapshot.id).desc())
    ).all()
    return [SnapshotInfo.model_validate(row._mapping) for row in rows]


@ingest.get("/snapshots/{snapshot_id}", response_model=ListingSnapshot)
def get_snapshot(snapshot_id: int, session: SessionDep):
    return get_or_404(session, ListingSnapshot, snapshot_id)


# The ingest routes go first, so /jobs/unparsed is not read as /jobs/{id}.
router.include_router(ingest)
router.include_router(crud_router(Job, JobBase, "jobs", after_create=create_application))
