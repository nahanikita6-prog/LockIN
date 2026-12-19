"""Separate student and teacher authentication and session helpers."""

import hashlib
import hmac
import os
import re
import secrets
from datetime import timedelta

from fastapi import Depends, HTTPException, Request, Response
from sqlalchemy.orm import Session

from progress_storage import (
    AuthSession,
    StudentAccount,
    TeacherAccount,
    ensure_utc,
    get_db,
    utcnow,
)

STUDENT_COOKIE = "lockin_student_session"
TEACHER_COOKIE = "lockin_teacher_session"
SESSION_DAYS = 14
PBKDF2_ITERATIONS = 120_000
EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def normalize_email(email: str) -> str:
    cleaned = email.strip().lower()
    if not EMAIL_PATTERN.match(cleaned) or len(cleaned) > 160:
        raise HTTPException(422, "Please enter a valid email address.")
    return cleaned


def clean_required(value: str, label: str, max_len: int = 80) -> str:
    cleaned = value.strip()
    if not cleaned:
        raise HTTPException(422, f"{label} is required.")
    if len(cleaned) > max_len:
        raise HTTPException(422, f"{label} must be {max_len} characters or fewer.")
    return cleaned


def hash_password(password: str) -> str:
    if len(password) < 6:
        raise HTTPException(422, "Password must be at least 6 characters.")
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, PBKDF2_ITERATIONS)
    return f"pbkdf2_sha256${salt.hex()}${digest.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        scheme, salt_hex, digest_hex = stored.split("$", 2)
        if scheme != "pbkdf2_sha256":
            return False
        salt = bytes.fromhex(salt_hex)
        expected = bytes.fromhex(digest_hex)
    except ValueError:
        return False
    actual = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, PBKDF2_ITERATIONS)
    return hmac.compare_digest(actual, expected)


def _token_hash(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def cookie_name_for(role: str) -> str:
    return STUDENT_COOKIE if role == "student" else TEACHER_COOKIE


def _secure_cookies_enabled() -> bool:
    raw = os.environ.get("COOKIE_SECURE", "").strip().lower()
    if raw in {"1", "true", "yes", "on"}:
        return True
    if raw in {"0", "false", "no", "off"}:
        return False
    return os.environ.get("VERCEL", "").strip() == "1"


def create_session(db: Session, response: Response, account_id: str, role: str) -> str:
    token = secrets.token_urlsafe(32)
    session_row = AuthSession(
        token_hash=_token_hash(token),
        account_id=account_id,
        role=role,
        expires_at=utcnow() + timedelta(days=SESSION_DAYS),
    )
    db.add(session_row)
    db.commit()
    response.set_cookie(
        key=cookie_name_for(role),
        value=token,
        httponly=True,
        samesite="lax",
        secure=_secure_cookies_enabled(),
        path="/",
        max_age=SESSION_DAYS * 86400,
    )
    return token


def revoke_session(request: Request, response: Response, db: Session, role: str):
    token = request.cookies.get(cookie_name_for(role))
    if token:
        row = db.get(AuthSession, _token_hash(token))
        if row and row.role == role:
            db.delete(row)
            db.commit()
    response.delete_cookie(
        key=cookie_name_for(role),
        path="/",
        httponly=True,
        samesite="lax",
        secure=_secure_cookies_enabled(),
    )


def _lookup_account(request: Request, db: Session, role: str):
    token = request.cookies.get(cookie_name_for(role))
    if not token:
        return None
    row = db.get(AuthSession, _token_hash(token))
    if not row or row.role != role:
        return None
    if ensure_utc(row.expires_at) <= utcnow():
        db.delete(row)
        db.commit()
        return None
    model = StudentAccount if role == "student" else TeacherAccount
    return db.get(model, row.account_id)


def optional_student(request: Request, db: Session = Depends(get_db)) -> StudentAccount | None:
    return _lookup_account(request, db, "student")


def optional_teacher(request: Request, db: Session = Depends(get_db)) -> TeacherAccount | None:
    return _lookup_account(request, db, "teacher")


def require_student(request: Request, db: Session = Depends(get_db)) -> StudentAccount:
    student = _lookup_account(request, db, "student")
    if not student:
        raise HTTPException(401, "Student sign-in required.")
    return student


def require_teacher(request: Request, db: Session = Depends(get_db)) -> TeacherAccount:
    teacher = _lookup_account(request, db, "teacher")
    if not teacher:
        raise HTTPException(401, "Teacher sign-in required.")
    return teacher
