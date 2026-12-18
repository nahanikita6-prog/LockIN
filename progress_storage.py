"""Persistent SQLAlchemy database models and engine setup for LockIN."""

import os
from datetime import date, datetime, timezone
from pathlib import Path
from uuid import uuid4

from sqlalchemy import Date, DateTime, Float, ForeignKey, Integer, JSON, String, Text, create_engine, event
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def ensure_utc(dt: datetime) -> datetime:
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)


def new_prefixed_id(prefix: str) -> str:
    return f"{prefix}-{uuid4().hex[:12]}"


class Base(DeclarativeBase):
    pass


class StudentAccount(Base):
    __tablename__ = "student_accounts"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: new_prefixed_id("student"))
    name: Mapped[str] = mapped_column(String(80), nullable=False)
    email: Mapped[str] = mapped_column(String(160), unique=True, index=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(200), nullable=False)
    level: Mapped[str] = mapped_column(String(32), nullable=False, default="Class 10")
    subjects: Mapped[list] = mapped_column(JSON, nullable=False, default=lambda: ["Mathematics"])
    subject: Mapped[str] = mapped_column(String(80), nullable=False, default="Mathematics")
    language: Mapped[str] = mapped_column(String(40), nullable=False, default="English")
    goal: Mapped[int] = mapped_column(Integer, nullable=False, default=30)
    days: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    checks: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    custom_lessons: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    focus_draft: Mapped[dict | None] = mapped_column(JSON, nullable=True, default=None)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)


class LearningMemory(Base):
    __tablename__ = "learning_memories"

    id: Mapped[str] = mapped_column(String(160), primary_key=True)
    student_id: Mapped[str] = mapped_column(
        ForeignKey("student_accounts.id", ondelete="CASCADE"), index=True, nullable=False
    )
    question_id: Mapped[str] = mapped_column(String(160), nullable=False)
    level: Mapped[str] = mapped_column(String(32), nullable=False)
    subject: Mapped[str] = mapped_column(String(80), nullable=False)
    topic: Mapped[str] = mapped_column(String(200), nullable=False)
    prompt: Mapped[str] = mapped_column(Text, nullable=False)
    correct_answer: Mapped[str] = mapped_column(Text, nullable=False)
    last_answer: Mapped[str] = mapped_column(Text, nullable=False, default="")
    reasoning: Mapped[str] = mapped_column(Text, nullable=False, default="")
    reviews: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    correct_streak: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="active")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
    last_seen_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
    mastered_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True, default=None)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)


class TeacherAccount(Base):
    __tablename__ = "teacher_accounts"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: new_prefixed_id("teacher"))
    name: Mapped[str] = mapped_column(String(80), nullable=False)
    email: Mapped[str] = mapped_column(String(160), unique=True, index=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(200), nullable=False)
    subject_focus: Mapped[str] = mapped_column(String(80), nullable=False, default="")
    preferred_language: Mapped[str] = mapped_column(String(40), nullable=False, default="English")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)


class AuthSession(Base):
    __tablename__ = "auth_sessions"

    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    account_id: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    role: Mapped[str] = mapped_column(String(16), nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)


class Classroom(Base):
    __tablename__ = "classrooms"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: new_prefixed_id("class"))
    teacher_id: Mapped[str] = mapped_column(
        ForeignKey("teacher_accounts.id", ondelete="CASCADE"), index=True, nullable=False
    )
    name: Mapped[str] = mapped_column(String(80), nullable=False)
    level: Mapped[str] = mapped_column(String(32), nullable=False, default="Class 10")
    subject: Mapped[str] = mapped_column(String(80), nullable=False, default="Mathematics")
    join_code: Mapped[str] = mapped_column(String(16), unique=True, index=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)


class ClassroomEnrollment(Base):
    __tablename__ = "classroom_enrollments"

    classroom_id: Mapped[str] = mapped_column(
        ForeignKey("classrooms.id", ondelete="CASCADE"), primary_key=True
    )
    student_id: Mapped[str] = mapped_column(
        ForeignKey("student_accounts.id", ondelete="CASCADE"), primary_key=True
    )
    joined_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)


class ClassroomActivity(Base):
    __tablename__ = "classroom_activities"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: new_prefixed_id("act"))
    classroom_id: Mapped[str] = mapped_column(
        ForeignKey("classrooms.id", ondelete="CASCADE"), index=True, nullable=False
    )
    kind: Mapped[str] = mapped_column(String(16), nullable=False)
    title: Mapped[str] = mapped_column(String(120), nullable=False)
    instructions: Mapped[str] = mapped_column(Text, nullable=False, default="")
    notes: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    due: Mapped[date | None] = mapped_column(Date, nullable=True, default=None)
    points: Mapped[int] = mapped_column(Integer, nullable=False, default=10)
    questions: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)


class ClassroomSubmission(Base):
    __tablename__ = "classroom_submissions"

    activity_id: Mapped[str] = mapped_column(
        ForeignKey("classroom_activities.id", ondelete="CASCADE"), primary_key=True
    )
    student_id: Mapped[str] = mapped_column(
        ForeignKey("student_accounts.id", ondelete="CASCADE"), primary_key=True
    )
    response: Mapped[str] = mapped_column(Text, nullable=False, default="")
    answers: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    score: Mapped[float | None] = mapped_column(Float, nullable=True, default=None)
    feedback: Mapped[str] = mapped_column(Text, nullable=False, default="")
    submitted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
    graded_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True, default=None)


def database_url() -> str:
    """Resolve and normalize SQLite or PostgreSQL/Neon connection URL."""
    default_path = (Path(__file__).resolve().parent / "lockin.db").as_posix()
    raw = os.environ.get("DATABASE_URL", "").strip().strip('"').strip("'")
    url = raw or f"sqlite:///{default_path}"
    if url.startswith("postgres://"):
        return "postgresql+psycopg://" + url[len("postgres://"):]
    if url.startswith("postgresql://"):
        return "postgresql+psycopg://" + url[len("postgresql://"):]
    return url


def build_engine(url: str | None = None):
    target = url or database_url()
    if target.startswith("sqlite:"):
        db_engine = create_engine(target, connect_args={"check_same_thread": False})

        @event.listens_for(db_engine, "connect")
        def _set_sqlite_pragma(dbapi_connection, _connection_record):
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()

        return db_engine
    return create_engine(target, pool_pre_ping=True, pool_recycle=300)


engine = build_engine()


def initialize_storage():
    """Create all production tables without seeding any demo records."""
    Base.metadata.create_all(engine)


def get_db():
    with Session(engine) as session:
        yield session
