"""Shared fictional classrooms for LockIN's teaching and practice workflows."""

from datetime import date, datetime, timezone
from typing import Literal
from uuid import uuid4

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import Date, Float, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column

from progress_storage import engine


class ClassroomBase(DeclarativeBase):
    pass


def new_id():
    return uuid4().hex


def now():
    return datetime.now(timezone.utc).isoformat()


class Classroom(ClassroomBase):
    __tablename__ = "demo_classrooms"
    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=new_id)
    name: Mapped[str] = mapped_column(String(80))
    teacher: Mapped[str] = mapped_column(String(60))


class TeacherProfile(ClassroomBase):
    __tablename__ = "demo_teacher_profiles"
    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=new_id)
    name: Mapped[str] = mapped_column(String(60))


class TeacherClass(ClassroomBase):
    __tablename__ = "demo_teacher_classes"
    class_id: Mapped[str] = mapped_column(ForeignKey("demo_classrooms.id"), primary_key=True)
    teacher_id: Mapped[str] = mapped_column(ForeignKey("demo_teacher_profiles.id"))


class Student(ClassroomBase):
    __tablename__ = "demo_classroom_students"
    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=new_id)
    class_id: Mapped[str] = mapped_column(ForeignKey("demo_classrooms.id"))
    name: Mapped[str] = mapped_column(String(60))
    study_minutes: Mapped[int] = mapped_column(Integer, default=0)
    study_checks: Mapped[int] = mapped_column(Integer, default=0)


class Activity(ClassroomBase):
    __tablename__ = "demo_classroom_activities"
    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=new_id)
    class_id: Mapped[str] = mapped_column(ForeignKey("demo_classrooms.id"))
    kind: Mapped[str] = mapped_column(String(16))
    title: Mapped[str] = mapped_column(String(100))
    instructions: Mapped[str] = mapped_column(Text)
    due: Mapped[date | None] = mapped_column(Date, nullable=True)
    points: Mapped[int] = mapped_column(Integer)
    questions: Mapped[list] = mapped_column(JSON, default=list)
    created_at: Mapped[str] = mapped_column(String(40), default=now)


class Submission(ClassroomBase):
    __tablename__ = "demo_classroom_submissions"
    activity_id: Mapped[str] = mapped_column(ForeignKey("demo_classroom_activities.id"), primary_key=True)
    student_id: Mapped[str] = mapped_column(ForeignKey("demo_classroom_students.id"), primary_key=True)
    response: Mapped[str] = mapped_column(Text, default="")
    answers: Mapped[list] = mapped_column(JSON, default=list)
    score: Mapped[float | None] = mapped_column(Float, nullable=True)
    feedback: Mapped[str] = mapped_column(Text, default="")
    submitted_at: Mapped[str] = mapped_column(String(40), default=now)


def initialize_classrooms():
    ClassroomBase.metadata.create_all(engine)
    with Session(engine) as db:
        if not db.get(TeacherProfile, "demo-teacher"):
            db.add(TeacherProfile(id="demo-teacher", name="Ms. Sen"))
            db.flush()
        if db.get(Classroom, "demo-class"):
            if not db.get(TeacherClass, "demo-class"):
                db.add(TeacherClass(class_id="demo-class", teacher_id="demo-teacher"))
                db.commit()
            return
        db.add(Classroom(id="demo-class", name="Class 10 Mathematics", teacher="Ms. Sen"))
        db.flush()
        db.add(TeacherClass(class_id="demo-class", teacher_id="demo-teacher"))
        db.add_all([
            Student(id="demo-1", class_id="demo-class", name="Aarav", study_minutes=75, study_checks=3),
            Student(id="demo-2", class_id="demo-class", name="Mira", study_minutes=45, study_checks=2),
            Student(id="demo-3", class_id="demo-class", name="Dev", study_minutes=30, study_checks=1),
        ])
        db.add_all([
            Activity(id="demo-assignment", class_id="demo-class", kind="assignment", title="Factoring practice",
                     instructions="Explain how you would factor x² + 5x + 6. Show your steps.",
                     points=5, questions=[]),
            Activity(id="demo-test", class_id="demo-class", kind="test", title="Quadratics quick test",
                     instructions="Choose one answer for each question.", points=2,
                     questions=[
                         {"prompt": "Which pair multiplies to 6 and adds to 5?", "options": ["2 and 3", "1 and 6", "−2 and −3"], "correct": 0},
                         {"prompt": "What are the roots of x² + 5x + 6?", "options": ["2 and 3", "−2 and −3", "−1 and −6"], "correct": 1},
                     ]),
        ])
        db.flush()
        db.add_all([
            Submission(activity_id="demo-assignment", student_id="demo-1", response="(x + 2)(x + 3)", score=5, feedback="Clear working."),
            Submission(activity_id="demo-test", student_id="demo-2", answers=[0, 1], score=2),
        ])
        db.commit()


