"""LockIN web application and backend APIs."""

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse

from classroom import router as classroom_router
from progress_storage import initialize_storage
from study_api import router as study_router


@asynccontextmanager
async def lifespan(_app):
    initialize_storage()
    yield


app = FastAPI(title="LockIN", lifespan=lifespan)
app.include_router(study_router)
app.include_router(classroom_router)

ROOT = Path(__file__).resolve().parent
ASSETS = {
    "index.html",
    "study.html",
    "student.html",
    "teacher.html",
    "api.js",
    "app.js",
    "classroom.js",
    "teacher.js",
    "home.js",
    "styles.css",
    "home.css",
    "classroom.css",
    "favicon.svg",
}


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/")
def home():
    return FileResponse(ROOT / "index.html")


@app.get("/{asset}")
def asset_file(asset: str):
    if asset not in ASSETS:
        raise HTTPException(404)
    return FileResponse(ROOT / asset)
