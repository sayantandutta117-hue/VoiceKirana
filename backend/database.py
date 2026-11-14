"""SQLAlchemy 2 engine, session factory, and declarative base."""

from typing import Generator
from sqlalchemy import create_engine, event
from sqlalchemy.engine import URL
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from backend.config import get_settings


class Base(DeclarativeBase):
    """Declarative base for SQLAlchemy models."""


def normalize_database_url(database_url: str | URL | None = None) -> str | URL:
    raw = database_url if database_url is not None else get_settings().effective_database_url
    if isinstance(raw, URL):
        return raw
    if raw.startswith("postgres://"):
        return "postgresql+psycopg://" + raw[len("postgres://"):]
    if raw.startswith("postgresql://"):
        return "postgresql+psycopg://" + raw[len("postgresql://"):]
    return raw


def create_db_engine(database_url: str | URL | None = None):
    settings = get_settings()
    url = normalize_database_url(database_url)
    is_sqlite = isinstance(url, str) and url.startswith("sqlite")

    if is_sqlite:
        eng = create_engine(
            url,
            connect_args={"check_same_thread": False},
            future=True,
        )

        @event.listens_for(eng, "connect")
        def _set_sqlite_pragma(dbapi_connection, _connection_record):
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.execute("PRAGMA journal_mode=WAL")
            cursor.close()

        return eng

    return create_engine(
        url,
        pool_pre_ping=True,
        pool_size=settings.db_pool_size,
        max_overflow=settings.db_max_overflow,
        future=True,
    )


engine = create_db_engine()
SessionLocal = sessionmaker(bind=engine, autocommit=False, autoflush=False, class_=Session)


def init_db(target_engine=None) -> None:
    """Safely migrate schema without dropping or overwriting existing records."""
    from backend import models  # noqa: F401
    from backend.services.migration_service import run_safe_migrations

    run_safe_migrations(target_engine or engine)


def get_db() -> Generator[Session, None, None]:
    """Yield a transactional database session per request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
