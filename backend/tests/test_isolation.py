"""Two-shopkeeper multi-tenant isolation, unauthenticated rejection, and CSRF security tests."""

from datetime import date
from decimal import Decimal

from backend.models import Budget, Transaction


def test_unauthenticated_access_is_blocked_across_all_private_endpoints(client, db_session):
    # Seed an unassigned legacy transaction & budget to prove zero leakage before login
    db_session.add(
        Transaction(
            user_id=None,
            transaction_type="sale",
            description="Private legacy sale",
            amount=Decimal("999.00"),
            category="Groceries",
            payment_method="Cash",
            transaction_date=date(2026, 11, 10),
        )
    )
    db_session.add(
        Budget(
            user_id=None,
            category="Groceries",
            amount=Decimal("5000.00"),
            period="monthly",
            start_date=date(2026, 11, 1),
            end_date=date(2026, 11, 30),
        )
    )
    db_session.commit()

    assert client.get("/api/auth/me").status_code == 401
    assert client.get("/api/transactions").status_code == 401
    assert client.get("/api/transactions/1").status_code == 401
    assert client.post("/api/transactions", json={}).status_code == 401
    assert client.put("/api/transactions/1", json={}).status_code == 401
    assert client.delete("/api/transactions/1").status_code == 401
    assert client.delete("/api/transactions/all?confirm=true").status_code == 401
    assert client.get("/api/budgets").status_code == 401
    assert client.post("/api/budgets", json={}).status_code == 401
    assert client.put("/api/budgets/1", json={}).status_code == 401
    assert client.delete("/api/budgets/1").status_code == 401
    assert client.get("/api/dashboard/summary").status_code == 401
    assert client.get("/api/analytics/summary").status_code == 401
    assert client.post("/api/voice/extract", json={"transcript": "Sold milk 500"}).status_code == 401
    assert client.post("/api/voice/transcribe").status_code == 401


