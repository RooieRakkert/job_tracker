"""Save job listings (URL, pasted text or a saved HTML page) as jobs with a local backup.

There is no LLM here: fields are prefilled only from structured data in the page
(schema.org JobPosting JSON-LD, og:title, <title>). Claude Code parses the rest later
via GET /api/jobs/unparsed, see CLAUDE.md.
"""

import html as htmllib
import json
import re
from collections.abc import Callable
from datetime import datetime
from html.parser import HTMLParser
from typing import Any
from urllib.parse import urldefrag, urlparse

import httpx2
from fastapi import APIRouter, HTTPException, Response
from pydantic import BaseModel
from sqlmodel import Session, col, or_, select

from .crud import get_or_404
from .db import SessionDep
from .models import Job, ListingSnapshot

USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)
ASK_FOR_COPY = "Paste the listing text or upload the saved HTML page instead."
LOGIN_PATH = re.compile(r"authwall|login|signin|sign-in|checkpoint|/uas/", re.I)
MIN_TEXT = 200  # less readable text than this means a login wall or a JavaScript-only page


# --- HTML to text + metadata, in one pass with the stdlib parser -----------------------

SKIP_TAGS = {"script", "style", "noscript", "template", "svg", "head", "nav", "footer", "iframe"}
BLOCK_TAGS = {
    "p", "div", "br", "hr", "li", "ul", "ol", "dl", "dt", "dd", "tr", "table", "pre",
    "section", "article", "main", "header", "aside", "blockquote",
    "h1", "h2", "h3", "h4", "h5", "h6",
}  # fmt: skip


class Page(HTMLParser):
    def __init__(self, html: str) -> None:
        super().__init__()
        self.parts: list[str] = []
        self.skip = 0
        self.capture: str | None = None  # "title" or "ld" while inside those elements
        self.title = ""
        self.meta: dict[str, str] = {}
        self.canonical: str | None = None
        self.saved_from: str | None = None
        self.ld_json: list[str] = []
        self.feed(html)
        self.close()

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        a = {k: v or "" for k, v in attrs}
        if tag == "body":
            self.skip = 0  # recover from a <head> that was never closed
        elif tag == "title":
            self.capture = "title"
        elif tag == "script" and "ld+json" in a.get("type", ""):
            self.capture = "ld"
            self.ld_json.append("")
        elif tag == "meta" and (key := a.get("property") or a.get("name")):
            self.meta.setdefault(key.lower(), a.get("content", "").strip())
        elif tag == "link" and "canonical" in a.get("rel", "").lower():
            self.canonical = a.get("href")
        if tag in SKIP_TAGS:
            self.skip += 1
        elif not self.skip and tag in BLOCK_TAGS:
            self.parts.append("\n- " if tag == "li" else "\n")

    def handle_endtag(self, tag: str) -> None:
        if tag in ("title", "script"):
            self.capture = None
        if tag in SKIP_TAGS:
            self.skip = max(0, self.skip - 1)
        elif not self.skip and tag in BLOCK_TAGS and tag != "li":  # keep list items together
            self.parts.append("\n")

    def handle_data(self, data: str) -> None:
        if self.capture == "title":
            self.title += data
        elif self.capture == "ld":
            self.ld_json[-1] += data
        elif not self.skip:
            self.parts.append(data)

    def handle_comment(self, data: str) -> None:
        # Chrome / Edge "Save page as" leave <!-- saved from url=(0042)https://... -->
        if m := re.search(r"saved from url=\(\d+\)(\S+)", data):
            self.saved_from = m.group(1)

    @property
    def text(self) -> str:
        lines = [" ".join(line.split()) for line in "".join(self.parts).splitlines()]
        return re.sub(r"\n{3,}", "\n\n", "\n".join(lines)).strip()

    @property
    def url(self) -> str | None:
        for candidate in (self.canonical, self.meta.get("og:url"), self.saved_from):
            if candidate and candidate.startswith(("http://", "https://")):
                return candidate
        return None


def html_to_text(html: str) -> str:
    return Page(html).text


# --- Prefill from structured data ------------------------------------------------------

PER_YEAR = {"YEAR": 1, "MONTH": 12, "WEEK": 52}  # hourly/daily rates are too ambiguous


def find_job_posting(ld_blocks: list[str]) -> dict[str, Any]:
    for raw in ld_blocks:
        try:
            stack = [json.loads(raw, strict=False)]
        except ValueError:
            continue
        while stack:
            item = stack.pop()
            if isinstance(item, list):
                stack.extend(item)
            elif isinstance(item, dict):
                types = item.get("@type")
                if "JobPosting" in (types if isinstance(types, list) else [types]):
                    return item
                stack.extend(v for v in item.values() if isinstance(v, list | dict))
    return {}


def _name(value: Any) -> str | None:
    if isinstance(value, list):
        value = value[0] if value else None
    if isinstance(value, dict):
        value = value.get("name")
    if not value:
        return None
    return htmllib.unescape(str(value)).strip() or None


def _number(value: Any) -> int | None:
    try:
        return round(float(str(value).replace(",", "")))
    except ValueError:
        return None