class ClassInput(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    teacher_id: str = Field(min_length=1, max_length=64)


class StudentInput(BaseModel):
    name: str = Field(min_length=1, max_length=60)


class TeacherInput(BaseModel):
    name: str = Field(min_length=1, max_length=60)


class QuestionInput(BaseModel):
    prompt: str = Field(min_length=1, max_length=500)
    options: list[str] = Field(min_length=2, max_length=4)
    correct: int = Field(ge=0, le=3)


class ActivityInput(BaseModel):
    kind: Literal["assignment", "test"]
    title: str = Field(min_length=1, max_length=100)
    instructions: str = Field(default="", max_length=4000)
    due: date | None = None
    points: int = Field(default=10, ge=1, le=100)
    questions: list[QuestionInput] = Field(default_factory=list, max_length=10)


class SubmissionInput(BaseModel):
    response: str = Field(default="", max_length=12000)
    answers: list[int] = Field(default_factory=list, max_length=10)


class GradeInput(BaseModel):
    score: float = Field(ge=0)
    feedback: str = Field(default="", max_length=2000)


class StudyInput(BaseModel):
    minutes: int = Field(ge=0, le=1000000)
    checks: int = Field(ge=0, le=1000000)


def get_class(db, class_id):
    classroom = db.get(Classroom, class_id)
    if not classroom:
        raise HTTPException(404, "Classroom not found.")
    return classroom


def get_student(db, class_id, student_id):
    student = db.get(Student, student_id)
    if not student or student.class_id != class_id:
        raise HTTPException(404, "Student profile not found in this classroom.")
    return student


def get_activity(db, class_id, activity_id):
    activity = db.get(Activity, activity_id)
    if not activity or activity.class_id != class_id:
        raise HTTPException(404, "Activity not found in this classroom.")
    return activity


def class_data(item, db):
    owner = db.get(TeacherClass, item.id)
    return {"id": item.id, "name": item.name, "teacher": item.teacher,
            "teacherId": owner.teacher_id if owner else None}


def student_data(item):
    return {"id": item.id, "name": item.name, "minutes": item.study_minutes, "checks": item.study_checks}


def activity_data(item, teacher=False):
    questions = item.questions if teacher else [
        {"prompt": q["prompt"], "options": q["options"]} for q in item.questions
    ]
    return {"id": item.id, "kind": item.kind, "title": item.title, "instructions": item.instructions,
            "due": item.due, "points": item.points, "questions": questions, "createdAt": item.created_at}


def submission_data(item):
    return {"activityId": item.activity_id, "studentId": item.student_id, "response": item.response,
            "answers": item.answers, "score": item.score, "feedback": item.feedback, "submittedAt": item.submitted_at}


def clean(value):
    value = value.strip()
    if not value:
        raise HTTPException(422, "Please fill in the required fields.")
    return value


router = APIRouter(prefix="/api/classroom")


@router.get("/classes")
def list_classes():
    with Session(engine) as db:
        return [class_data(item, db) for item in db.query(Classroom).order_by(Classroom.name).all()]


@router.get("/teachers")
def list_teachers():
    with Session(engine) as db:
        return [{"id": item.id, "name": item.name} for item in db.query(TeacherProfile).order_by(TeacherProfile.name).all()]


@router.post("/teachers", status_code=201)
def create_teacher(payload: TeacherInput):
    with Session(engine) as db:
        item = TeacherProfile(name=clean(payload.name))
        db.add(item)
        db.commit()
        return {"id": item.id, "name": item.name}


@router.post("/classes", status_code=201)
def create_class(payload: ClassInput):
    with Session(engine) as db:
        teacher = db.get(TeacherProfile, payload.teacher_id)
        if not teacher:
            raise HTTPException(404, "Teacher profile not found.")
        item = Classroom(name=clean(payload.name), teacher=teacher.name)
        db.add(item)
        db.flush()
        db.add(TeacherClass(class_id=item.id, teacher_id=teacher.id))
        db.commit()
        return class_data(item, db)


@router.post("/classes/{class_id}/students", status_code=201)
def create_student(class_id: str, payload: StudentInput):
    with Session(engine) as db:
        get_class(db, class_id)
        item = Student(class_id=class_id, name=clean(payload.name))
        db.add(item)
        db.commit()
        return student_data(item)


@router.get("/classes/{class_id}/students")
def list_students(class_id: str):
    with Session(engine) as db:
        get_class(db, class_id)
        return [student_data(item) for item in db.query(Student).filter_by(class_id=class_id).order_by(Student.name).all()]


@router.get("/classes/{class_id}/teacher")
def teacher_view(class_id: str):
    with Session(engine) as db:
        classroom = get_class(db, class_id)
        students = db.query(Student).filter_by(class_id=class_id).order_by(Student.name).all()
        activities = db.query(Activity).filter_by(class_id=class_id).order_by(Activity.created_at.desc()).all()
        ids = [item.id for item in activities]
        submissions = db.query(Submission).filter(Submission.activity_id.in_(ids)).all() if ids else []
        return {"classroom": class_data(classroom, db), "students": [student_data(item) for item in students],
                "activities": [activity_data(item, teacher=True) for item in activities],
                "submissions": [submission_data(item) for item in submissions]}


@router.get("/classes/{class_id}/student/{student_id}")
def student_view(class_id: str, student_id: str):
    with Session(engine) as db:
        classroom = get_class(db, class_id)
        student = get_student(db, class_id, student_id)
        activities = db.query(Activity).filter_by(class_id=class_id).order_by(Activity.created_at.desc()).all()
        submissions = db.query(Submission).filter_by(student_id=student_id).all()
        return {"classroom": class_data(classroom, db), "student": student_data(student),
                "activities": [activity_data(item) for item in activities],
                "submissions": [submission_data(item) for item in submissions]}


@router.post("/classes/{class_id}/activities", status_code=201)
def create_activity(class_id: str, payload: ActivityInput):
    with Session(engine) as db:
        get_class(db, class_id)
        questions = []
        if payload.kind == "test":
            if not payload.questions:
                raise HTTPException(422, "Add at least one test question.")
            for q in payload.questions:
                options = [clean(option) for option in q.options]
                if q.correct >= len(options):
                    raise HTTPException(422, "Choose a valid correct answer.")
                questions.append({"prompt": clean(q.prompt), "options": options, "correct": q.correct})
        else:
            clean(payload.instructions)
        item = Activity(class_id=class_id, kind=payload.kind, title=clean(payload.title),
                        instructions=payload.instructions.strip(), due=payload.due,
                        points=len(questions) if questions else payload.points, questions=questions)
        db.add(item)
        db.commit()
        return activity_data(item, teacher=True)


@router.post("/classes/{class_id}/activities/{activity_id}/submissions", status_code=201)
def submit_activity(class_id: str, activity_id: str, student_id: str, payload: SubmissionInput):
    with Session(engine) as db:
        get_student(db, class_id, student_id)
        activity = get_activity(db, class_id, activity_id)
        if db.get(Submission, (activity_id, student_id)):
            raise HTTPException(409, "This student has already submitted this activity.")
        if activity.kind == "test":
            if len(payload.answers) != len(activity.questions) or any(
                answer < 0 or answer >= len(q["options"]) for answer, q in zip(payload.answers, activity.questions)
            ):
                raise HTTPException(422, "Answer every question before submitting.")
            score = sum(answer == q["correct"] for answer, q in zip(payload.answers, activity.questions))
            item = Submission(activity_id=activity_id, student_id=student_id, answers=payload.answers, response="", score=score)
        else:
            item = Submission(activity_id=activity_id, student_id=student_id, response=clean(payload.response), answers=[])
        db.add(item)
        try:
            db.commit()
        except IntegrityError:
            db.rollback()
            raise HTTPException(409, "This student has already submitted this activity.") from None
        return submission_data(item)


@router.put("/classes/{class_id}/activities/{activity_id}/submissions/{student_id}")
def grade_assignment(class_id: str, activity_id: str, student_id: str, payload: GradeInput):
    with Session(engine) as db:
        activity = get_activity(db, class_id, activity_id)
        get_student(db, class_id, student_id)
        item = db.get(Submission, (activity_id, student_id))
        if not item or activity.kind != "assignment":
            raise HTTPException(404, "Assignment submission not found.")
        if payload.score > activity.points:
            raise HTTPException(422, "Score exceeds the assignment's points.")
        item.score, item.feedback = payload.score, payload.feedback.strip()
        db.commit()
        return submission_data(item)


@router.put("/classes/{class_id}/students/{student_id}/study")
def update_study(class_id: str, student_id: str, payload: StudyInput):
    with Session(engine) as db:
        item = get_student(db, class_id, student_id)
        item.study_minutes, item.study_checks = payload.minutes, payload.checks
        db.commit()
        return student_data(item)
