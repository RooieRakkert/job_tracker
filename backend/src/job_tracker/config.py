from pathlib import Path

from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

# backend/src/job_tracker/config.py -> repository root
REPO_ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    """Settings come from environment variables or the gitignored .env in the repo root."""

    model_config = SettingsConfigDict(env_file=REPO_ROOT / ".env", extra="ignore")

    data_dir: Path = REPO_ROOT / "data"
    study_dir: Path = REPO_ROOT / "study"
    frontend_dist: Path = REPO_ROOT / "frontend" / "dist"

    # SecretStr keeps the key out of reprs and logs. Never print or log it.
    anthropic_api_key: SecretStr | None = None
    anthropic_model: str = "claude-sonnet-5-5"


settings = Settings()
