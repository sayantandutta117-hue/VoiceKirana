"""Centralized backend configuration module for VoiceKirana."""

import math
import os
import re
import secrets
from functools import lru_cache
from typing import List, Optional
from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import URL


_RUNTIME_FALLBACK_SECRET = secrets.token_urlsafe(48)

_TWILIO_ACCOUNT_SID_RE = re.compile(r"^AC[0-9a-fA-F]{32}$")
_TWILIO_API_KEY_RE = re.compile(r"^SK[0-9a-fA-F]{32}$")
_TWILIO_PHONE_E164_RE = re.compile(r"^\+[1-9]\d{1,14}$")
_TWILIO_DOMAIN_RE = re.compile(
    r"^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?"
    r"(\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$"
)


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

    # Twilio Agent Connect configuration (optional integration)
    twilio_account_sid: str = ""
    twilio_auth_token: str = ""
    twilio_api_key: str = ""
    twilio_api_secret: str = ""
    twilio_phone_number: Optional[str] = None
    twilio_voice_public_domain: Optional[str] = None

    # Groq LLM configuration (optional integration)
    groq_api_key: str = ""
    groq_model: str = "openai/gpt-oss-20b"
    groq_timeout_seconds: float = 30.0

    @field_validator("twilio_account_sid", mode="before")
    @classmethod
    def _validate_twilio_account_sid(cls, v: object) -> str:
        if v is None:
            return ""
        v = str(v).strip()
        if not v:
            return v
        if not _TWILIO_ACCOUNT_SID_RE.match(v):
            raise ValueError(
                "twilio_account_sid must be a Twilio Account SID "
                "(`AC` followed by 32 hexadecimal characters)"
            )
        return v

    @field_validator("twilio_api_key", mode="before")
    @classmethod
    def _validate_twilio_api_key(cls, v: object) -> str:
        if v is None:
            return ""
        v = str(v).strip()
        if not v:
            return v
        if not _TWILIO_API_KEY_RE.match(v):
            raise ValueError(
                "twilio_api_key must be a Twilio API Key SID "
                "(`SK` followed by 32 hexadecimal characters)"
            )
        return v

    @field_validator("twilio_phone_number", mode="before")
    @classmethod
    def _validate_twilio_phone_number(cls, v: object) -> Optional[str]:
        if v is None:
            return None
        v = str(v).strip()
        if not v:
            return None
        if not _TWILIO_PHONE_E164_RE.match(v):
            raise ValueError(
                "twilio_phone_number must be in E.164 format (e.g., +12345678901)"
            )
        return v

    @field_validator("twilio_voice_public_domain", mode="before")
    @classmethod
    def _validate_twilio_voice_public_domain(cls, v: object) -> Optional[str]:
        if v is None:
            return None
        v = str(v).strip()
        if not v:
            return None
        lower = v.lower()
        for insecure in ("http://", "ws://", "wss://"):
            if lower.startswith(insecure):
                raise ValueError(
                    "twilio_voice_public_domain must be a bare hostname or an "
                    "explicitly secure https:// URL; insecure schemes are rejected"
                )
        if lower.startswith("https://"):
            v = v[len("https://"):]
        if "/" in v or "?" in v or "#" in v or "@" in v or ":" in v:
            raise ValueError(
                "twilio_voice_public_domain must be a bare hostname without "
                "scheme, credentials, path, query, fragment, or port"
            )
        v = v.rstrip("/")
        if not v:
            return None
        if not _TWILIO_DOMAIN_RE.match(v):
            raise ValueError(
                "twilio_voice_public_domain must be a valid hostname "
                "(e.g., example.ngrok.app)"
            )
        return v

    @field_validator("groq_api_key", mode="before")
    @classmethod
    def _validate_groq_api_key(cls, v: object) -> str:
        if v is None:
            return ""
        v = str(v).strip()
        if not v:
            return v
        if not v.startswith("gsk_"):
            raise ValueError(
                "groq_api_key must be a Groq API key "
                "(starts with 'gsk_')"
            )
        suffix = v[4:]
        if not suffix:
            raise ValueError(
                "groq_api_key must have a non-empty key suffix "
                "after the 'gsk_' prefix"
            )
        lowered = v.lower()
        suffix_lowered = suffix.lower()
        placeholder_prefixes = ("your_", "your-", "my_", "change_me", "replace_me", "placeholder")
        placeholder_suffixes = ("_here", "_sid_here", "_token_here", "_key_here", "_secret_here")
        if any(lowered.startswith(prefix) for prefix in placeholder_prefixes):
            raise ValueError(
                "groq_api_key must not be a placeholder value"
            )
        if any(suffix_lowered.startswith(prefix) for prefix in placeholder_prefixes):
            raise ValueError(
                "groq_api_key must not be a placeholder value"
            )
        if any(suffix_lowered.endswith(suffix) for suffix in placeholder_suffixes):
            raise ValueError(
                "groq_api_key must not be a placeholder value"
            )
        if all(ch == "x" for ch in suffix_lowered):
            raise ValueError(
                "groq_api_key must not be a placeholder value"
            )
        return v

    @field_validator("groq_model", mode="before")
    @classmethod
    def _validate_groq_model(cls, v: object) -> str:
        if v is None:
            return "openai/gpt-oss-20b"
        v = str(v).strip()
        if not v:
            raise ValueError(
                "groq_model must not be empty"
            )
        return v

    @field_validator("groq_timeout_seconds", mode="before")
    @classmethod
    def _validate_groq_timeout_seconds(cls, v: object) -> float:
        if v is None:
            return 30.0
        try:
            val = float(v)
        except (TypeError, ValueError):
            raise ValueError(
                "groq_timeout_seconds must be a positive number"
            )
        if math.isnan(val) or math.isinf(val):
            raise ValueError(
                "groq_timeout_seconds must be a finite positive number"
            )
        if val <= 0:
            raise ValueError(
                "groq_timeout_seconds must be greater than zero"
            )
        return val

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

    @property
    def is_twilio_configured(self) -> bool:
        """True only when all Twilio Agent Connect fields required for Voice are set.

        Routes are registered onto the FastAPI app only when this is True, so the
        application starts normally without any Twilio credentials.
        """
        required = {
            "account_sid": self.twilio_account_sid,
            "auth_token": self.twilio_auth_token,
            "api_key": self.twilio_api_key,
            "api_secret": self.twilio_api_secret,
            "phone_number": self.twilio_phone_number,
            "voice_public_domain": self.twilio_voice_public_domain,
        }
        return all(_is_configured_value(value) for value in required.values())

    @property
    def is_groq_configured(self) -> bool:
        """True only when a real Groq API key is configured.

        The Groq service degrades gracefully when this is False, so the
        application starts normally without any Groq credentials.
        """
        key = (self.groq_api_key or "").strip()
        return bool(key and _is_configured_value(key) and key.startswith("gsk_"))


def _is_configured_value(value: Optional[str]) -> bool:
    """Return True when a settings value is a real credential, not empty or a placeholder."""
    if value is None:
        return False
    trimmed = str(value).strip()
    if not trimmed:
        return False
    lowered = trimmed.lower()
    placeholder_prefixes = ("your_", "your-", "my_", "change_me", "replace_me", "placeholder")
    if any(lowered.startswith(prefix) for prefix in placeholder_prefixes):
        return False
    placeholder_suffixes = ("_here", "_sid_here", "_token_here", "_key_here", "_secret_here")
    if any(lowered.endswith(suffix) for suffix in placeholder_suffixes):
        return False

    core = trimmed
    for prefix in ("AC", "SK"):
        if core.upper().startswith(prefix):
            core = core[len(prefix):]
            break
    if core and all(ch == "X" for ch in core):
        return False

    if _TWILIO_PHONE_E164_RE.match(trimmed):
        if trimmed == "+15550000000":
            return False
        if re.match(r"^\+1[2-9]\d{2}55501\d{2}$", trimmed):
            return False

    return True


@lru_cache
def get_settings() -> Settings:
    return Settings()
