"""Resume versions: a validated JSON format for `ResumeVersion.content`, plus duplicate.

The frontend renders the JSON with its own A4 template (frontend/src/documents/), so the
backend only checks that the content has the right shape. Cover letters are plain Markdown
and use the generic CRUD router as is.
"""

from typing import Any

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, ValidationError, field_validator
from sqlmodel import Session

from .crud import crud_router, get_or_404
from .db import SessionDep
from .models import ResumeVersion, ResumeVersionBase, RoleType

# --- Resume format (mirrored by frontend/src/documents/resume.ts) ------------------------


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Contact(Strict):
    phone: str | None = None
    email: str | None = None
    location: str | None = None
    linkedin: str | None = None
    website: str | None = None


class Experience(Strict):
    role: str
    company: str
    start: str  # free text, e.g. "2021" or "Mar 2021"
    end: str = "current"
    location: str | None = None
    description: str | None = None  # one line under the title (team, company tagline)
    bullets: list[str] = []


class Education(Strict):
    degree: str
    school: str
    start: str
    end: str
    details: list[str] = []


class SkillGroup(Strict):
    name: str
    items: list[str]


class Language(Strict):
    name: str
    level: str | None = None


class Project(Strict):
    """Side projects, publications or talks."""

    title: str
    description: str | None = None
    date: str | None = None
    url: str | None = None


class Resume(Strict):
    name: str
    headline: str = ""
    photo: str | None = None  # image URL or data: URI
    contact: Contact = Contact()
    summary: list[str] = []  # paragraphs
    experience: list[Experience] = []
    education: list[Education] = []
    skills: list[str] = []
    technical_skills: list[SkillGroup] = []
    projects: list[Project] = []
    languages: list[Language] = []


def validate_content(content: str) -> str:
    """Empty content is allowed (a blank draft); anything else must be a valid Resume."""
    if content.strip():
        Resume.model_validate_json(content)
    return content


class ResumeVersionCreate(ResumeVersionBase):
    @field_validator("content")
    @classmethod
    def _content(cls, value: str) -> str:
        return validate_content(value)


def _resume_updating(_session: Session, _item: ResumeVersion, changes: dict[str, Any]) -> None:
    if changes.get("content") is not None:
        try:
            validate_content(changes["content"])
        except ValidationError as e:
            raise HTTPException(422, e.errors(include_url=False, include_context=False)) from e


# --- Routes ----------------------------------------------------------------------------

router = APIRouter()


@router.get("/resumes/schema", tags=["resumes"])
def resume_schema() -> dict[str, Any]:
    """JSON schema of `ResumeVersion.content` (as a JSON string)."""
    return Resume.model_json_schema()


class DuplicateRequest(BaseModel):
    name: str | None = None
    role_type: RoleType | None = None
    job_id: int | None = None
    notes: str | None = None


@router.post(
    "/resumes/{item_id}/duplicate", response_model=ResumeVersion, status_code=201, tags=["resumes"]
)
def duplicate_resume(item_id: int, session: SessionDep, payload: DuplicateRequest | None = None):
    """Copy a version (e.g. the base) into a new one; fields in the body override the copy."""
    source = get_or_404(session, ResumeVersion, item_id)
    fields = source.model_dump(include=set(ResumeVersionBase.model_fields))
    fields["name"] = f"{source.name} (copy)"
    fields.update(payload.model_dump(exclude_none=True) if payload else {})
    item = ResumeVersion.model_validate(fields)
    session.add(item)
    session.commit()
    session.refresh(item)
    return item


# Registered after the routes above so `/resumes/schema` is not taken for an id.
router.include_router(
    crud_router(
        ResumeVersion,
        ResumeVersionCreate,
        "resumes",
        filters=["job_id", "role_type"],
        before_update=_resume_updating,
    )
)
