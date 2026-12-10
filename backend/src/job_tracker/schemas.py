"""API request/response models that are not tables.

Convention: tables and their user-editable fields (`*Base`) live in models.py; every other
Pydantic model the API accepts or returns lives here, so there is one place to look.
(The resume JSON format is its own module: resume.py.)
"""

from datetime import datetime
from typing import Any

from pydantic import BaseModel, create_model, field_validator
from sqlmodel import SQLModel

from .models import (
    Application,
    Interview,
    Job,
    ResumeVersionBase,
    RoleType,
    StatusEvent,
    StatusEventBase,
    Task,
)
from .resume import validate_content


def partial_model(model: type[SQLModel]) -> type[BaseModel]:
    """Same fields as `model`, all optional: the body of a PATCH request."""
    fields: dict[str, Any] = {
        name: (field.annotation | None, None) for name, field in model.model_fields.items()
    }
    return create_model(f"{model.__name__}Update", **fields)


# Status history
StatusEventUpdate = partial_model(StatusEventBase)


class OverviewItem(BaseModel):
    """An application with everything the matrix, calendar and timeline need."""

    application: Application
    job: Job
    history: list[StatusEvent]
    interviews: list[Interview]
    tasks: list[Task]


# Listings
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


# Resumes
class ResumeVersionCreate(ResumeVersionBase):
    """Create body: `content` must be empty (a blank draft) or a valid resume JSON string."""

    @field_validator("content")
    @classmethod
    def _content(cls, value: str) -> str:
        return validate_content(value)


class DuplicateRequest(BaseModel):
    """Fields that override the copy when duplicating a resume version."""

    name: str | None = None
    role_type: RoleType | None = None
    job_id: int | None = None
    notes: str | None = None


__all__ = [
    "DuplicateRequest",
    "IngestRequest",
    "OverviewItem",
    "ResumeVersionCreate",
    "SnapshotInfo",
    "StatusEventUpdate",
    "UnparsedJob",
    "partial_model",
]
