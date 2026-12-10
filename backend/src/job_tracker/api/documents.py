"""Resume versions (validated JSON content, duplicate, schema) and cover letters (Markdown)."""

from typing import Any

from fastapi import APIRouter, HTTPException
from pydantic import ValidationError
from sqlmodel import Session

from ..crud import crud_router, get_or_404
from ..db import SessionDep
from ..models import CoverLetter, CoverLetterBase, ResumeVersion, ResumeVersionBase
from ..resume import Resume, validate_content
from ..schemas import DuplicateRequest, ResumeVersionCreate


def _resume_updating(_session: Session, _item: ResumeVersion, changes: dict[str, Any]) -> None:
    if changes.get("content") is not None:
        try:
            validate_content(changes["content"])
        except ValidationError as e:
            raise HTTPException(422, e.errors(include_url=False, include_context=False)) from e


router = APIRouter()


@router.get("/resumes/schema", tags=["resumes"])
def resume_schema() -> dict[str, Any]:
    """JSON schema of `ResumeVersion.content` (as a JSON string)."""
    return Resume.model_json_schema()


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
router.include_router(
    crud_router(CoverLetter, CoverLetterBase, "cover-letters", filters=["job_id"])
)
