"""Financial calculations for Dashboard, Budgets, and Analytics using Decimal arithmetic."""

from __future__ import annotations

from collections import defaultdict
from datetime import date
from decimal import Decimal, ROUND_HALF_UP
from typing import Any, Dict, List, Optional

from sqlalchemy.orm import Session

from backend.models import Budget, Transaction


ZERO = Decimal("0.00")
HUNDRED = Decimal("100.00")


def _to_money(val: Optional[Decimal]) -> Decimal:
    if val is None:
        return ZERO
    return Decimal(val).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def compute_budget_usage(
    db: Session,
    user_id: int,
    budgets: Optional[List[Budget]] = None,
) -> List[Dict[str, Any]]:
    """Compute actual spending from persisted expense transactions owned by user_id."""
    if budgets is not None:
        budget_rows = [b for b in budgets if b.user_id == user_id]
    else:
        budget_rows = (
            db.query(Budget)
            .filter(Budget.user_id == user_id)
            .order_by(Budget.start_date.desc(), Budget.id.desc())
            .all()
        )
    if not budget_rows:
        return []

    expenses = (
        db.query(Transaction)
        .filter(
            Transaction.user_id == user_id,
            Transaction.transaction_type == "expense",
        )
        .all()
    )

    results: List[Dict[str, Any]] = []
    for b in budget_rows:
        limit_amt = _to_money(b.amount)
        b_cat_lower = b.category.strip().lower()
        is_overall = b_cat_lower in ("all", "all expenses", "overall", "total")

        actual = ZERO
        for tx in expenses:
            if tx.transaction_date < b.start_date or tx.transaction_date > b.end_date:
                continue
            if is_overall or tx.category.strip().lower() == b_cat_lower:
                actual += _to_money(tx.amount)

        actual = _to_money(actual)
        remaining = _to_money(limit_amt - actual)

        if limit_amt > ZERO:
            pct = ((actual / limit_amt) * Decimal("100")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        else:
            pct = ZERO

        if actual > limit_amt and limit_amt > ZERO:
            status = "over"
        elif pct >= Decimal("80.00") and limit_amt > ZERO:
            status = "nearing"
        else:
            status = "normal"

        results.append({
            "id": b.id,
            "category": b.category,
            "amount": str(limit_amt),
            "period": b.period,
            "start_date": b.start_date.isoformat(),
            "end_date": b.end_date.isoformat(),
            "actual_spent": str(actual),
            "remaining_amount": str(remaining),
            "usage_percentage": str(pct),
            "status": status,
            "created_at": b.created_at.isoformat(),
            "updated_at": b.updated_at.isoformat(),
        })

    return results


def compute_financial_summary(
    db: Session,
    user_id: int,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
) -> Dict[str, Any]:
    """Derive Dashboard and Analytics metrics strictly from the authenticated owner's records."""
    query = db.query(Transaction).filter(Transaction.user_id == user_id)
    if start_date is not None:
        query = query.filter(Transaction.transaction_date >= start_date)
    if end_date is not None:
        query = query.filter(Transaction.transaction_date <= end_date)

    transactions = query.order_by(Transaction.transaction_date.asc(), Transaction.id.asc()).all()

    total_sales = ZERO
    total_expenses = ZERO
    sale_count = 0
    expense_count = 0

    monthly_buckets: Dict[str, Dict[str, Decimal]] = defaultdict(lambda: {"sales": ZERO, "expenses": ZERO})
    expense_by_category: Dict[str, Decimal] = defaultdict(lambda: ZERO)
    sales_by_category: Dict[str, Decimal] = defaultdict(lambda: ZERO)
    by_payment_method: Dict[str, Dict[str, Decimal | int]] = defaultdict(
        lambda: {"sales": ZERO, "expenses": ZERO, "total": ZERO, "count": 0}
    )

    for tx in transactions:
        amt = _to_money(tx.amount)
        month_key = tx.transaction_date.strftime("%Y-%m")
        method = tx.payment_method or "Cash"

        if tx.transaction_type == "sale":
            total_sales += amt
            sale_count += 1
            monthly_buckets[month_key]["sales"] += amt
            sales_by_category[tx.category] += amt
            by_payment_method[method]["sales"] = _to_money(by_payment_method[method]["sales"]) + amt
        else:
            total_expenses += amt
            expense_count += 1
            monthly_buckets[month_key]["expenses"] += amt
            expense_by_category[tx.category] += amt
            by_payment_method[method]["expenses"] = _to_money(by_payment_method[method]["expenses"]) + amt

        by_payment_method[method]["total"] = _to_money(by_payment_method[method]["total"]) + amt
        by_payment_method[method]["count"] = int(by_payment_method[method]["count"]) + 1

    total_sales = _to_money(total_sales)
    total_expenses = _to_money(total_expenses)
    net_balance = _to_money(total_sales - total_expenses)

    monthly_series = []
    running_net = ZERO
    for month_key in sorted(monthly_buckets.keys()):
        m_sales = _to_money(monthly_buckets[month_key]["sales"])
        m_expenses = _to_money(monthly_buckets[month_key]["expenses"])
        m_net = _to_money(m_sales - m_expenses)
        running_net = _to_money(running_net + m_net)
        monthly_series.append({
            "month": month_key,
            "sales": str(m_sales),
            "expenses": str(m_expenses),
            "net_balance": str(m_net),
            "cumulative_net": str(running_net),
        })

    category_expenses = [
        {"category": cat, "amount": str(_to_money(amt))}
        for cat, amt in sorted(expense_by_category.items(), key=lambda x: x[1], reverse=True)
    ]

    category_sales = [
        {"category": cat, "amount": str(_to_money(amt))}
        for cat, amt in sorted(sales_by_category.items(), key=lambda x: x[1], reverse=True)
    ]

    payment_methods = [
        {
            "payment_method": method,
            "sales": str(_to_money(vals["sales"])),
            "expenses": str(_to_money(vals["expenses"])),
            "total": str(_to_money(vals["total"])),
            "count": vals["count"],
        }
        for method, vals in sorted(by_payment_method.items(), key=lambda x: x[1]["total"], reverse=True)
    ]

    recent_transactions = [
        {
            "id": tx.id,
            "transaction_type": tx.transaction_type,
            "description": tx.description,
            "amount": str(_to_money(tx.amount)),
            "category": tx.category,
            "payment_method": tx.payment_method,
            "transaction_date": tx.transaction_date.isoformat(),
            "created_at": tx.created_at.isoformat(),
        }
        for tx in reversed(transactions[-5:])
    ]

    budgets_with_usage = compute_budget_usage(db, user_id=user_id)

    return {
        "total_sales": str(total_sales),
        "total_expenses": str(total_expenses),
        "net_balance": str(net_balance),
        "transaction_count": len(transactions),
        "sale_count": sale_count,
        "expense_count": expense_count,
        "recent_transactions": recent_transactions,
        "monthly_overview": monthly_series,
        "category_expenses": category_expenses,
        "category_sales": category_sales,
        "payment_methods": payment_methods,
        "budgets": budgets_with_usage,
    }
