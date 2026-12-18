"""Persistent study records for LockIN."""

import os
from datetime import datetime, timezone
from pathlib import Path

from sqlalchemy import DateTime, Integer, JSON, String, create_engine, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column


class Base(DeclarativeBase):
    pass


class ProgressRecord(Base):
    __tablename__ = "learner_progress"

    learner_id: Mapped[str] = mapped_column(String(160), primary_key=True)
    profile: Mapped[dict] = mapped_column(JSON, nullable=False)
    memory: Mapped[dict] = mapped_column(JSON, nullable=False)
    version: Mapped[int] = mapped_column(Integer, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


def database_url():
    default_path = (Path(__file__).resolve().parent / "lockin.db").as_posix()
    url = os.environ.get("DATABASE_URL", f"sqlite:///{default_path}")
    if url.startswith("postgres://"):
        return "postgresql+psycopg://" + url[len("postgres://"):]
    if url.startswith("postgresql://"):
        return "postgresql+psycopg://" + url[len("postgresql://"):]
    return url


url = database_url()
engine = create_engine(url, connect_args={"check_same_thread": False} if url.startswith("sqlite:") else {})


def initialize_storage():
    Base.metadata.create_all(engine)


def record_data(record):
    return {
        "profile": record.profile,
        "memory": record.memory,
        "version": record.version,
        "updatedAt": record.updated_at.isoformat(),
    }


def load_progress(learner_id):
    with Session(engine) as session:
        record = session.get(ProgressRecord, learner_id)
        return record_data(record) if record else None


class ProgressConflict(Exception):
    pass


def save_progress(learner_id, profile, memory, version):
    now = datetime.now(timezone.utc)
    with Session(engine) as session:
        if version == 0:
            record = ProgressRecord(
                learner_id=learner_id, profile=profile, memory=memory, version=1, updated_at=now
            )
            session.add(record)
            try:
                session.commit()
            except IntegrityError as error:
                session.rollback()
                raise ProgressConflict() from error
            return record_data(record)
        result = session.execute(
            update(ProgressRecord)
            .where(ProgressRecord.learner_id == learner_id, ProgressRecord.version == version)
            .values(profile=profile, memory=memory, version=version + 1, updated_at=now)
        )
        if result.rowcount != 1:
            session.rollback()
            raise ProgressConflict()
        session.commit()
        return {"profile": profile, "memory": memory, "version": version + 1, "updatedAt": now.isoformat()}