def test_two_shopkeepers_cannot_read_modify_delete_or_infer_each_others_data(
    shopkeeper_factory, db_session
):
    # Also ensure unassigned legacy rows remain hidden from both newly registered users
    legacy_tx = Transaction(
        user_id=None,
        transaction_type="sale",
        description="Unclaimed legacy record",
        amount=Decimal("777.00"),
        category="Dairy",
        payment_method="Cash",
        transaction_date=date(2026, 11, 1),
    )
    db_session.add(legacy_tx)
    db_session.commit()
    db_session.refresh(legacy_tx)

    alice = shopkeeper_factory(
        email="ramesh@patelkirana.in",
        shopkeeper_name="Ramesh Patel",
        shop_name="Patel Kirana",
    )
    bob = shopkeeper_factory(
        email="sunita@devistore.in",
        shopkeeper_name="Sunita Devi",
        shop_name="Devi General Store",
    )

    # Ramesh creates sale, expense, and budget (even if client injects bogus user_id=999)
    a_sale = alice.post(
        "/api/transactions",
        json={
            "user_id": 999,
            "transaction_type": "sale",
            "description": "Ramesh Basmati Rice Sale",
            "amount": "2500.00",
            "category": "Groceries",
            "payment_method": "UPI",
            "transaction_date": "2026-11-14",
        },
    )
    assert a_sale.status_code == 201
    a_sale_id = a_sale.json()["id"]

    a_exp = alice.post(
        "/api/transactions",
        json={
            "transaction_type": "expense",
            "description": "Ramesh Milk Wholesale",
            "amount": "800.00",
            "category": "Dairy",
            "payment_method": "Cash",
            "transaction_date": "2026-11-14",
        },
    )
    assert a_exp.status_code == 201

    a_budget = alice.post(
        "/api/budgets",
        json={
            "category": "Dairy",
            "amount": "1000.00",
            "period": "monthly",
            "start_date": "2026-11-01",
            "end_date": "2026-11-30",
        },
    )
    assert a_budget.status_code == 201
    a_budget_id = a_budget.json()["id"]

    # Sunita starts completely empty — zero visibility into Ramesh or legacy records
    assert bob.get("/api/transactions").json() == []
    assert bob.get("/api/budgets").json() == []
    bob_dash = bob.get("/api/dashboard/summary").json()
    assert bob_dash["total_sales"] == "0.00"
    assert bob_dash["total_expenses"] == "0.00"
    assert bob_dash["transaction_count"] == 0
    assert bob_dash["budgets"] == []
    bob_analytics = bob.get("/api/analytics/summary").json()
    assert bob_analytics["total_sales"] == "0.00"
    assert bob_analytics["transaction_count"] == 0

    # Cross-account ID guessing/enumeration blocked cleanly with 404
    assert bob.get(f"/api/transactions/{a_sale_id}").status_code == 404
    assert bob.put(f"/api/transactions/{a_sale_id}", json={"amount": "1.00"}).status_code == 404
    assert bob.delete(f"/api/transactions/{a_sale_id}").status_code == 404
    assert bob.get(f"/api/transactions/{legacy_tx.id}").status_code == 404
    assert bob.put(f"/api/budgets/{a_budget_id}", json={"amount": "99999.00"}).status_code == 404
    assert bob.delete(f"/api/budgets/{a_budget_id}").status_code == 404

    # Spoofing user_id=alice.user['id'] on creation still binds record strictly to Sunita
    b_sale = bob.post(
        "/api/transactions",
        json={
            "user_id": alice.user["id"],
            "transaction_type": "sale",
            "description": "Sunita Tea Sale",
            "amount": "900.00",
            "category": "Beverages",
            "payment_method": "Cash",
            "transaction_date": "2026-11-14",
        },
    )
    assert b_sale.status_code == 201
    b_tx_db = db_session.query(Transaction).filter(Transaction.id == b_sale.json()["id"]).one()
    assert b_tx_db.user_id == bob.user["id"]

    # Sunita also runs a matching Dairy expense — must NOT affect Ramesh's Dairy budget!
    b_exp = bob.post(
        "/api/transactions",
        json={
            "transaction_type": "expense",
            "description": "Sunita Dairy Purchase",
            "amount": "500.00",
            "category": "Dairy",
            "payment_method": "UPI",
            "transaction_date": "2026-11-14",
        },
    )
    assert b_exp.status_code == 201

    # Verify Ramesh's dashboard, budgets, and transactions are completely untouched
    alice_dash = alice.get("/api/dashboard/summary").json()
    assert alice_dash["total_sales"] == "2500.00"
    assert alice_dash["total_expenses"] == "800.00"
    assert alice_dash["net_balance"] == "1700.00"
    assert alice_dash["transaction_count"] == 2
    alice_budgets = alice.get("/api/budgets").json()
    assert len(alice_budgets) == 1
    assert alice_budgets[0]["actual_spent"] == "800.00"

    # Sunita triggers Delete All — must only wipe Sunita's records, preserving Ramesh and legacy
    del_all_bob = bob.delete("/api/transactions/all?confirm=true")
    assert del_all_bob.status_code == 200
    assert del_all_bob.json()["deleted_count"] == 2
    assert bob.get("/api/transactions").json() == []
    assert len(alice.get("/api/transactions").json()) == 2
    assert db_session.query(Transaction).filter(Transaction.id == legacy_tx.id).one().user_id is None


def test_csrf_protection_enforced_on_authenticated_mutations(shopkeeper_factory):
    alice = shopkeeper_factory(email="csrf@patel.in")

    # Mutating without X-CSRF-Token header fails with 403 even with valid HttpOnly session cookie
    res_tx = alice.raw.post(
        "/api/transactions",
        json={
            "transaction_type": "sale",
            "description": "No CSRF Sale",
            "amount": "100.00",
            "category": "Dairy",
            "payment_method": "Cash",
            "transaction_date": "2026-11-14",
        },
    )
    assert res_tx.status_code == 403

    res_extract = alice.raw.post("/api/voice/extract", json={"transcript": "Sold milk 200"})
    assert res_extract.status_code == 403

    # Valid CSRF token succeeds
    ok_extract = alice.post("/api/voice/extract", json={"transcript": "Sold milk 200"})
    assert ok_extract.status_code == 200
    assert ok_extract.json()["amount"] == "200.00"
