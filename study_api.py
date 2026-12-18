"""Student study plan, focus sessions, quick checks, learning memory, and Geniffy sync APIs."""

from datetime import datetime, timezone
from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from auth import (
    clean_required,
    create_session,
    hash_password,
    normalize_email,
    optional_student,
    optional_teacher,
    require_student,
    revoke_session,
    verify_password,
)
from curriculum_data import CLASS_LEVELS, LANGUAGES, lesson_for, subjects_by_level, subjects_for
from geniffy_service import is_geniffy_enabled, read_space, write_space
from progress_storage import (
    Classroom,
    ClassroomActivity,
    ClassroomEnrollment,
    ClassroomSubmission,
    LearningMemory,
    StudentAccount,
    database_url,
    get_db,
    utcnow,
)

router = APIRouter(prefix="/api")


def _student_totals(student: StudentAccount) -> tuple[int, int]:
    total_seconds = sum(
        int(day.get("seconds", int(day.get("minutes", 0)) * 60))
        for day in (student.days or {}).values()
    )
    return total_seconds // 60, len(student.checks or [])


def _serialize_student(student: StudentAccount) -> dict[str, Any]:
    minutes, check_count = _student_totals(student)
    return {
        "id": student.id,
        "name": student.name,
        "email": student.email,
        "level": student.level,
        "subjects": list(student.subjects or [student.subject]),
        "subject": student.subject,
        "language": student.language,
        "goal": student.goal,
        "days": dict(student.days or {}),
        "checks": list(student.checks or []),
        "customLessons": dict(student.custom_lessons or {}),
        "focusDraft": student.focus_draft,
        "totalMinutes": minutes,
        "totalChecks": check_count,
    }


def _serialize_memory(mem: LearningMemory) -> dict[str, Any]:
    return {
        "id": mem.id,
        "questionId": mem.question_id,
        "level": mem.level,
        "subject": mem.subject,
        "topic": mem.topic,
        "prompt": mem.prompt,
        "correctAnswer": mem.correct_answer,
        "lastAnswer": mem.last_answer,
        "reasoning": mem.reasoning,
        "reviews": mem.reviews,
        "correctStreak": mem.correct_streak,
        "status": mem.status,
        "createdAt": mem.created_at.isoformat(),
        "lastSeenAt": mem.last_seen_at.isoformat(),
        "masteredAt": mem.mastered_at.isoformat() if mem.mastered_at else None,
    }


def _memories_payload(db: Session, student_id: str) -> dict[str, list[dict[str, Any]]]:
    rows = (
        db.query(LearningMemory)
        .filter(LearningMemory.student_id == student_id)
        .order_by(LearningMemory.last_seen_at.desc())
        .all()
    )
    return {
        "active": [_serialize_memory(m) for m in rows if m.status == "active"],
        "mastered": [_serialize_memory(m) for m in rows if m.status == "mastered"],
    }


def _sync_geniffy(db: Session, student: StudentAccount) -> dict[str, Any]:
    if not is_geniffy_enabled():
        return {"enabled": False, "synced": False, "error": None}
    space = _memories_payload(db, student.id)
    try:
        write_space(student.id, space)
        return {"enabled": True, "synced": True, "error": None}
    except (OSError, ValueError, KeyError, TypeError):
        return {"enabled": True, "synced": False, "error": "Geniffy is currently unreachable; saved in LockIN database."}


def _hydrate_from_geniffy_if_empty(db: Session, student: StudentAccount) -> dict[str, Any]:
    if not is_geniffy_enabled():
        return {"enabled": False, "synced": False, "error": None}
    existing = db.query(LearningMemory).filter(LearningMemory.student_id == student.id).count()
    if existing > 0:
        return {"enabled": True, "synced": True, "error": None}
    try:
        remote = read_space(student.id)
    except (OSError, ValueError, KeyError, TypeError):
        return {"enabled": True, "synced": False, "error": "Could not reach Geniffy; using LockIN database."}
    if not remote:
        return {"enabled": True, "synced": True, "error": None}

    now = utcnow()
    for status in ("active", "mastered"):
        for item in remote.get(status, []):
            qid = str(item.get("questionId") or "")
            if not qid:
                continue
            mem_id = f"{student.id}:{qid}"
            if db.get(LearningMemory, mem_id):
                continue
            db.add(
                LearningMemory(
                    id=mem_id,
                    student_id=student.id,
                    question_id=qid,
                    level=str(item.get("level") or student.level),
                    subject=str(item.get("subject") or student.subject),
                    topic=str(item.get("topic") or student.subject),
                    prompt=str(item.get("prompt") or ""),
                    correct_answer=str(item.get("correctAnswer") or ""),
                    last_answer=str(item.get("lastAnswer") or ""),
                    reasoning=str(item.get("reasoning") or ""),
                    reviews=int(item.get("reviews") or 0),
                    correct_streak=int(item.get("correctStreak") or 0),
                    status=status,
                    created_at=now,
                    last_seen_at=now,
                    mastered_at=now if status == "mastered" else None,
                    updated_at=now,
                )
            )
    db.commit()
    return {"enabled": True, "synced": True, "error": None}


