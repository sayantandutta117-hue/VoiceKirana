"""Argon2id password hashing, persistent DB HttpOnly sessions, CSRF, and rate limiting."""

from __future__ import annotations

from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone
import hashlib
import secrets
import threading
from typing import Deque, Dict, Optional, Tuple
from urllib.parse import urlparse

from argon2 import PasswordHasher, Type
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError
from fastapi import Depends, HTTPException, Request, Response, status
from sqlalchemy.orm import Session

from backend.config import Settings, get_settings
from backend.database import get_db
from backend.models import User, UserSession, utc_now


# Explicit Argon2id parameters (OWASP recommended baseline for server auth)
_PASSWORD_HASHER = PasswordHasher(
    time_cost=3,
    memory_cost=65536,
    parallelism=2,
    hash_len=32,
    salt_len=16,
    type=Type.ID,
)

# Precomputed dummy Argon2id hash to prevent timing side-channels when email doesn't exist
_DUMMY_ARGON2_HASH = _PASSWORD_HASHER.hash("VoiceKirana-Dummy-Timing-Guard-99!")


def hash_password(plain_password: str) -> str:
    """Hash a plain password using Argon2id."""
    return _PASSWORD_HASHER.hash(plain_password)


def verify_password(plain_password: str, password_hash: str) -> bool:
    """Verify a password against an Argon2id hash in constant time."""
    try:
        return bool(_PASSWORD_HASHER.verify(password_hash, plain_password))
    except (VerifyMismatchError, InvalidHashError, VerificationError):
        return False


def verify_dummy_password() -> None:
    """Execute a dummy Argon2id verification to equalize failure timing."""
    try:
        _PASSWORD_HASHER.verify(_DUMMY_ARGON2_HASH, "wrong-password-timing-probe")
    except Exception:
        pass


def password_needs_rehash(password_hash: str) -> bool:
    try:
        return _PASSWORD_HASHER.check_needs_rehash(password_hash)
    except Exception:
        return False


def _hash_session_token(raw_token: str) -> str:
    """Hash high-entropy opaque session token using SHA-256 before DB storage."""
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def _as_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _should_use_secure_cookie(request: Optional[Request], settings: Settings) -> bool:
    if settings.cookie_secure is not None:
        return bool(settings.cookie_secure)
    if settings.environment.strip().lower() == "production":
        return True
    if request is not None:
        proto = request.headers.get("x-forwarded-proto", "").split(",")[0].strip().lower()
        if proto == "https" or request.url.scheme == "https":
            return True
    return False


def create_user_session(db: Session, user: User, settings: Optional[Settings] = None) -> Tuple[str, UserSession]:
    """Create a persistent server-side session and return (raw_cookie_token, db_session)."""
    cfg = settings or get_settings()
    raw_token = secrets.token_urlsafe(32)
    csrf_token = secrets.token_urlsafe(32)
    now = utc_now()
    expires_at = now + timedelta(hours=cfg.session_ttl_hours)

    db_session = UserSession(
        token_hash=_hash_session_token(raw_token),
        csrf_token=csrf_token,
        user_id=user.id,
        expires_at=expires_at,
        created_at=now,
        last_seen_at=now,
    )
    db.add(db_session)
    db.commit()
    db.refresh(db_session)
    return raw_token, db_session


def set_auth_cookies(
    response: Response,
    raw_token: str,
    csrf_token: str,
    request: Optional[Request] = None,
    settings: Optional[Settings] = None,
) -> None:
    cfg = settings or get_settings()
    max_age = cfg.session_ttl_hours * 3600
    secure = _should_use_secure_cookie(request, cfg)
    samesite = cfg.cookie_samesite

    response.set_cookie(
        key=cfg.session_cookie_name,
        value=raw_token,
        max_age=max_age,
        httponly=True,
        secure=secure,
        samesite=samesite,
        path="/",
    )
    response.set_cookie(
        key=cfg.csrf_cookie_name,
        value=csrf_token,
        max_age=max_age,
        httponly=False,
        secure=secure,
        samesite=samesite,
        path="/",
    )


