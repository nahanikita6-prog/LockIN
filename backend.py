"""LockIN web application and study progress API."""

import os
import re
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

from geniffy_service import read_space, write_space
from classroom import initialize_classrooms, router as classroom_router
from progress_storage import ProgressConflict, initialize_storage, load_progress, save_progress


@asynccontextmanager
async def lifespan(app):
    initialize_storage()
    initialize_classrooms()
    yield


app = FastAPI(title="LockIN", lifespan=lifespan)
app.include_router(classroom_router)
ROOT = Path(__file__).resolve().parent
ASSETS = {
    "app.js", "curriculum.js", "subjects.js", "demo-class.js", "memory-store.js",
    "memory-sync.js", "progress-sync.js", "styles.css", "favicon.svg",
    "study.html", "student.html", "teacher.html", "classroom.js", "classroom.css", "home.css",
}


class ProgressPayload(BaseModel):
    profile: dict[str, Any]
    memory: dict[str, Any] = Field(default_factory=lambda: {"active": [], "mastered": []})
    version: int = Field(ge=0)


@app.get("/api/progress/{learner_id}")
def get_progress(learner_id: str):
    record = load_progress(learner_id)
    if record is None:
        raise HTTPException(404, "No saved progress for this profile.")
    return record


@app.put("/api/progress/{learner_id}")
def put_progress(learner_id: str, payload: ProgressPayload):
    if payload.profile.get("id") != learner_id:
        raise HTTPException(400, "The profile ID does not match.")
    try:
        return save_progress(learner_id, payload.profile, payload.memory, payload.version)
    except ProgressConflict:
        raise HTTPException(409, "This profile has a newer saved version.") from None


def learning_student(student: str):
    if not re.fullmatch(r"student-[0-9]+-[a-z0-9]+", student):
        raise HTTPException(400, "A learner profile is required.")
    return student


@app.get("/api/learning-memory")
def get_learning_memory(student: str = Query(...)):
    student = learning_student(student)
    if not os.environ.get("GENIFFY_API_KEY"):
        return {"mode": "local"}
    try:
        return {"mode": "geniffy", "space": read_space(student)}
    except (OSError, ValueError, KeyError, TypeError):
        raise HTTPException(502, "Geniffy could not be reached or its data could not be read.") from None


@app.put("/api/learning-memory")
def put_learning_memory(space: dict[str, Any], student: str = Query(...)):
    student = learning_student(student)
    if not os.environ.get("GENIFFY_API_KEY"):
        return {"mode": "local"}
    try:
        write_space(student, space)
        return {"mode": "geniffy"}
    except (OSError, ValueError, KeyError, TypeError):
        raise HTTPException(502, "Geniffy could not be reached.") from None


@app.get("/")
def home():
    return FileResponse(ROOT / "index.html")


@app.get("/{asset}")
def asset_file(asset: str):
    if asset not in ASSETS:
        raise HTTPException(404)
    return FileResponse(ROOT / asset)