def _classroom_summary_for_student(db: Session, student: StudentAccount) -> dict[str, Any]:
    enrollments = db.query(ClassroomEnrollment).filter_by(student_id=student.id).all()
    class_ids = [e.classroom_id for e in enrollments]
    if not class_ids:
        return {"enrolledCount": 0, "pendingCount": 0, "lessons": []}

    classrooms = {c.id: c for c in db.query(Classroom).filter(Classroom.id.in_(class_ids)).all()}
    activities = (
        db.query(ClassroomActivity)
        .filter(ClassroomActivity.classroom_id.in_(class_ids))
        .order_by(ClassroomActivity.created_at.desc())
        .all()
    )
    submitted_ids = {
        s.activity_id
        for s in db.query(ClassroomSubmission).filter_by(student_id=student.id).all()
    }
    pending = sum(
        1 for a in activities if a.kind in ("assignment", "test") and a.id not in submitted_ids
    )
    lessons = [
        {
            "id": a.id,
            "classroomId": a.classroom_id,
            "classroomName": classrooms[a.classroom_id].name if a.classroom_id in classrooms else "",
            "subject": classrooms[a.classroom_id].subject if a.classroom_id in classrooms else "",
            "title": a.title,
            "instructions": a.instructions,
            "notes": list(a.notes or []),
            "createdAt": a.created_at.isoformat(),
        }
        for a in activities
        if a.kind == "lesson"
    ]
    return {"enrolledCount": len(class_ids), "pendingCount": pending, "lessons": lessons}


def _workspace_payload(db: Session, student: StudentAccount, geniffy_status: dict | None = None) -> dict[str, Any]:
    db_url = database_url()
    db_kind = "postgresql" if db_url.startswith("postgresql") else "sqlite"
    return {
        "profile": _serialize_student(student),
        "lesson": lesson_for(student.level, student.subject, student.custom_lessons),
        "memories": _memories_payload(db, student.id),
        "classroomSummary": _classroom_summary_for_student(db, student),
        "storage": {
            "database": db_kind,
            "geniffy": geniffy_status or {"enabled": is_geniffy_enabled(), "synced": False, "error": None},
        },
    }


def _fold_open_focus(student: StudentAccount):
    draft = student.focus_draft
    if not draft:
        return
    duration = int(draft.get("durationSeconds") or 900)
    seconds_left = int(draft.get("secondsLeft") or duration)
    elapsed = max(0, duration - seconds_left)
    date_key = str(draft.get("dateKey") or datetime.now(timezone.utc).strftime("%Y-%m-%d"))
    days = dict(student.days or {})
    day = dict(days.get(date_key) or {"seconds": 0, "minutes": 0, "sessions": 0})
    day["seconds"] = int(day.get("seconds", 0)) + elapsed
    day["minutes"] = day["seconds"] // 60
    if elapsed > 0:
        day["sessions"] = int(day.get("sessions", 0)) + 1
    days[date_key] = day
    student.days = days
    student.focus_draft = None


def _normalize_subjects(subjects: list[str] | None, active_subject: str | None, level: str) -> tuple[list[str], str]:
    cleaned = []
    for item in subjects or []:
        s = item.strip()
        if s and s not in cleaned:
            if len(s) > 80:
                raise HTTPException(422, "Subject names must be 80 characters or fewer.")
            cleaned.append(s)
    if active_subject:
        primary = active_subject.strip()
        if len(primary) > 80:
            raise HTTPException(422, "Subject name must be 80 characters or fewer.")
        if primary and primary not in cleaned:
            cleaned.append(primary)
    if not cleaned:
        fallback = subjects_for(level)[0] if subjects_for(level) else "Mathematics"
        cleaned = [fallback]
    primary = active_subject.strip() if active_subject and active_subject.strip() in cleaned else cleaned[0]
    return cleaned, primary


