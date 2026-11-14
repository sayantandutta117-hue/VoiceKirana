"""Dashboard and Analytics summary endpoints scoped strictly to authenticated owners."""

from datetime import date
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from backend.database import get_db
from backend.models import User
from backend.services.analytics_service import compute_financial_summary
from backend.services.auth_service import get_current_user

router = APIRouter(prefix="/api", tags=["analytics"])


@router.get("/dashboard/summary")
def get_dashboard_summary(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return financial summary for the Dashboard derived strictly from the owner's records."""
    return compute_financial_summary(db, user_id=current_user.id)


@router.get("/analytics/summary")
def get_analytics_summary(
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return filtered financial analytics derived strictly from the owner's records."""
    if start_date and end_date and end_date < start_date:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="end_date must be greater than or equal to start_date.",
        )
    return compute_financial_summary(
        db,
        user_id=current_user.id,
        start_date=start_date,
        end_date=end_date,
    )
