"""Budget management endpoints with backend actual-spending calculation and ownership checks."""

from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from backend.database import get_db
from backend.models import Budget, User
from backend.schemas import BudgetCreate, BudgetUpdate, BudgetWithUsageResponse
from backend.services.analytics_service import compute_budget_usage
from backend.services.auth_service import get_current_user, require_csrf

router = APIRouter(prefix="/api/budgets", tags=["budgets"])


@router.post("", response_model=BudgetWithUsageResponse, status_code=status.HTTP_201_CREATED)
def create_budget(
    payload: BudgetCreate,
    current_user: User = Depends(require_csrf),
    db: Session = Depends(get_db),
):
    """Create a new spending budget owned strictly by the authenticated user."""
    budget = Budget(
        user_id=current_user.id,
        category=payload.category,
        amount=payload.amount,
        period=payload.period,
        start_date=payload.start_date,
        end_date=payload.end_date,
    )
    try:
        db.add(budget)
        db.commit()
        db.refresh(budget)
        return compute_budget_usage(db, user_id=current_user.id, budgets=[budget])[0]
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create budget.",
        ) from exc


@router.get("", response_model=List[BudgetWithUsageResponse])
def list_budgets(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List all budgets belonging to the authenticated user with expense usage."""
    return compute_budget_usage(db, user_id=current_user.id)


@router.put("/{budget_id}", response_model=BudgetWithUsageResponse)
def update_budget(
    budget_id: int,
    payload: BudgetUpdate,
    current_user: User = Depends(require_csrf),
    db: Session = Depends(get_db),
):
    """Update an existing budget owned by the authenticated user."""
    budget = (
        db.query(Budget)
        .filter(Budget.id == budget_id, Budget.user_id == current_user.id)
        .first()
    )
    if not budget:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Budget {budget_id} not found.",
        )

    update_data = payload.model_dump(exclude_unset=True)
    if not update_data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No fields provided for update.",
        )

    new_start = update_data.get("start_date", budget.start_date)
    new_end = update_data.get("end_date", budget.end_date)
    if new_end < new_start:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="end_date must be greater than or equal to start_date.",
        )

    for field, value in update_data.items():
        setattr(budget, field, value)

    try:
        db.commit()
        db.refresh(budget)
        return compute_budget_usage(db, user_id=current_user.id, budgets=[budget])[0]
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to update budget.",
        ) from exc


@router.delete("/{budget_id}")
def delete_budget(
    budget_id: int,
    current_user: User = Depends(require_csrf),
    db: Session = Depends(get_db),
):
    """Delete a budget owned by the authenticated user."""
    budget = (
        db.query(Budget)
        .filter(Budget.id == budget_id, Budget.user_id == current_user.id)
        .first()
    )
    if not budget:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Budget {budget_id} not found.",
        )

    try:
        db.delete(budget)
        db.commit()
        return {"deleted": True, "id": budget_id, "message": f"Budget {budget_id} deleted."}
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to delete budget.",
        ) from exc
