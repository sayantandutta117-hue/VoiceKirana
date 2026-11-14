"""Authentication, Argon2id, HttpOnly session, CSRF, and rate-limiting tests."""

from fastapi.testclient import TestClient
from sqlalchemy.orm import sessionmaker

from backend.config import get_settings
from backend.database import get_db
from backend.main import create_app
from backend.models import User


def test_register_hashes_with_argon2id_sets_httponly_cookie_and_persists_across_clients(
    test_db_engine, db_session
):
    TestingSessionLocal = sessionmaker(bind=test_db_engine, autocommit=False, autoflush=False)
    app1 = create_app()

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app1.dependency_overrides[get_db] = override_get_db

    with TestClient(app1) as c1:
        res = c1.post(
            "/api/auth/register",
            json={
                "shopkeeper_name": "Ramesh Patel",
                "shop_name": "Patel Kirana Store",
                "email": "Ramesh@Example.com",
                "password": "KiranaPass123",
            },
        )
        assert res.status_code == 201
        body = res.json()
        assert body["authenticated"] is True
        assert body["user"]["email"] == "ramesh@example.com"
        assert body["user"]["shop_name"] == "Patel Kirana Store"
        assert "password" not in body["user"]
        assert "password_hash" not in body["user"]
        assert body["csrf_token"]

        # Verify HttpOnly flag on session cookie
        set_cookies = res.headers.get_list("set-cookie")
        session_header = next(h for h in set_cookies if h.startswith("vk_session="))
        assert "HttpOnly" in session_header
        assert "SameSite=lax" in session_header or "SameSite=Lax" in session_header

        session_cookie = c1.cookies.get("vk_session")
        csrf_cookie = c1.cookies.get("vk_csrf")
        assert session_cookie
        assert csrf_cookie == body["csrf_token"]

    # Verify DB stores Argon2id hash (never plaintext)
    db_user = db_session.query(User).filter(User.email == "ramesh@example.com").one()
    assert db_user.password_hash.startswith("$argon2id$")
    assert "KiranaPass123" not in db_user.password_hash

    # Simulate backend restart / fresh FastAPI app instance reading the same DB session
    app2 = create_app()
    app2.dependency_overrides[get_db] = override_get_db
    with TestClient(app2) as c2:
        c2.cookies.set("vk_session", session_cookie)
        c2.cookies.set("vk_csrf", csrf_cookie)
        me_res = c2.get("/api/auth/me")
        assert me_res.status_code == 200
        assert me_res.json()["user"]["email"] == "ramesh@example.com"


def test_duplicate_email_and_invalid_login_and_logout_revocation(client):
    reg = client.post(
        "/api/auth/register",
        json={
            "shopkeeper_name": "Sunita Devi",
            "shop_name": "Devi Store",
            "email": "sunita@example.com",
            "password": "StrongPass99",
        },
    )
    assert reg.status_code == 201
    csrf_token = reg.json()["csrf_token"]

    # Duplicate email rejected
    dup = client.post(
        "/api/auth/register",
        json={
            "shopkeeper_name": "Clone",
            "shop_name": "Clone Store",
            "email": "SUNITA@example.com",
            "password": "StrongPass99",
        },
    )
    assert dup.status_code == 409

    # Logout without CSRF must fail with 403
    no_csrf_logout = client.post("/api/auth/logout")
    assert no_csrf_logout.status_code == 403

    # Cross-origin logout rejected
    bad_origin_logout = client.post(
        "/api/auth/logout",
        headers={"X-CSRF-Token": csrf_token, "Origin": "https://evil.example.net"},
    )
    assert bad_origin_logout.status_code == 403

    # Valid logout revokes server-side session
    ok_logout = client.post("/api/auth/logout", headers={"X-CSRF-Token": csrf_token})
    assert ok_logout.status_code == 200
    assert client.get("/api/auth/me").status_code == 401

    # Invalid password & non-existent email return identical 401 message
    bad_pw = client.post(
        "/api/auth/login",
        json={"email": "sunita@example.com", "password": "WrongPassword1"},
    )
    bad_email = client.post(
        "/api/auth/login",
        json={"email": "nobody@example.com", "password": "WrongPassword1"},
    )
    assert bad_pw.status_code == 401
    assert bad_email.status_code == 401
    assert bad_pw.json()["detail"] == bad_email.json()["detail"]

    # Valid login restores session
    good_login = client.post(
        "/api/auth/login",
        json={"email": "sunita@example.com", "password": "StrongPass99"},
    )
    assert good_login.status_code == 200
    assert client.get("/api/auth/me").status_code == 200


def test_auth_rate_limiting_returns_429(client):
    settings = get_settings()
    client.post(
        "/api/auth/register",
        json={
            "shopkeeper_name": "Amit Shah",
            "shop_name": "Shah Mart",
            "email": "amit@example.com",
            "password": "Password123",
        },
    )

    for _ in range(settings.auth_rate_limit_login_max):
        res = client.post(
            "/api/auth/login",
            json={"email": "amit@example.com", "password": "WrongPassword1"},
        )
        assert res.status_code == 401

    blocked = client.post(
        "/api/auth/login",
        json={"email": "amit@example.com", "password": "Password123"},
    )
    assert blocked.status_code == 429
    assert "Retry-After" in blocked.headers
