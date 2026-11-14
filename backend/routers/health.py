"""Health and readiness check endpoints."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy import text
from sqlalchemy.orm import Session

from backend.config import get_settings
from backend.database import get_db
from backend.services.gnani_service import check_gnani_health

router = APIRouter(prefix="/api", tags=["health"])


@router.get("/health")
async def health_check(
    check_gnani: bool = Query(default=False, description="When true, probe Gnani API connectivity"),
    db: Session = Depends(get_db),
):
    """Return backend, database, and Gnani Prisma v3.0 configuration health."""
    settings = get_settings()
    db_ok = False
    db_error = None

    try:
        db.execute(text("SELECT 1"))
        db_ok = True
    except Exception as exc:
        db_error = str(exc)

    gnani_info = await check_gnani_health(settings=settings, probe_remote=check_gnani)

    return {
        "status": "ok" if db_ok else "degraded",
        "service": settings.app_name,
        "version": settings.app_version,
        "database": {
            "connected": db_ok,
            "error": db_error,
        },
        "gnani": gnani_info,
    }
