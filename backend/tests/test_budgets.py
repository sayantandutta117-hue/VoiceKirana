"""Tests for Budget CRUD and real expense-derived usage calculations."""


def test_budget_lifecycle_and_expense_usage(auth_client):
    client = auth_client
    # Creating a budget must NOT create any transaction
    b_resp = client.post(
        "/api/budgets",
        json={
            "category": "Dairy",
            "amount": "1000.00",
            "period": "monthly",
            "start_date": "2026-11-01",
            "end_date": "2026-11-30",
        },
    )
    assert b_resp.status_code == 201
    budget = b_resp.json()
    assert budget["actual_spent"] == "0.00"
    assert budget["usage_percentage"] == "0.00"
    assert budget["status"] == "normal"

    # Confirm no transactions were created
    assert len(client.get("/api/transactions").json()) == 0

    # Add a sale in Dairy — must NOT count toward expense budget usage
    client.post(
        "/api/transactions",
        json={
            "transaction_type": "sale",
            "description": "Milk sold",
            "amount": "900.00",
            "category": "Dairy",
            "payment_method": "Cash",
            "transaction_date": "2026-11-10",
        },
    )
    assert client.get("/api/budgets").json()[0]["actual_spent"] == "0.00"

    # Add an expense of 850 in Dairy -> 85% nearing limit
    exp_resp = client.post(
        "/api/transactions",
        json={
            "transaction_type": "expense",
            "description": "Wholesale milk crates",
            "amount": "850.00",
            "category": "Dairy",
            "payment_method": "UPI",
            "transaction_date": "2026-11-12",
        },
    )
    exp_id = exp_resp.json()["id"]
    b_list = client.get("/api/budgets").json()
    assert b_list[0]["actual_spent"] == "850.00"
    assert b_list[0]["remaining_amount"] == "150.00"
    assert b_list[0]["usage_percentage"] == "85.00"
    assert b_list[0]["status"] == "nearing"

    # Update expense to 1200 -> 120% over budget
    client.put(f"/api/transactions/{exp_id}", json={"amount": "1200.00"})
    b_over = client.get("/api/budgets").json()[0]
    assert b_over["actual_spent"] == "1200.00"
    assert b_over["remaining_amount"] == "-200.00"
    assert b_over["usage_percentage"] == "120.00"
    assert b_over["status"] == "over"

    # Delete budget
    del_b = client.delete(f"/api/budgets/{budget['id']}")
    assert del_b.status_code == 200
    assert len(client.get("/api/budgets").json()) == 0
