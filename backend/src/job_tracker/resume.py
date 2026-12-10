"""The resume content format: a validated JSON string in `ResumeVersion.content`.

The frontend renders it with its own A4 template; the backend only checks the shape.
Mirrored by frontend/src/features/documents/types.ts.
"""

from pydantic import BaseModel, ConfigDict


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
