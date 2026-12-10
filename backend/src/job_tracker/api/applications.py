"""Applications and everything that hangs off them: status history, interviews, tasks.

Every application moves on its own timeline, so the whole tracker is one read: `/overview`.
"""

from collections import defaultdict
from datetime import timedelta
from typing import Any

from fastapi import APIRouter, HTTPException
from sqlmodel import Session, select

from ..crud import crud_router
from ..db import SessionDep
from ..models import (
    Application,
    ApplicationBase,
    Interview,
    InterviewBase,
    Job,
    Status,
    StatusEvent,
    StatusEventBase,
    Task,
    TaskBase,
)
from ..schemas import OverviewItem, StatusEventUpdate

# --- Hooks: keep the tracker consistent without extra client calls ----------------------


def create_application(session: Session, job: Job) -> None:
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


# --- Editable status history -------------------------------------------------------------
# The history is the source of truth for dates: after any change the application's current
# status (latest event) and applied date (earliest "Applied" event) are recomputed from it.


def _sync_application(session: Session, application_id: int) -> None:
    application = session.get(Application, application_id)
    events = session.exec(
        select(StatusEvent)
        .where(StatusEvent.application_id == application_id)
        .order_by(StatusEvent.changed_at, StatusEvent.id)
    ).all()
    if application is None or not events:
        return
    # "Saved" is where an application starts: when you note progress that happened before you
    # saved the job in the tracker (e.g. applied last week), Saved moves back to just before it.
    progress = [e.changed_at for e in events if e.status != Status.SAVED]
    if progress:
        start = min(progress) - timedelta(minutes=1)
        for event in events:
            if event.status == Status.SAVED and event.changed_at > start:
                event.changed_at = start
                session.add(event)
        events.sort(key=lambda e: (e.changed_at, e.id))
    application.status = events[-1].status
    applied = next((e for e in events if e.status == Status.APPLIED), None)
    if applied:
        application.applied_on = applied.changed_at.date()
    session.add(application)


def _get_event(session: Session, event_id: int) -> StatusEvent:
    event = session.get(StatusEvent, event_id)
    if event is None:
        raise HTTPException(404, f"StatusEvent {event_id} not found")
    return event


history = APIRouter(tags=["history"])


@history.get("/applications/{application_id}/history", response_model=list[StatusEvent])
def application_history(application_id: int, session: SessionDep):
    stmt = (
        select(StatusEvent)
        .where(StatusEvent.application_id == application_id)
        .order_by(StatusEvent.changed_at, StatusEvent.id)
    )
    return session.exec(stmt).all()


@history.post("/applications/{application_id}/history", response_model=StatusEvent, status_code=201)
def add_status_event(application_id: int, body: StatusEventBase, session: SessionDep):
    if session.get(Application, application_id) is None:
        raise HTTPException(404, f"Application {application_id} not found")
    event = StatusEvent.model_validate(body, update={"application_id": application_id})
    session.add(event)
    session.flush()
    _sync_application(session, application_id)
    session.commit()
    session.refresh(event)
    return event


@history.patch("/status-events/{event_id}", response_model=StatusEvent)
def update_status_event(event_id: int, body: StatusEventUpdate, session: SessionDep):  # type: ignore[valid-type]
    event = _get_event(session, event_id)
    event.sqlmodel_update(body.model_dump(exclude_unset=True))
    session.add(event)
    session.flush()
    _sync_application(session, event.application_id)
    session.commit()
    session.refresh(event)
    return event


@history.delete("/status-events/{event_id}", status_code=204)
def delete_status_event(event_id: int, session: SessionDep) -> None:
    event = _get_event(session, event_id)
    remaining = session.exec(
        select(StatusEvent).where(StatusEvent.application_id == event.application_id)
    ).all()
    if len(remaining) <= 1:
        raise HTTPException(409, "An application needs at least one status in its history")
    application_id = event.application_id
    session.delete(event)
    session.flush()
    _sync_application(session, application_id)
    session.commit()


# --- Overview ----------------------------------------------------------------------------

overview = APIRouter(tags=["overview"])


@overview.get("/overview", response_model=list[OverviewItem])
def get_overview(session: SessionDep):
    """One read for the matrix, calendar and timeline, instead of N+1 calls from the client."""

    def by_application(model, *order):
        grouped = defaultdict(list)
        for item in session.exec(select(model).order_by(*order)):
            grouped[item.application_id].append(item)
        return grouped

    events = by_application(StatusEvent, StatusEvent.changed_at)
    # SQLite sorts NULL first: unscheduled interviews / undated tasks lead their lists.
    interviews = by_application(Interview, Interview.scheduled_at, Interview.id)
    tasks = by_application(Task, Task.due_on, Task.id)
    rows = session.exec(select(Application, Job).join(Job)).all()
    return [
        OverviewItem(
            application=application,
            job=job,
            history=events[application.id],
            interviews=interviews[application.id],
            tasks=tasks[application.id],
        )
        for application, job in rows
    ]


# --- Routers ---------------------------------------------------------------------------

router = APIRouter()
router.include_router(
    crud_router(
        Application,
        ApplicationBase,
        "applications",
        filters=["job_id", "status"],
        after_create=_application_created,
        before_update=_application_updating,
    )
)
router.include_router(history)
router.include_router(overview)
router.include_router(
    crud_router(Interview, InterviewBase, "interviews", filters=["application_id"])
)
router.include_router(crud_router(Task, TaskBase, "tasks", filters=["application_id", "done"]))
