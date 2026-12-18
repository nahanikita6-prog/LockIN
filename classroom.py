"""Teacher accounts, classrooms, join codes, activities, grading, and anonymized class insights."""

import secrets
from datetime import date
from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from auth import (
    clean_required,
    create_session,
    hash_password,
    normalize_email,
    require_student,
    require_teacher,
    revoke_session,
    verify_password,
)
from curriculum_data import CLASS_LEVELS, LANGUAGES, lesson_for
from progress_storage import (
    Classroom,
    ClassroomActivity,
    ClassroomEnrollment,
    ClassroomSubmission,
    LearningMemory,
    StudentAccount,
    TeacherAccount,
    get_db,
    utcnow,
)

router = APIRouter(prefix="/api")
JOIN_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
_NEXT_STEPS = {
    "factor-signs": "Practise checking that the chosen factor pair matches both the sum and the product.",
    "zero-product": "Practise setting each bracket equal to zero, one factor at a time.",
    "negative-sum": "Review how two negative factors multiply to a positive constant while adding to a negative sum.",
}


def _generate_join_code(db: Session) -> str:
    for _ in range(25):
        code = "".join(secrets.choice(JOIN_ALPHABET) for _ in range(6))
        if not db.query(Classroom).filter_by(join_code=code).first():
            return code
    raise HTTPException(500, "Could not generate a unique classroom join code.")


def _student_totals(student: StudentAccount) -> tuple[int, int]:
    seconds = sum(
        int(day.get("seconds", int(day.get("minutes", 0)) * 60))
        for day in (student.days or {}).values()
    )
    return seconds // 60, len(student.checks or [])


def _serialize_teacher(teacher: TeacherAccount) -> dict[str, Any]:
    return {
        "id": teacher.id,
        "name": teacher.name,
        "email": teacher.email,
        "subjectFocus": teacher.subject_focus,
        "preferredLanguage": teacher.preferred_language,
    }


def _serialize_classroom(db: Session, classroom: Classroom, teacher_name: str | None = None) -> dict[str, Any]:
    if teacher_name is None:
        owner = db.get(TeacherAccount, classroom.teacher_id)
        teacher_name = owner.name if owner else "Teacher"
    student_count = db.query(ClassroomEnrollment).filter_by(classroom_id=classroom.id).count()
    activity_count = db.query(ClassroomActivity).filter_by(classroom_id=classroom.id).count()
    return {
        "id": classroom.id,
        "name": classroom.name,
        "level": classroom.level,
        "subject": classroom.subject,
        "joinCode": classroom.join_code,
        "teacherId": classroom.teacher_id,
        "teacher": teacher_name,
        "studentCount": student_count,
        "activityCount": activity_count,
        "createdAt": classroom.created_at.isoformat(),
    }


def _serialize_activity(item: ClassroomActivity, include_answers: bool) -> dict[str, Any]:
    if include_answers:
        questions = list(item.questions or [])
    else:
        questions = [
            {"prompt": q["prompt"], "options": q["options"]}
            for q in (item.questions or [])
        ]
    return {
        "id": item.id,
        "classroomId": item.classroom_id,
        "kind": item.kind,
        "title": item.title,
        "instructions": item.instructions,
        "notes": list(item.notes or []),
        "due": item.due.isoformat() if item.due else None,
        "points": item.points,
        "questions": questions,
        "createdAt": item.created_at.isoformat(),
    }


def _serialize_submission(item: ClassroomSubmission) -> dict[str, Any]:
    return {
        "activityId": item.activity_id,
        "studentId": item.student_id,
        "response": item.response,
        "answers": list(item.answers or []),
        "score": item.score,
        "feedback": item.feedback,
        "submittedAt": item.submitted_at.isoformat(),
        "gradedAt": item.graded_at.isoformat() if item.graded_at else None,
    }


def _get_owned_classroom(db: Session, class_id: str, teacher_id: str) -> Classroom:
    classroom = db.get(Classroom, class_id)
    if not classroom:
        raise HTTPException(404, "Classroom not found.")
    if classroom.teacher_id != teacher_id:
        raise HTTPException(403, "You do not have access to this classroom.")
    return classroom


