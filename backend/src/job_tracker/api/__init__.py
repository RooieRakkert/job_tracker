"""The HTTP API, mounted at /api. One module per area; schemas are in ../schemas.py."""

from typing import Any

from fastapi import APIRouter

from . import applications, documents, jobs, profile, study

api = APIRouter(prefix="/api")


@api.get("/health")
def health() -> dict[str, Any]:
    return {"ok": True}


for module in (jobs, applications, documents, study, profile):
    api.include_router(module.router)
