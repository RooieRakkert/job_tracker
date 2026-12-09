from typing import Any

from fastapi import APIRouter, HTTPException
from fastapi.responses import PlainTextResponse
from sqlmodel import Session, select

from . import documents
from .config import settings
from .crud import crud_router
from .db import SessionDep
from .ingest import ingest_router
from .models import (
    Application,
    ApplicationBase,
    CoverLetter,
    CoverLetterBase,
    Interview,
    InterviewBase,
    Job,
    JobBase,
    StatusEvent,
    Task,
    TaskBase,
)
from .tracker import router as tracker_router

# --- Hooks: keep the tracker consistent without extra client calls ----------------------


def _job_created(session: Session, job: Job) -> None:
    """Every saved job gets an application in status Saved, so it shows up in the matrix."""
    application = Application(job_id=job.id)
    session.add(application)
    session.flush()
    session.add(StatusEvent(application_id=application.id, status=application.status))


def _application_created(session: Session, application: Application) -> None:
    session.add(StatusEvent(application_id=application.id, status=application.status))


def _application_updating(session: Session, application: Application, changes: dict[str, Any]):
    new_status = changes.get("status")
    if new_status and new_status != application.status:
        session.add(StatusEvent(application_id=application.id, status=new_status))


# --- Routers ---------------------------------------------------------------------------

api = APIRouter(prefix="/api")


@api.get("/health")
def health() -> dict[str, Any]:
    return {"ok": True}


@api.get("/applications/{application_id}/history", response_model=list[StatusEvent])
def application_history(application_id: int, session: SessionDep):
    stmt = (
        select(StatusEvent)
        .where(StatusEvent.application_id == application_id)
        .order_by(StatusEvent.changed_at)
    )
    return session.exec(stmt).all()


# Before the jobs CRUD router, so /jobs/unparsed is not read as /jobs/{id}.
api.include_router(ingest_router(on_job_created=_job_created))
api.include_router(crud_router(Job, JobBase, "jobs", after_create=_job_created))
api.include_router(
    crud_router(
        Application,
        ApplicationBase,
        "applications",
        filters=["job_id", "status"],
        after_create=_application_created,
        before_update=_application_updating,
    )
)
api.include_router(crud_router(Interview, InterviewBase, "interviews", filters=["application_id"]))
api.include_router(crud_router(Task, TaskBase, "tasks", filters=["application_id", "done"]))
api.include_router(documents.router)  # resumes: validated JSON content, duplicate, schema
api.include_router(crud_router(CoverLetter, CoverLetterBase, "cover-letters", filters=["job_id"]))
api.include_router(tracker_router)


# --- Study notes: plain Markdown files under /study, so new topics are just new files --


@api.get("/study")
def list_study_notes() -> list[dict[str, str]]:
    root = settings.study_dir
    return [
        {"path": p.relative_to(root).as_posix(), "title": p.stem.replace("-", " ").title()}
        for p in sorted(root.rglob("*.md"))
    ]


@api.get("/study/{path:path}", response_class=PlainTextResponse)
def read_study_note(path: str) -> str:
    root = settings.study_dir.resolve()
    file = (root / path).resolve()
    if not file.is_relative_to(root) or file.suffix != ".md" or not file.is_file():
        raise HTTPException(404, "Note not found")
    return file.read_text(encoding="utf-8")
