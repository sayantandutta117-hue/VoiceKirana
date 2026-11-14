"""Tests for Dashboard and Analytics financial calculations."""


def test_empty_dashboard_and_analytics(auth_client):
    dash = auth_client.get("/api/dashboard/summary").json()
    assert dash["total_sales"] == "0.00"
    assert dash["total_expenses"] == "0.00"
    assert dash["net_balance"] == "0.00"
    assert dash["transaction_count"] == 0
    assert dash["monthly_overview"] == []


def test_analytics_calculations_and_date_filter(auth_client):
    client = auth_client
    client.post(
        "/api/transactions",
        json={
            "transaction_type": "sale",
            "description": "October Rice Sale",
            "amount": "2000.00",
            "category": "Groceries",
            "payment_method": "UPI",
            "transaction_date": "2026-10-15",
        },
    )
    client.post(
        "/api/transactions",
        json={
            "transaction_type": "sale",
            "description": "November Milk Sale",
            "amount": "500.50",
            "category": "Dairy",
            "payment_method": "Cash",
            "transaction_date": "2026-11-10",
        },
    )
    client.post(
        "/api/transactions",
        json={
            "transaction_type": "expense",
            "description": "November Electricity",
            "amount": "300.25",
            "category": "Utilities",
            "payment_method": "UPI",
            "transaction_date": "2026-11-11",
        },
    )

    full = client.get("/api/analytics/summary").json()
    assert full["total_sales"] == "2500.50"
    assert full["total_expenses"] == "300.25"
    assert full["net_balance"] == "2200.25"
    assert full["transaction_count"] == 3
    assert len(full["monthly_overview"]) == 2
    assert len(full["category_expenses"]) == 1
    assert len(full["payment_methods"]) == 2

    nov_only = client.get("/api/analytics/summary?start_date=2026-11-01&end_date=2026-11-30").json()
    assert nov_only["total_sales"] == "500.50"
    assert nov_only["total_expenses"] == "300.25"
    assert nov_only["net_balance"] == "200.25"
    assert nov_only["transaction_count"] == 2
