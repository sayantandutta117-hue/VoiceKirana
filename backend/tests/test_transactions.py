"""Automated tests for transaction CRUD, validation, persistence, and deletion."""


def test_health_endpoint(client):
    resp = client.get("/api/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert body["database"]["connected"] is True
    assert "gnani" in body


def test_create_sale_and_expense_and_persistence(auth_client):
    client = auth_client
    sale_resp = client.post(
        "/api/transactions",
        json={
            "transaction_type": "sale",
            "description": "Sold 10L Milk",
            "amount": "500.00",
            "category": "Dairy",
            "payment_method": "Cash",
            "transaction_date": "2026-11-14",
        },
    )
    assert sale_resp.status_code == 201
    sale = sale_resp.json()
    assert sale["transaction_type"] == "sale"
    assert sale["amount"] == "500.00"

    exp_resp = client.post(
        "/api/transactions",
        json={
            "transaction_type": "expense",
            "description": "Wholesale sugar bags",
            "amount": 1250.5,
            "category": "Groceries",
            "payment_method": "UPI",
            "transaction_date": "2026-11-14",
        },
    )
    assert exp_resp.status_code == 201
    exp = exp_resp.json()
    assert exp["transaction_type"] == "expense"
    assert exp["amount"] == "1250.50"

    list_resp = client.get("/api/transactions")
    assert list_resp.status_code == 200
    items = list_resp.json()
    assert len(items) == 2

    single_resp = client.get(f"/api/transactions/{sale['id']}")
    assert single_resp.status_code == 200
    assert single_resp.json()["description"] == "Sold 10L Milk"


def test_update_transaction(auth_client):
    client = auth_client
    created = client.post(
        "/api/transactions",
        json={
            "transaction_type": "sale",
            "description": "Morning chai sales",
            "amount": "150.00",
            "category": "Beverages",
            "payment_method": "Cash",
            "transaction_date": "2026-11-14",
        },
    ).json()

    upd = client.put(
        f"/api/transactions/{created['id']}",
        json={"amount": "225.75", "payment_method": "UPI"},
    )
    assert upd.status_code == 200
    assert upd.json()["amount"] == "225.75"
    assert upd.json()["payment_method"] == "UPI"


def test_delete_single_transaction(auth_client):
    client = auth_client
    created = client.post(
        "/api/transactions",
        json={
            "transaction_type": "expense",
            "description": "Electricity bill",
            "amount": "300.00",
            "category": "Utilities",
            "payment_method": "UPI",
            "transaction_date": "2026-11-14",
        },
    ).json()

    del_resp = client.delete(f"/api/transactions/{created['id']}")
    assert del_resp.status_code == 200
    assert del_resp.json()["deleted"] is True

    get_resp = client.get(f"/api/transactions/{created['id']}")
    assert get_resp.status_code == 404


def test_delete_all_requires_explicit_confirmation(auth_client):
    client = auth_client
    for i in range(3):
        client.post(
            "/api/transactions",
            json={
                "transaction_type": "sale",
                "description": f"Dummy sale {i}",
                "amount": "100.00",
                "category": "Groceries",
                "payment_method": "Cash",
                "transaction_date": "2026-11-14",
            },
        )

    no_confirm = client.delete("/api/transactions/all")
    assert no_confirm.status_code == 400
    assert len(client.get("/api/transactions").json()) == 3

    false_confirm = client.delete("/api/transactions/all?confirm=false")
    assert false_confirm.status_code == 400
    assert len(client.get("/api/transactions").json()) == 3

    yes_confirm = client.delete("/api/transactions/all?confirm=true")
    assert yes_confirm.status_code == 200
    assert yes_confirm.json()["deleted"] is True
    assert yes_confirm.json()["deleted_count"] == 3
    assert len(client.get("/api/transactions").json()) == 0


def test_validation_rejects_invalid_amount_type_and_missing_id(auth_client):
    client = auth_client
    bad_amount = client.post(
        "/api/transactions",
        json={
            "transaction_type": "sale",
            "description": "Zero sale",
            "amount": "0",
            "category": "Dairy",
            "payment_method": "Cash",
            "transaction_date": "2026-11-14",
        },
    )
    assert bad_amount.status_code == 422

    neg_amount = client.post(
        "/api/transactions",
        json={
            "transaction_type": "expense",
            "description": "Negative expense",
            "amount": "-50",
            "category": "Dairy",
            "payment_method": "Cash",
            "transaction_date": "2026-11-14",
        },
    )
    assert neg_amount.status_code == 422

    bad_type = client.post(
        "/api/transactions",
        json={
            "transaction_type": "transfer",
            "description": "Invalid type",
            "amount": "50",
            "category": "Dairy",
            "payment_method": "Cash",
            "transaction_date": "2026-11-14",
        },
    )
    assert bad_type.status_code == 422

    missing = client.get("/api/transactions/99999")
    assert missing.status_code == 404
    missing_del = client.delete("/api/transactions/99999")
    assert missing_del.status_code == 404
