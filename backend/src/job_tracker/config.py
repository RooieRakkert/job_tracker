from pathlib import Path

from pydantic_settings import BaseSettings

# backend/src/job_tracker/config.py -> repository root
REPO_ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    """Paths can be overridden with environment variables (DATA_DIR, STUDY_DIR, ...)."""

    data_dir: Path = REPO_ROOT / "data"
    study_dir: Path = REPO_ROOT / "study"
    frontend_dist: Path = REPO_ROOT / "frontend" / "dist"


settings = Settings()
