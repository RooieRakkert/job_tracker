from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from .config import settings
from .db import init_db
from .routers import api


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


app = FastAPI(title="Job Tracker", lifespan=lifespan)
app.include_router(api)

# In dev, Vite serves the frontend and proxies /api here. When the frontend has been
# built (Docker, or `npm run build`), serve it from this same process.
dist = settings.frontend_dist
if dist.is_dir():
    app.mount("/assets", StaticFiles(directory=dist / "assets"), name="assets")

    @app.get("/{_path:path}", include_in_schema=False)
    def spa(_path: str) -> FileResponse:
        if _path.startswith("api/"):
            raise HTTPException(404, "Not found")
        file = (dist / _path).resolve()
        if _path and file.is_file() and file.is_relative_to(dist.resolve()):
            return FileResponse(file)
        return FileResponse(dist / "index.html")
