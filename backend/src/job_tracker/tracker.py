"""Overview of every application with its job, history, interviews and tasks.

One read for the matrix, calendar and timeline, instead of N+1 calls from the client.
"""

from collections import defaultdict

from fastapi import APIRouter
from pydantic import BaseModel
from sqlmodel import select

from .db import SessionDep
from .models import Application, Interview, Job, StatusEvent, Task

router = APIRouter(tags=["tracker"])


class OverviewItem(BaseModel):
    application: Application
    job: Job
    history: list[StatusEvent]
    interviews: list[Interview]
    tasks: list[Task]


@router.get("/overview", response_model=list[OverviewItem])
def overview(session: SessionDep):
    def by_application(model, *order):
        grouped = defaultdict(list)
        for item in session.exec(select(model).order_by(*order)):
            grouped[item.application_id].append(item)
        return grouped

    history = by_application(StatusEvent, StatusEvent.changed_at)
    # SQLite sorts NULL first: unscheduled interviews / undated tasks lead their lists.
    interviews = by_application(Interview, Interview.scheduled_at, Interview.id)
    tasks = by_application(Task, Task.due_on, Task.id)
    rows = session.exec(select(Application, Job).join(Job)).all()
    return [
        OverviewItem(
            application=application,
            job=job,
            history=history[application.id],
            interviews=interviews[application.id],
            tasks=tasks[application.id],
        )
        for application, job in rows
    ]
