"""Authentication and session management endpoints."""

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from backend.config import get_settings
from backend.database import get_db
from backend.models import User, UserSession, utc_now
from backend.schemas import (
    AuthSessionResponse,
    LoginRequest,
    RegisterRequest,
    UserProfileResponse,
)
from backend.services.auth_service import (
    auth_rate_limiter,
    clear_auth_cookies,
    create_user_session,
    extract_client_ip,
    get_current_session,
    hash_password,
    password_needs_rehash,
    require_csrf,
    set_auth_cookies,
    verify_dummy_password,
    verify_password,
)

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/register", response_model=AuthSessionResponse, status_code=status.HTTP_201_CREATED)
def register_shopkeeper(
    payload: RegisterRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    """Register a new shopkeeper account, hash password with Argon2id, and open a session."""
    settings = get_settings()
    client_ip = extract_client_ip(request)
    auth_rate_limiter.check_and_record(
        f"register:ip:{client_ip}",
        max_requests=settings.auth_rate_limit_register_max,
        window_seconds=settings.auth_rate_limit_window_seconds,
    )

    existing = db.query(User).filter(User.email == payload.email).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user = User(
        shopkeeper_name=payload.shopkeeper_name,
        shop_name=payload.shop_name,
        email=payload.email,
        password_hash=hash_password(payload.password),
        is_active=True,
    )
    try:
        db.add(user)
        db.commit()
        db.refresh(user)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        ) from exc

    raw_token, db_session = create_user_session(db, user, settings=settings)
    set_auth_cookies(response, raw_token, db_session.csrf_token, request=request, settings=settings)

    return AuthSessionResponse(
        authenticated=True,
        user=UserProfileResponse.model_validate(user),
        csrf_token=db_session.csrf_token,
    )


@router.post("/login", response_model=AuthSessionResponse)
def login_shopkeeper(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    """Authenticate an existing shopkeeper with Argon2id and issue an HttpOnly session cookie."""
    settings = get_settings()
    client_ip = extract_client_ip(request)
    auth_rate_limiter.check_and_record(
        f"login:ip:{client_ip}",
        max_requests=settings.auth_rate_limit_login_max,
        window_seconds=settings.auth_rate_limit_window_seconds,
    )
    auth_rate_limiter.check_and_record(
        f"login:email:{payload.email}",
        max_requests=settings.auth_rate_limit_login_max,
        window_seconds=settings.auth_rate_limit_window_seconds,
    )

    user = db.query(User).filter(User.email == payload.email).first()
    if not user:
        verify_dummy_password()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    if not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account is deactivated. Contact support.",
        )

    if password_needs_rehash(user.password_hash):
        user.password_hash = hash_password(payload.password)
        db.commit()

    raw_token, db_session = create_user_session(db, user, settings=settings)
    set_auth_cookies(response, raw_token, db_session.csrf_token, request=request, settings=settings)

    return AuthSessionResponse(
        authenticated=True,
        user=UserProfileResponse.model_validate(user),
        csrf_token=db_session.csrf_token,
    )


@router.post("/logout")
def logout_shopkeeper(
    request: Request,
    response: Response,
    _csrf_user: User = Depends(require_csrf),
    session_row: UserSession = Depends(get_current_session),
    db: Session = Depends(get_db),
):
    """Revoke current server-side session and clear HttpOnly cookies."""
    session_row.revoked_at = utc_now()
    db.commit()
    clear_auth_cookies(response, request=request)
    return {"logged_out": True}


@router.get("/me", response_model=AuthSessionResponse)
def get_authenticated_me(
    request: Request,
    response: Response,
    session_row: UserSession = Depends(get_current_session),
):
    """Return the authenticated shopkeeper profile and active CSRF token."""
    settings = get_settings()
    raw_token = request.cookies.get(settings.session_cookie_name)
    if raw_token:
        set_auth_cookies(response, raw_token, session_row.csrf_token, request=request, settings=settings)
    return AuthSessionResponse(
        authenticated=True,
        user=UserProfileResponse.model_validate(session_row.user),
        csrf_token=session_row.csrf_token,
    )