def _get_enrolled_classroom(db: Session, class_id: str, student_id: str) -> Classroom:
    classroom = db.get(Classroom, class_id)
    if not classroom:
        raise HTTPException(404, "Classroom not found.")
    enrollment = db.get(ClassroomEnrollment, (class_id, student_id))
    if not enrollment:
        raise HTTPException(403, "Join this classroom with its code to access it.")
    return classroom


class TeacherRegisterInput(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    email: str = Field(min_length=3, max_length=160)
    password: str = Field(min_length=6, max_length=128)
    subjectFocus: str = Field(default="", max_length=80)
    preferredLanguage: str = Field(default="English", max_length=40)


class TeacherLoginInput(BaseModel):
    email: str = Field(min_length=3, max_length=160)
    password: str = Field(min_length=1, max_length=128)


class TeacherProfileUpdate(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    subjectFocus: str = Field(default="", max_length=80)
    preferredLanguage: str = Field(default="English", max_length=40)


class ClassroomCreateInput(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    level: str = Field(default="Class 10")
    subject: str = Field(default="Mathematics", min_length=1, max_length=80)


class QuestionInput(BaseModel):
    prompt: str = Field(min_length=1, max_length=500)
    options: list[str] = Field(min_length=2, max_length=4)
    correct: int = Field(ge=0, le=3)
    explain: str = Field(default="", max_length=1000)


class ActivityCreateInput(BaseModel):
    kind: Literal["assignment", "test", "lesson"]
    title: str = Field(min_length=1, max_length=120)
    instructions: str = Field(default="", max_length=4000)
    notes: list[str] = Field(default_factory=list, max_length=30)
    due: date | None = None
    points: int | None = Field(default=10)
    questions: list[QuestionInput] = Field(default_factory=list, max_length=10)


class GradeInput(BaseModel):
    score: float = Field(ge=0)
    feedback: str = Field(default="", max_length=2000)


class JoinClassroomInput(BaseModel):
    joinCode: str = Field(min_length=4, max_length=16)


class SubmissionInput(BaseModel):
    response: str = Field(default="", max_length=12000)
    answers: list[int] = Field(default_factory=list, max_length=10)


@router.post("/teacher/auth/register", status_code=201)
def register_teacher(payload: TeacherRegisterInput, response: Response, db: Session = Depends(get_db)):
    name = clean_required(payload.name, "Name", 80)
    email = normalize_email(payload.email)
    if db.query(TeacherAccount).filter_by(email=email).first():
        raise HTTPException(409, "A teacher account with this email already exists.")
    language = payload.preferredLanguage if payload.preferredLanguage in LANGUAGES else "English"
    teacher = TeacherAccount(
        name=name,
        email=email,
        password_hash=hash_password(payload.password),
        subject_focus=payload.subjectFocus.strip()[:80],
        preferred_language=language,
    )
    db.add(teacher)
    db.commit()
    db.refresh(teacher)
    create_session(db, response, teacher.id, "teacher")
    return {"teacher": _serialize_teacher(teacher), "classrooms": []}


@router.post("/teacher/auth/login")
def login_teacher(payload: TeacherLoginInput, response: Response, db: Session = Depends(get_db)):
    email = normalize_email(payload.email)
    teacher = db.query(TeacherAccount).filter_by(email=email).first()
    if not teacher or not verify_password(payload.password, teacher.password_hash):
        raise HTTPException(401, "Invalid teacher email or password.")
    create_session(db, response, teacher.id, "teacher")
    classes = db.query(Classroom).filter_by(teacher_id=teacher.id).order_by(Classroom.created_at.desc()).all()
    return {
        "teacher": _serialize_teacher(teacher),
        "classrooms": [_serialize_classroom(db, c, teacher.name) for c in classes],
    }


@router.post("/teacher/auth/logout")
def logout_teacher(request: Request, response: Response, db: Session = Depends(get_db)):
    revoke_session(request, response, db, "teacher")
    return {"ok": True}


@router.get("/teacher/profile")
def get_teacher_profile(
    teacher: TeacherAccount = Depends(require_teacher),
    db: Session = Depends(get_db),
):
    classes = db.query(Classroom).filter_by(teacher_id=teacher.id).order_by(Classroom.created_at.desc()).all()
    return {
        "teacher": _serialize_teacher(teacher),
        "classrooms": [_serialize_classroom(db, c, teacher.name) for c in classes],
    }


@router.put("/teacher/profile")
def update_teacher_profile(
    payload: TeacherProfileUpdate,
    teacher: TeacherAccount = Depends(require_teacher),
    db: Session = Depends(get_db),
):
    teacher.name = clean_required(payload.name, "Name", 80)
    teacher.subject_focus = payload.subjectFocus.strip()[:80]
    if payload.preferredLanguage in LANGUAGES:
        teacher.preferred_language = payload.preferredLanguage
    teacher.updated_at = utcnow()
    db.commit()
    db.refresh(teacher)
    classes = db.query(Classroom).filter_by(teacher_id=teacher.id).order_by(Classroom.created_at.desc()).all()
    return {
        "teacher": _serialize_teacher(teacher),
        "classrooms": [_serialize_classroom(db, c, teacher.name) for c in classes],
    }


@router.post("/teacher/classrooms", status_code=201)
def create_classroom(
    payload: ClassroomCreateInput,
    teacher: TeacherAccount = Depends(require_teacher),
    db: Session = Depends(get_db),
):
    name = clean_required(payload.name, "Classroom name", 80)
    level = payload.level if payload.level in CLASS_LEVELS else "Class 10"
    subject = clean_required(payload.subject, "Subject", 80)
    classroom = Classroom(
        teacher_id=teacher.id,
        name=name,
        level=level,
        subject=subject,
        join_code=_generate_join_code(db),
    )
    db.add(classroom)
    db.commit()
    db.refresh(classroom)
    return _serialize_classroom(db, classroom, teacher.name)


@router.get("/teacher/classrooms/{class_id}")
def get_teacher_classroom(
    class_id: str,
    teacher: TeacherAccount = Depends(require_teacher),
    db: Session = Depends(get_db),
):
    classroom = _get_owned_classroom(db, class_id, teacher.id)
    enrollments = (
        db.query(ClassroomEnrollment)
        .filter_by(classroom_id=class_id)
        .order_by(ClassroomEnrollment.joined_at.asc())
        .all()
    )
    student_ids = [e.student_id for e in enrollments]
    students_by_id = (
        {s.id: s for s in db.query(StudentAccount).filter(StudentAccount.id.in_(student_ids)).all()}
        if student_ids
        else {}
    )
    students_payload = []
    for enrollment in enrollments:
        student = students_by_id.get(enrollment.student_id)
        if not student:
            continue
        minutes, checks = _student_totals(student)
        students_payload.append(
            {
                "id": student.id,
                "name": student.name,
                "minutes": minutes,
                "checks": checks,
                "joinedAt": enrollment.joined_at.isoformat(),
            }
        )
    students_payload.sort(key=lambda s: s["name"].lower())

    activities = (
        db.query(ClassroomActivity)
        .filter_by(classroom_id=class_id)
        .order_by(ClassroomActivity.created_at.desc())
        .all()
    )
    activity_ids = [a.id for a in activities]
    submissions = (
        db.query(ClassroomSubmission).filter(ClassroomSubmission.activity_id.in_(activity_ids)).all()
        if activity_ids
        else []
    )
    return {
        "classroom": _serialize_classroom(db, classroom, teacher.name),
        "students": students_payload,
        "activities": [_serialize_activity(a, include_answers=True) for a in activities],
        "submissions": [_serialize_submission(s) for s in submissions],
    }


@router.post("/teacher/classrooms/{class_id}/activities", status_code=201)
def create_classroom_activity(
    class_id: str,
    payload: ActivityCreateInput,
    teacher: TeacherAccount = Depends(require_teacher),
    db: Session = Depends(get_db),
):
    _get_owned_classroom(db, class_id, teacher.id)
    title = clean_required(payload.title, "Title", 120)
    instructions = payload.instructions.strip()
    questions_out: list[dict[str, Any]] = []
    notes_out: list[str] = []

    if payload.kind == "test":
        if not payload.questions:
            raise HTTPException(422, "Add at least one test question.")
        for q in payload.questions:
            options = [clean_required(opt, "Question option", 300) for opt in q.options]
            if q.correct >= len(options):
                raise HTTPException(422, "Choose a valid correct option.")
            questions_out.append(
                {
                    "prompt": clean_required(q.prompt, "Question prompt", 500),
                    "options": options,
                    "correct": q.correct,
                    "explain": q.explain.strip(),
                }
            )
        points = len(questions_out)
    elif payload.kind == "lesson":
        notes_out = [line.strip() for line in payload.notes if line.strip()]
        if not notes_out:
            raise HTTPException(422, "Add at least one study note for the lesson.")
        points = 0
    else:
        clean_required(instructions, "Instructions", 4000)
        if payload.points is None or payload.points < 1 or payload.points > 100:
            raise HTTPException(422, "Assignment points must be between 1 and 100.")
        points = payload.points

    item = ClassroomActivity(
        classroom_id=class_id,
        kind=payload.kind,
        title=title,
        instructions=instructions,
        notes=notes_out,
        due=payload.due,
        points=points,
        questions=questions_out,
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return _serialize_activity(item, include_answers=True)


@router.put("/teacher/classrooms/{class_id}/activities/{activity_id}/submissions/{student_id}")
def grade_assignment_submission(
    class_id: str,
    activity_id: str,
    student_id: str,
    payload: GradeInput,
    teacher: TeacherAccount = Depends(require_teacher),
    db: Session = Depends(get_db),
):
    _get_owned_classroom(db, class_id, teacher.id)
    activity = db.get(ClassroomActivity, activity_id)
    if not activity or activity.classroom_id != class_id:
        raise HTTPException(404, "Activity not found in this classroom.")
    if activity.kind != "assignment":
        raise HTTPException(400, "Only assignments are graded manually.")
    submission = db.get(ClassroomSubmission, (activity_id, student_id))
    if not submission:
        raise HTTPException(404, "Assignment submission not found.")
    if payload.score > activity.points:
        raise HTTPException(422, "Score exceeds the assignment's maximum points.")
    submission.score = payload.score
    submission.feedback = payload.feedback.strip()
    submission.graded_at = utcnow()
    db.commit()
    db.refresh(submission)
    return _serialize_submission(submission)


@router.get("/teacher/classrooms/{class_id}/insights")
def get_classroom_insights(
    class_id: str,
    teacher: TeacherAccount = Depends(require_teacher),
    db: Session = Depends(get_db),
):
    """Aggregate anonymized recurring misconceptions across enrolled students in this classroom."""
    classroom = _get_owned_classroom(db, class_id, teacher.id)
    enrollments = db.query(ClassroomEnrollment).filter_by(classroom_id=class_id).all()
    student_ids = [e.student_id for e in enrollments]
    class_size = len(student_ids)

    if not student_ids:
        return {
            "classroom": _serialize_classroom(db, classroom, teacher.name),
            "classSize": 0,
            "suggestedReview": None,
            "misconceptions": [],
        }

    memories = (
        db.query(LearningMemory)
        .filter(
            LearningMemory.student_id.in_(student_ids),
            LearningMemory.status == "active",
            LearningMemory.level == classroom.level,
            LearningMemory.subject == classroom.subject,
        )
        .all()
    )

    lesson_info = lesson_for(classroom.level, classroom.subject)
    default_step = (
        lesson_info["notes"][0]
        if lesson_info.get("notes")
        else f"Revisit the core concepts of {classroom.subject} together in class."
    )

    grouped: dict[str, dict[str, Any]] = {}
    for mem in memories:
        key = mem.question_id or mem.topic
        bucket = grouped.setdefault(
            key,
            {
                "id": key,
                "topic": mem.topic,
                "prompt": mem.prompt,
                "studentIds": set(),
                "nextStep": _NEXT_STEPS.get(mem.question_id, default_step),
            },
        )
        bucket["studentIds"].add(mem.student_id)

    misconceptions = [
        {
            "id": entry["id"],
            "topic": entry["topic"],
            "prompt": entry["prompt"],
            "count": len(entry["studentIds"]),
            "nextStep": entry["nextStep"],
        }
        for entry in grouped.values()
    ]
    misconceptions.sort(key=lambda item: (-item["count"], item["topic"].lower()))

    return {
        "classroom": _serialize_classroom(db, classroom, teacher.name),
        "classSize": class_size,
        "suggestedReview": misconceptions[0] if misconceptions else None,
        "misconceptions": misconceptions,
    }


@router.get("/student/classrooms")
def list_student_classrooms(
    student: StudentAccount = Depends(require_student),
    db: Session = Depends(get_db),
):
    enrollments = (
        db.query(ClassroomEnrollment)
        .filter_by(student_id=student.id)
        .order_by(ClassroomEnrollment.joined_at.desc())
        .all()
    )
    class_ids = [e.classroom_id for e in enrollments]
    if not class_ids:
        return []
    classrooms = {c.id: c for c in db.query(Classroom).filter(Classroom.id.in_(class_ids)).all()}
    return [_serialize_classroom(db, classrooms[cid]) for cid in class_ids if cid in classrooms]


@router.post("/student/classrooms/join", status_code=201)
def join_classroom(
    payload: JoinClassroomInput,
    student: StudentAccount = Depends(require_student),
    db: Session = Depends(get_db),
):
    code = payload.joinCode.strip().upper()
    classroom = db.query(Classroom).filter_by(join_code=code).first()
    if not classroom:
        raise HTTPException(404, "No classroom found with that join code.")
    if not db.get(ClassroomEnrollment, (classroom.id, student.id)):
        db.add(ClassroomEnrollment(classroom_id=classroom.id, student_id=student.id))
        db.commit()
    return _serialize_classroom(db, classroom)


@router.delete("/student/classrooms/{class_id}/leave")
def leave_classroom(
    class_id: str,
    student: StudentAccount = Depends(require_student),
    db: Session = Depends(get_db),
):
    enrollment = db.get(ClassroomEnrollment, (class_id, student.id))
    if not enrollment:
        raise HTTPException(404, "You are not enrolled in this classroom.")
    db.delete(enrollment)
    db.commit()
    return {"ok": True}


@router.get("/student/classrooms/{class_id}")
def get_student_classroom(
    class_id: str,
    student: StudentAccount = Depends(require_student),
    db: Session = Depends(get_db),
):
    classroom = _get_enrolled_classroom(db, class_id, student.id)
    activities = (
        db.query(ClassroomActivity)
        .filter_by(classroom_id=class_id)
        .order_by(ClassroomActivity.created_at.desc())
        .all()
    )
    activity_ids = [a.id for a in activities]
    submissions = (
        db.query(ClassroomSubmission)
        .filter(
            ClassroomSubmission.student_id == student.id,
            ClassroomSubmission.activity_id.in_(activity_ids),
        )
        .all()
        if activity_ids
        else []
    )
    submitted_ids = {s.activity_id for s in submissions}
    minutes, checks = _student_totals(student)
    return {
        "classroom": _serialize_classroom(db, classroom),
        "student": {"id": student.id, "name": student.name, "minutes": minutes, "checks": checks},
        "activities": [_serialize_activity(a, include_answers=(a.id in submitted_ids)) for a in activities],
        "submissions": [_serialize_submission(s) for s in submissions],
    }


@router.post("/student/classrooms/{class_id}/activities/{activity_id}/submissions", status_code=201)
def submit_classroom_activity(
    class_id: str,
    activity_id: str,
    payload: SubmissionInput,
    student: StudentAccount = Depends(require_student),
    db: Session = Depends(get_db),
):
    _get_enrolled_classroom(db, class_id, student.id)
    activity = db.get(ClassroomActivity, activity_id)
    if not activity or activity.classroom_id != class_id:
        raise HTTPException(404, "Activity not found in this classroom.")
    if activity.kind == "lesson":
        raise HTTPException(400, "Study lessons do not require submissions.")
    if db.get(ClassroomSubmission, (activity_id, student.id)):
        raise HTTPException(409, "You have already submitted this activity.")

    if activity.kind == "test":
        questions = activity.questions or []
        if len(payload.answers) != len(questions) or any(
            ans < 0 or ans >= len(q["options"]) for ans, q in zip(payload.answers, questions)
        ):
            raise HTTPException(422, "Answer every question before submitting.")
        score = float(sum(ans == q["correct"] for ans, q in zip(payload.answers, questions)))
        item = ClassroomSubmission(
            activity_id=activity_id,
            student_id=student.id,
            answers=payload.answers,
            response="",
            score=score,
        )
    else:
        response_text = clean_required(payload.response, "Response", 12000)
        item = ClassroomSubmission(
            activity_id=activity_id,
            student_id=student.id,
            response=response_text,
            answers=[],
        )

    db.add(item)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "You have already submitted this activity.") from None
    db.refresh(item)
    return _serialize_submission(item)