def clear_auth_cookies(
    response: Response,
    request: Optional[Request] = None,
    settings: Optional[Settings] = None,
) -> None:
    cfg = settings or get_settings()
    secure = _should_use_secure_cookie(request, cfg)
    samesite = cfg.cookie_samesite
    response.delete_cookie(
        key=cfg.session_cookie_name,
        path="/",
        httponly=True,
        secure=secure,
        samesite=samesite,
    )
    response.delete_cookie(
        key=cfg.csrf_cookie_name,
        path="/",
        httponly=False,
        secure=secure,
        samesite=samesite,
    )


def resolve_active_session(
    request: Request,
    db: Session,
    settings: Optional[Settings] = None,
) -> Optional[UserSession]:
    """Validate HttpOnly session cookie against persisted DB sessions."""
    cfg = settings or get_settings()
    raw_token = request.cookies.get(cfg.session_cookie_name)
    if not raw_token:
        return None

    token_hash = _hash_session_token(raw_token)
    session_row = (
        db.query(UserSession)
        .filter(
            UserSession.token_hash == token_hash,
            UserSession.revoked_at.is_(None),
        )
        .first()
    )
    if not session_row:
        return None

    now = utc_now()
    if _as_utc(session_row.expires_at) <= now:
        return None

    user = session_row.user
    if not user or not user.is_active:
        return None

    # Refresh last_seen_at periodically (every 5 minutes) to avoid needless writes
    if (now - _as_utc(session_row.last_seen_at)) > timedelta(minutes=5):
        session_row.last_seen_at = now
        db.commit()

    return session_row


def get_current_session(
    request: Request,
    db: Session = Depends(get_db),
) -> UserSession:
    session_row = resolve_active_session(request, db)
    if not session_row:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please sign in to access your VoiceKirana ledger.",
        )
    return session_row


def get_current_user(
    session_row: UserSession = Depends(get_current_session),
) -> User:
    return session_row.user


def _validate_same_origin(request: Request, settings: Settings) -> None:
    """Validate Origin/Referer header when supplied by browsers."""
    origin = request.headers.get("origin")
    if origin:
        allowed = set(settings.cors_origin_list)
        req_origin = f"{request.url.scheme}://{request.url.netloc}"
        allowed.add(req_origin)
        host = request.headers.get("host")
        if host:
            allowed.add(f"http://{host}")
            allowed.add(f"https://{host}")
        if origin not in allowed:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Cross-origin state-changing request rejected.",
            )
        return

    referer = request.headers.get("referer")
    if referer:
        parsed = urlparse(referer)
        ref_origin = f"{parsed.scheme}://{parsed.netloc}"
        allowed = set(settings.cors_origin_list)
        host = request.headers.get("host")
        if host:
            allowed.add(f"http://{host}")
            allowed.add(f"https://{host}")
        if ref_origin and ref_origin not in allowed:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Cross-origin referer rejected.",
            )


def require_csrf(
    request: Request,
    session_row: UserSession = Depends(get_current_session),
) -> User:
    """Enforce CSRF token + origin check for cookie-authenticated mutating requests."""
    settings = get_settings()
    _validate_same_origin(request, settings)

    header_token = request.headers.get("x-csrf-token", "").strip()
    if not header_token or not secrets.compare_digest(header_token, session_row.csrf_token):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="CSRF verification failed. Please refresh the page and try again.",
        )

    cookie_csrf = request.cookies.get(settings.csrf_cookie_name)
    if cookie_csrf is not None and not secrets.compare_digest(cookie_csrf.strip(), session_row.csrf_token):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="CSRF cookie mismatch. Please refresh and sign in again.",
        )

    return session_row.user


class SlidingWindowRateLimiter:
    """In-memory sliding-window rate limiter for authentication endpoints."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._hits: Dict[str, Deque[float]] = defaultdict(deque)

    def check_and_record(self, key: str, max_requests: int, window_seconds: int) -> None:
        import time

        now = time.monotonic()
        cutoff = now - window_seconds
        with self._lock:
            bucket = self._hits[key]
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()
            if len(bucket) >= max_requests:
                retry_after = max(1, int(bucket[0] + window_seconds - now) + 1)
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Too many authentication attempts. Please wait a few minutes and try again.",
                    headers={"Retry-After": str(retry_after)},
                )
            bucket.append(now)

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()


auth_rate_limiter = SlidingWindowRateLimiter()


def extract_client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        first_ip = forwarded.split(",")[0].strip()
        if first_ip:
            return first_ip
    if request.client and request.client.host:
        return request.client.host
    return "unknown"
