"""Database schema.

Every application moves on its own timeline: status changes, interviews and tasks are
separate dated rows, so many applications can run in parallel and out of order.

Each table has a `*Base` class with the user-editable fields (also the create schema)
and a table class that adds the id and timestamps.
"""

from datetime import UTC, date, datetime
from enum import StrEnum

from sqlmodel import JSON, Column, Field, SQLModel


def utcnow() -> datetime:
    return datetime.now(UTC)


class RoleType(StrEnum):
    DATA_SCIENCE = "Data Science"
    ML_ENGINEERING = "ML Engineering"
    APPLIED_SCIENCE = "Applied Science"


class Seniority(StrEnum):
    SENIOR = "Senior"
    STAFF = "Staff"
    OTHER = "Other"


class Status(StrEnum):
    SAVED = "Saved"
    APPLIED = "Applied"
    RECRUITER_SCREEN = "Recruiter screen"
    INTERVIEWING = "Interviewing"
    OFFER = "Offer"
    REJECTED = "Rejected"
    WITHDRAWN = "Withdrawn"
    GHOSTED = "Ghosted"


# --- Jobs -----------------------------------------------------------------------------


class JobBase(SQLModel):
    company: str
    title: str
    url: str | None = None  # empty for jobs without a public listing
    source: str | None = None  # how it reached you, e.g. "Recruiter email", "Referral"
    contact: str | None = None  # who to talk to: name, email, profile link
    location: str = "Amsterdam, Netherlands"
    region: str = "Netherlands"
    role_type: RoleType | None = None
    seniority: Seniority | None = None
    yoe_min: int | None = None
    yoe_max: int | None = None
    tech_stack: list[str] = Field(default_factory=list, sa_column=Column(JSON))
    description: str | None = None  # Markdown
    pay_min: int | None = None  # yearly base, in pay_currency
    pay_max: int | None = None
    pay_currency: str = "EUR"
    pay_source: str | None = None  # e.g. "levels.fyi", "listing", "manual"


class Job(JobBase, table=True):
    id: int | None = Field(default=None, primary_key=True)
    created_at: datetime = Field(default_factory=utcnow)


class ListingSnapshot(SQLModel, table=True):
    """Full local backup of a listing, so it survives the posting going offline."""

    id: int | None = Field(default=None, primary_key=True)
    job_id: int = Field(foreign_key="job.id", index=True, ondelete="CASCADE")
    source: str  # "url", "paste" or "html_file"
    source_url: str | None = None
    html: str | None = None
    text: str
    fetched_at: datetime = Field(default_factory=utcnow)


# --- Applications ---------------------------------------------------------------------


class ApplicationBase(SQLModel):
    job_id: int = Field(foreign_key="job.id", unique=True, ondelete="CASCADE")
    status: Status = Status.SAVED
    applied_on: date | None = None
    resume_version_id: int | None = Field(
        default=None, foreign_key="resumeversion.id", ondelete="SET NULL"
    )
    cover_letter_id: int | None = Field(
        default=None, foreign_key="coverletter.id", ondelete="SET NULL"
    )
    notes: str | None = None


class Application(ApplicationBase, table=True):
    id: int | None = Field(default=None, primary_key=True)
    created_at: datetime = Field(default_factory=utcnow)


class StatusEventBase(SQLModel):
    """One step in an application's status history (the source of truth for its dates)."""

    status: Status
    changed_at: datetime = Field(default_factory=utcnow)
    note: str | None = None


class StatusEvent(StatusEventBase, table=True):
    id: int | None = Field(default=None, primary_key=True)
    application_id: int = Field(foreign_key="application.id", index=True, ondelete="CASCADE")


class InterviewBase(SQLModel):
    application_id: int = Field(foreign_key="application.id", index=True, ondelete="CASCADE")
    stage: str  # free text: "Recruiter screen", "Coding", "System design", "Onsite", ...
    scheduled_at: datetime | None = None  # unknown until planned
    duration_minutes: int | None = None
    location: str | None = None  # address or video link
    interviewers: str | None = None
    prep_notes: str | None = None  # Markdown, before the interview
    notes: str | None = None  # Markdown, during / after the interview
    outcome: str | None = None  # e.g. "Pending", "Passed", "Rejected"


class Interview(InterviewBase, table=True):
    id: int | None = Field(default=None, primary_key=True)


class TaskBase(SQLModel):
    """Something you need to do for an application by a date (prep, follow-up, take-home)."""

    application_id: int = Field(foreign_key="application.id", index=True, ondelete="CASCADE")
    title: str
    due_on: date | None = None
    done: bool = False


class Task(TaskBase, table=True):
    id: int | None = Field(default=None, primary_key=True)


# --- Documents ------------------------------------------------------------------------


class ResumeVersionBase(SQLModel):
    name: str
    role_type: RoleType | None = None
    job_id: int | None = Field(default=None, foreign_key="job.id", ondelete="SET NULL")
    content: str = ""  # structured resume content; format owned by the resume module
    notes: str | None = None


class ResumeVersion(ResumeVersionBase, table=True):
    id: int | None = Field(default=None, primary_key=True)
    created_at: datetime = Field(default_factory=utcnow)


class CoverLetterBase(SQLModel):
    job_id: int = Field(foreign_key="job.id", index=True, ondelete="CASCADE")
    content: str = ""  # Markdown


class CoverLetter(CoverLetterBase, table=True):
    id: int | None = Field(default=None, primary_key=True)
    created_at: datetime = Field(default_factory=utcnow)