def _location(posting: dict[str, Any]) -> str | None:
    places = posting.get("jobLocation")
    found = []
    for place in places if isinstance(places, list) else [places]:
        address = place.get("address") if isinstance(place, dict) else None
        if isinstance(address, dict):
            parts = (address.get("addressLocality"), _name(address.get("addressCountry")))
            address = ", ".join(str(p) for p in parts if p)
        if address:
            found.append(str(address))
    if posting.get("jobLocationType") == "TELECOMMUTE":
        found.append("Remote")
    return "; ".join(dict.fromkeys(found)) or None


def _salary(posting: dict[str, Any]) -> dict[str, Any]:
    salary = posting.get("baseSalary")
    if not isinstance(salary, dict):
        return {}
    value = salary.get("value")
    if not isinstance(value, dict):
        value = {"value": value}
    factor = PER_YEAR.get(str(value.get("unitText") or "YEAR").upper())
    low = _number(value.get("minValue", value.get("value")))
    high = _number(value.get("maxValue", value.get("value")))
    if not factor or not (low or high):
        return {}
    fields = {
        "pay_min": low * factor if low else None,
        "pay_max": high * factor if high else None,
        "pay_source": "listing",
    }
    if currency := salary.get("currency") or value.get("currency"):
        fields["pay_currency"] = str(currency)
    return fields


def prefill(page: Page, url: str | None) -> dict[str, Any]:
    """Job fields that can be read reliably without an LLM. Company and title always set."""
    posting = find_job_posting(page.ld_json)
    host = (urlparse(url).hostname or "").removeprefix("www.") if url else ""
    fields: dict[str, Any] = {
        "title": _name(posting.get("title"))
        or page.meta.get("og:title")
        or page.title.strip()
        or "Untitled listing",
        "company": _name(posting.get("hiringOrganization"))
        or page.meta.get("og:site_name")
        or host
        or "Unknown company",
        "url": url,
        **_salary(posting),
    }
    if location := _location(posting):
        fields["location"] = location
    if description := posting.get("description"):
        fields["description"] = html_to_text(htmllib.unescape(str(description))) or None
    return fields


# --- Fetching --------------------------------------------------------------------------


def fetch(url: str) -> str:
    """The page's HTML, or a 422 the UI turns into "paste the text or upload the page"."""
    try:
        response = httpx2.get(
            url,
            headers={"User-Agent": USER_AGENT, "Accept-Language": "en-US,en;q=0.9"},
            follow_redirects=True,
            timeout=15,
        )
    except httpx2.HTTPError as e:
        detail = f"Could not fetch the page ({type(e).__name__}). {ASK_FOR_COPY}"
        raise HTTPException(422, detail) from e
    if response.status_code in (401, 403, 429, 999) or LOGIN_PATH.search(response.url.path):
        raise HTTPException(
            422, f"The site wants a login or blocks automated access. {ASK_FOR_COPY}"
        )
    if response.status_code >= 400:
        raise HTTPException(422, f"The site answered HTTP {response.status_code}. {ASK_FOR_COPY}")
    if "html" not in response.headers.get("content-type", "text/html"):
        raise HTTPException(422, f"That URL is not an HTML page. {ASK_FOR_COPY}")
    return response.text


def clean_url(url: str | None) -> str | None:
    url = urldefrag(url.strip()).url if url else None
    if url and not url.startswith(("http://", "https://")):
        raise HTTPException(422, "The URL must start with http:// or https://")
    return url or None


# --- API -------------------------------------------------------------------------------


class IngestRequest(BaseModel):
    url: str | None = None
    text: str | None = None  # pasted listing text
    html: str | None = None  # contents of a saved .html page


class SnapshotInfo(BaseModel):
    id: int
    job_id: int
    source: str
    source_url: str | None
    fetched_at: datetime
    has_html: bool


class UnparsedJob(BaseModel):
    job: Job
    snapshot_id: int | None
    text: str | None  # latest snapshot text, the input for parsing


def ingest_router(on_job_created: Callable[[Session, Job], None]) -> APIRouter:
    """`on_job_created` is the regular job-creation hook (creates the Saved application)."""
    router = APIRouter(tags=["ingest"])

    @router.post("/jobs/ingest", response_model=Job, status_code=201)
    def ingest(payload: IngestRequest, session: SessionDep, response: Response):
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
            if source == "url" and len(text) < MIN_TEXT and not find_job_posting(page.ld_json):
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
            on_job_created(session, job)
        session.add(
            ListingSnapshot(job_id=job.id, source=source, source_url=url, html=html, text=text)
        )
        session.commit()
        session.refresh(job)
        return job

    @router.get("/jobs/unparsed", response_model=list[UnparsedJob])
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

    @router.get("/jobs/{job_id}/snapshots", response_model=list[SnapshotInfo])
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

    @router.get("/snapshots/{snapshot_id}", response_model=ListingSnapshot)
    def get_snapshot(snapshot_id: int, session: SessionDep):
        return get_or_404(session, ListingSnapshot, snapshot_id)

    return router