class StudentRegisterInput(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    email: str = Field(min_length=3, max_length=160)
    password: str = Field(min_length=6, max_length=128)
    level: str = Field(default="Class 10")
    subjects: list[str] = Field(default_factory=lambda: ["Mathematics"], min_length=1, max_length=20)
    subject: str | None = None
    language: str = Field(default="English")
    goal: int = Field(default=30, ge=10, le=180)


class StudentLoginInput(BaseModel):
    email: str = Field(min_length=3, max_length=160)
    password: str = Field(min_length=1, max_length=128)


class StudentProfileUpdate(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    level: str = Field(default="Class 10")
    subjects: list[str] = Field(min_length=1, max_length=20)
    subject: str | None = None
    language: str = Field(default="English")
    goal: int = Field(ge=10, le=180)


class ActiveSubjectInput(BaseModel):
    subject: str = Field(min_length=1, max_length=80)


class CustomLessonInput(BaseModel):
    level: str = Field(min_length=1, max_length=32)
    subject: str = Field(min_length=1, max_length=80)
    title: str = Field(min_length=1, max_length=120)
    notes: list[str] = Field(min_length=1, max_length=30)
    questions: list[list[str]] = Field(min_length=3, max_length=3)


class FocusDraftInput(BaseModel):
    level: str | None = None
    subject: str | None = None
    dateKey: str | None = None
    secondsLeft: int = Field(ge=0, le=7200)
    durationSeconds: int = Field(default=900, ge=60, le=7200)


class FocusCompleteInput(BaseModel):
    dateKey: str = Field(min_length=8, max_length=16)
    elapsedSeconds: int = Field(ge=0, le=86400)
    completed: bool = True


class CheckAnswerInput(BaseModel):
    questionId: str = Field(min_length=1, max_length=160)
    level: str = Field(min_length=1, max_length=32)
    subject: str = Field(min_length=1, max_length=80)
    topic: str = Field(min_length=1, max_length=200)
    prompt: str = Field(min_length=1, max_length=1000)
    options: list[str] = Field(min_length=2, max_length=6)
    correctIndex: int = Field(ge=0, le=5)
    selectedIndex: int = Field(ge=0, le=5)
    explain: str = Field(default="", max_length=1000)
    reasoning: str = Field(default="", max_length=2000)


class CheckSummaryInput(BaseModel):
    date: str = Field(min_length=8, max_length=16)
    level: str = Field(min_length=1, max_length=32)
    subject: str = Field(min_length=1, max_length=80)
    kind: Literal["topic", "review", "retake"] = "topic"
    correct: int = Field(ge=0, le=50)
    total: int = Field(ge=1, le=50)


class MemoryCorrectInput(BaseModel):
    reasoning: str = Field(max_length=2000)


@router.get("/session")
def get_session_status(
    student: StudentAccount | None = Depends(optional_student),
    teacher=Depends(optional_teacher),
):
    return {
        "student": (
            {"id": student.id, "name": student.name, "email": student.email, "level": student.level, "subject": student.subject}
            if student
            else None
        ),
        "teacher": (
            {"id": teacher.id, "name": teacher.name, "email": teacher.email, "subjectFocus": teacher.subject_focus}
            if teacher
            else None
        ),
        "geniffyEnabled": is_geniffy_enabled(),
    }


@router.get("/curriculum")
def get_curriculum():
    return {
        "levels": CLASS_LEVELS,
        "languages": LANGUAGES,
        "subjectsByLevel": subjects_by_level(),
    }


@router.post("/student/auth/register", status_code=201)
def register_student(payload: StudentRegisterInput, response: Response, db: Session = Depends(get_db)):
    name = clean_required(payload.name, "Name", 80)
    email = normalize_email(payload.email)
    if db.query(StudentAccount).filter_by(email=email).first():
        raise HTTPException(409, "A student account with this email already exists.")
    level = payload.level if payload.level in CLASS_LEVELS else "Class 10"
    language = payload.language if payload.language in LANGUAGES else "English"
    subjects, primary = _normalize_subjects(payload.subjects, payload.subject, level)
    student = StudentAccount(
        name=name,
        email=email,
        password_hash=hash_password(payload.password),
        level=level,
        subjects=subjects,
        subject=primary,
        language=language,
        goal=payload.goal,
    )
    db.add(student)
    db.commit()
    db.refresh(student)
    create_session(db, response, student.id, "student")
    return _workspace_payload(db, student)


@router.post("/student/auth/login")
def login_student(payload: StudentLoginInput, response: Response, db: Session = Depends(get_db)):
    email = normalize_email(payload.email)
    student = db.query(StudentAccount).filter_by(email=email).first()
    if not student or not verify_password(payload.password, student.password_hash):
        raise HTTPException(401, "Invalid student email or password.")
    create_session(db, response, student.id, "student")
    geniffy_status = _hydrate_from_geniffy_if_empty(db, student)
    return _workspace_payload(db, student, geniffy_status)


@router.post("/student/auth/logout")
def logout_student(request: Request, response: Response, db: Session = Depends(get_db)):
    revoke_session(request, response, db, "student")
    return {"ok": True}


@router.get("/student/workspace")
def get_student_workspace(
    student: StudentAccount = Depends(require_student),
    db: Session = Depends(get_db),
):
    geniffy_status = _hydrate_from_geniffy_if_empty(db, student)
    return _workspace_payload(db, student, geniffy_status)


@router.put("/student/profile")
def update_student_profile(
    payload: StudentProfileUpdate,
    student: StudentAccount = Depends(require_student),
    db: Session = Depends(get_db),
):
    level = payload.level if payload.level in CLASS_LEVELS else "Class 10"
    language = payload.language if payload.language in LANGUAGES else "English"
    subjects, primary = _normalize_subjects(payload.subjects, payload.subject, level)
    if student.level != level or student.subject != primary:
        _fold_open_focus(student)
    student.name = clean_required(payload.name, "Name", 80)
    student.level = level
    student.subjects = subjects
    student.subject = primary
    student.language = language
    student.goal = payload.goal
    student.updated_at = utcnow()
    db.commit()
    db.refresh(student)
    return _workspace_payload(db, student)


@router.put("/student/active-subject")
def set_active_subject(
    payload: ActiveSubjectInput,
    student: StudentAccount = Depends(require_student),
    db: Session = Depends(get_db),
):
    subject = clean_required(payload.subject, "Subject", 80)
    subjects = list(student.subjects or [])
    if subject not in subjects:
        subjects.append(subject)
        student.subjects = subjects
    if student.subject != subject:
        _fold_open_focus(student)
        student.subject = subject
    student.updated_at = utcnow()
    db.commit()
    db.refresh(student)
    return _workspace_payload(db, student)


@router.put("/student/custom-lesson")
def save_custom_lesson(
    payload: CustomLessonInput,
    student: StudentAccount = Depends(require_student),
    db: Session = Depends(get_db),
):
    level = payload.level if payload.level in CLASS_LEVELS else student.level
    subject = clean_required(payload.subject, "Subject", 80)
    title = clean_required(payload.title, "Topic name", 120)
    notes = [line.strip() for line in payload.notes if line.strip()]
    if not notes:
        raise HTTPException(422, "Add at least one study note.")
    cleaned_questions = []
    for row in payload.questions:
        if len(row) != 5 or any(not cell.strip() for cell in row):
            raise HTTPException(422, "Fill every field for all three questions.")
        cells = [cell.strip() for cell in row]
        if len({cells[1].lower(), cells[2].lower(), cells[3].lower()}) != 3:
            raise HTTPException(422, "Use three different answers for each question.")
        cleaned_questions.append(cells)

    lessons = dict(student.custom_lessons or {})
    lessons[f"{level}|{subject}"] = {
        "title": title,
        "notes": notes,
        "questions": cleaned_questions,
    }
    student.custom_lessons = lessons
    student.updated_at = utcnow()
    db.commit()
    db.refresh(student)
    return _workspace_payload(db, student)


@router.put("/student/focus-draft")
def save_focus_draft(
    payload: FocusDraftInput | None = None,
    student: StudentAccount = Depends(require_student),
    db: Session = Depends(get_db),
):
    student.focus_draft = payload.model_dump() if payload else None
    student.updated_at = utcnow()
    db.commit()
    return {"focusDraft": student.focus_draft}


@router.delete("/student/focus-draft")
def clear_focus_draft(
    student: StudentAccount = Depends(require_student),
    db: Session = Depends(get_db),
):
    student.focus_draft = None
    student.updated_at = utcnow()
    db.commit()
    return {"focusDraft": None}


@router.post("/student/focus-complete")
def complete_focus_session(
    payload: FocusCompleteInput,
    student: StudentAccount = Depends(require_student),
    db: Session = Depends(get_db),
):
    days = dict(student.days or {})
    day = dict(days.get(payload.dateKey) or {"seconds": 0, "minutes": 0, "sessions": 0})
    day["seconds"] = int(day.get("seconds", 0)) + payload.elapsedSeconds
    day["minutes"] = day["seconds"] // 60
    if payload.elapsedSeconds > 0 or payload.completed:
        day["sessions"] = int(day.get("sessions", 0)) + 1
    days[payload.dateKey] = day
    student.days = days
    student.focus_draft = None
    student.updated_at = utcnow()
    db.commit()
    db.refresh(student)
    return _workspace_payload(db, student)


@router.post("/student/check-answer")
def submit_check_answer(
    payload: CheckAnswerInput,
    student: StudentAccount = Depends(require_student),
    db: Session = Depends(get_db),
):
    if payload.correctIndex >= len(payload.options) or payload.selectedIndex >= len(payload.options):
        raise HTTPException(422, "Selected answer is out of range.")
    correct = payload.selectedIndex == payload.correctIndex
    reasoning = payload.reasoning.strip()
    if not correct and not reasoning:
        raise HTTPException(422, "Please share why you chose that answer or mark it as unsure.")

    now = utcnow()
    mem_id = f"{student.id}:{payload.questionId}"
    mem = db.get(LearningMemory, mem_id)
    mastery = None

    if correct:
        if mem and mem.status == "active":
            mem.reviews += 1
            mem.correct_streak += 1
            mem.last_seen_at = now
            mem.updated_at = now
            if mem.correct_streak >= 2:
                mem.status = "mastered"
                mem.mastered_at = now
                mastery = {"mastered": True, "correctStreak": mem.correct_streak}
            else:
                mastery = {"mastered": False, "correctStreak": mem.correct_streak}
            db.commit()
    else:
        if not mem:
            mem = LearningMemory(
                id=mem_id,
                student_id=student.id,
                question_id=payload.questionId,
                level=payload.level,
                subject=payload.subject,
                topic=payload.topic,
                prompt=payload.prompt,
                correct_answer=payload.options[payload.correctIndex],
                created_at=now,
            )
            db.add(mem)
        mem.level = payload.level
        mem.subject = payload.subject
        mem.topic = payload.topic
        mem.prompt = payload.prompt
        mem.correct_answer = payload.options[payload.correctIndex]
        mem.last_answer = payload.options[payload.selectedIndex]
        mem.reasoning = reasoning
        mem.correct_streak = 0
        mem.status = "active"
        mem.mastered_at = None
        mem.last_seen_at = now
        mem.updated_at = now
        db.commit()

    geniffy_status = _sync_geniffy(db, student)
    return {
        "correct": correct,
        "mastery": mastery,
        "memories": _memories_payload(db, student.id),
        "geniffy": geniffy_status,
    }


@router.post("/student/checks")
def record_check_summary(
    payload: CheckSummaryInput,
    student: StudentAccount = Depends(require_student),
    db: Session = Depends(get_db),
):
    checks = list(student.checks or [])
    checks.append(payload.model_dump())
    student.checks = checks
    student.updated_at = utcnow()
    db.commit()
    db.refresh(student)
    return _workspace_payload(db, student)


@router.put("/student/memories/{memory_id}")
def correct_memory(
    memory_id: str,
    payload: MemoryCorrectInput,
    student: StudentAccount = Depends(require_student),
    db: Session = Depends(get_db),
):
    mem = db.get(LearningMemory, memory_id)
    if not mem or mem.student_id != student.id:
        raise HTTPException(404, "Learning memory not found.")
    mem.reasoning = payload.reasoning.strip() or "No explanation recorded yet."
    mem.updated_at = utcnow()
    db.commit()
    geniffy_status = _sync_geniffy(db, student)
    return {"memories": _memories_payload(db, student.id), "geniffy": geniffy_status}


@router.delete("/student/memories/{memory_id}")
def forget_memory(
    memory_id: str,
    student: StudentAccount = Depends(require_student),
    db: Session = Depends(get_db),
):
    mem = db.get(LearningMemory, memory_id)
    if not mem or mem.student_id != student.id:
        raise HTTPException(404, "Learning memory not found.")
    db.delete(mem)
    db.commit()
    geniffy_status = _sync_geniffy(db, student)
    return {"memories": _memories_payload(db, student.id), "geniffy": geniffy_status}


@router.post("/student/memories/sync-geniffy")
def retry_geniffy_sync(
    student: StudentAccount = Depends(require_student),
    db: Session = Depends(get_db),
):
    geniffy_status = _sync_geniffy(db, student)
    return {"geniffy": geniffy_status, "memories": _memories_payload(db, student.id)}
