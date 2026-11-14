"""Transaction CRUD and deletion endpoints with strict per-user ownership enforcement."""

from datetime import date
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from backend.database import get_db
from backend.models import Transaction, User
from backend.schemas import (
    DeleteAllTransactionsResponse,
    DeleteTransactionResponse,
    TransactionCreate,
    TransactionResponse,
    TransactionUpdate,
)
from backend.services.auth_service import get_current_user, require_csrf

router = APIRouter(prefix="/api/transactions", tags=["transactions"])


@router.post("", response_model=TransactionResponse, status_code=status.HTTP_201_CREATED)
def create_transaction(
    payload: TransactionCreate,
    current_user: User = Depends(require_csrf),
    db: Session = Depends(get_db),
):
    """Persist a validated sale or expense transaction owned strictly by the authenticated user."""
    tx = Transaction(
        user_id=current_user.id,
        transaction_type=payload.transaction_type,
        description=payload.description,
        amount=payload.amount,
        category=payload.category,
        payment_method=payload.payment_method,
        transaction_date=payload.transaction_date,
    )
    try:
        db.add(tx)
        db.commit()
        db.refresh(tx)
        return tx
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to save transaction to database.",
        ) from exc


@router.get("", response_model=List[TransactionResponse])
def list_transactions(
    search: Optional[str] = Query(default=None),
    transaction_type: Optional[str] = Query(default=None),
    category: Optional[str] = Query(default=None),
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    limit: int = Query(default=200, ge=1, le=1000),
    offset: int = Query(default=0, ge=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Retrieve persisted transactions belonging strictly to the authenticated user."""
    query = db.query(Transaction).filter(Transaction.user_id == current_user.id)

    if transaction_type:
        cleaned_type = transaction_type.strip().lower()
        if cleaned_type not in ("sale", "expense"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="transaction_type filter must be 'sale' or 'expense'.",
            )
        query = query.filter(Transaction.transaction_type == cleaned_type)

    if category and category.strip():
        query = query.filter(Transaction.category.ilike(category.strip()))

    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            (Transaction.description.ilike(term)) | (Transaction.category.ilike(term))
        )

    if start_date:
        query = query.filter(Transaction.transaction_date >= start_date)
    if end_date:
        query = query.filter(Transaction.transaction_date <= end_date)

    return (
        query.order_by(Transaction.transaction_date.desc(), Transaction.id.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )


# IMPORTANT: Registered BEFORE dynamic /{transaction_id} routes so 'all' is never treated as an ID.
@router.delete("/all", response_model=DeleteAllTransactionsResponse)
def delete_all_transactions(
    confirm: bool = Query(default=False, description="Must be true to delete all transactions"),
    current_user: User = Depends(require_csrf),
    db: Session = Depends(get_db),
):
    """Delete every persisted transaction belonging to the authenticated user when confirmed."""
    if confirm is not True:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Explicit confirmation (confirm=true) is required to delete all transactions.",
        )

    try:
        deleted_count = (
            db.query(Transaction)
            .filter(Transaction.user_id == current_user.id)
            .delete(synchronize_session=False)
        )
        db.commit()
        return DeleteAllTransactionsResponse(
            deleted=True,
            deleted_count=int(deleted_count or 0),
            message=f"Deleted {int(deleted_count or 0)} transaction(s).",
        )
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to delete all transactions.",
        ) from exc


@router.get("/{transaction_id}", response_model=TransactionResponse)
def get_transaction(
    transaction_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Retrieve a single transaction owned by the authenticated user."""
    tx = (
        db.query(Transaction)
        .filter(Transaction.id == transaction_id, Transaction.user_id == current_user.id)
        .first()
    )
    if not tx:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Transaction {transaction_id} not found.",
        )
    return tx


@router.put("/{transaction_id}", response_model=TransactionResponse)
def update_transaction(
    transaction_id: int,
    payload: TransactionUpdate,
    current_user: User = Depends(require_csrf),
    db: Session = Depends(get_db),
):
    """Update an existing transaction owned by the authenticated user."""
    tx = (
        db.query(Transaction)
        .filter(Transaction.id == transaction_id, Transaction.user_id == current_user.id)
        .first()
    )
    if not tx:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Transaction {transaction_id} not found.",
        )

    update_data = payload.model_dump(exclude_unset=True)
    if not update_data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No fields provided for update.",
        )

    for field, value in update_data.items():
        setattr(tx, field, value)

    try:
        db.commit()
        db.refresh(tx)
        return tx
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to update transaction.",
        ) from exc


@router.delete("/{transaction_id}", response_model=DeleteTransactionResponse)
def delete_transaction(
    transaction_id: int,
    current_user: User = Depends(require_csrf),
    db: Session = Depends(get_db),
):
    """Delete a single persisted transaction owned by the authenticated user."""
    tx = (
        db.query(Transaction)
        .filter(Transaction.id == transaction_id, Transaction.user_id == current_user.id)
        .first()
    )
    if not tx:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Transaction {transaction_id} not found.",
        )

    try:
        db.delete(tx)
        db.commit()
        return DeleteTransactionResponse(
            deleted=True,
            id=transaction_id,
            message=f"Transaction {transaction_id} deleted.",
        )
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to delete transaction.",
        ) from exc
