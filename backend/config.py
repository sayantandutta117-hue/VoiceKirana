"""Centralized backend configuration module for VoiceKirana."""

import os
import secrets
from functools import lru_cache
from typing import List, Optional
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import URL


_RUNTIME_FALLBACK_SECRET = secrets.token_urlsafe(48)


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    app_name: str = "VoiceKirana API"
    app_version: str = "1.0.0"
    environment: str = "development"

    # Database: SQLite for local dev/tests or managed PostgreSQL (DATABASE_URL / SQL_*)
    database_url: str = "sqlite:///./voicekirana.db"
    sql_host: Optional[str] = None
    sql_port: int = 5432
    sql_user: Optional[str] = None
    sql_password: Optional[str] = None
    sql_db_name: Optional[str] = None
    db_pool_size: int = 5
    db_max_overflow: int = 10

    backend_host: str = "127.0.0.1"
    backend_port: int = 8001
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"

    # Authentication, sessions, cookies, CSRF & rate limiting
    auth_secret_key: str = Field(default_factory=lambda: os.environ.get("AUTH_SECRET_KEY") or _RUNTIME_FALLBACK_SECRET)
    session_cookie_name: str = "vk_session"
    csrf_cookie_name: str = "vk_csrf"
    session_ttl_hours: int = 168  # 7 days persistent session
    cookie_secure: Optional[bool] = None
    cookie_samesite: str = "lax"
    auth_rate_limit_login_max: int = 10
    auth_rate_limit_register_max: int = 6
    auth_rate_limit_window_seconds: int = 300

    # Gnani AI Prisma v3.0 configuration
    gnani_api_key: str = ""
    gnani_api_url: str = "https://api.vachana.ai/stt/v3"
    gnani_model: str = "prisma-v3.0"
    gnani_timeout_seconds: float = 30.0

    # Audio upload limits
    max_audio_size_bytes: int = 10 * 1024 * 1024  # 10 MB
    max_audio_duration_seconds: float = 30.0  # Gnani REST STT limit is 30s

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def effective_database_url(self) -> str | URL:
        """Return configured SQLAlchemy URL, supporting Cloud SQL env vars or DATABASE_URL."""
        raw_url = (self.database_url or "").strip()
        default_sqlite = "sqlite:///./voicekirana.db"

        # If Cloud SQL / managed Postgres split variables are configured and DATABASE_URL wasn't explicitly overridden
        if self.sql_host and self.sql_user and self.sql_db_name and (not raw_url or raw_url == default_sqlite):
            if self.sql_host.startswith("/"):
                return URL.create(
                    drivername="postgresql+psycopg",
                    username=self.sql_user,
                    password=self.sql_password or None,
                    database=self.sql_db_name,
                    query={"host": self.sql_host},
                )
            return URL.create(
                drivername="postgresql+psycopg",
                username=self.sql_user,
                password=self.sql_password or None,
                host=self.sql_host,
                port=self.sql_port,
                database=self.sql_db_name,
            )

        if raw_url.startswith("postgres://"):
            return "postgresql+psycopg://" + raw_url[len("postgres://"):]
        if raw_url.startswith("postgresql://"):
            return "postgresql+psycopg://" + raw_url[len("postgresql://"):]
        return raw_url or default_sqlite

    @property
    def is_cookie_secure(self) -> bool:
        if self.cookie_secure is not None:
            return bool(self.cookie_secure)
        return self.environment.strip().lower() == "production"

    @property
    def cors_origin_list(self) -> List[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def is_gnani_configured(self) -> bool:
        key = (self.gnani_api_key or "").strip()
        return bool(key and key != "MY_GNANI_API_KEY" and key != "YOUR_GNANI_API_KEY")


@lru_cache
def get_settings() -> Settings:
    return Settings()
