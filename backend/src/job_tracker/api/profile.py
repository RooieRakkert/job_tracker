"""Your profile photo, shown on every resume. Drop a square JPEG/PNG at data/profile/photo.jpg."""

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse

from ..config import settings

router = APIRouter(tags=["profile"])


@router.get("/profile/photo")
def profile_photo() -> FileResponse:
    for name in ("photo.jpg", "photo.jpeg", "photo.png"):
        file = settings.data_dir / "profile" / name
        if file.is_file():
            return FileResponse(file, headers={"Cache-Control": "no-cache"})
    raise HTTPException(404, "No profile photo: put one at data/profile/photo.jpg")
