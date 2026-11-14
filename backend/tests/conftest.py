"""Pytest fixtures providing an isolated temporary SQLite database and authenticated shopkeeper clients."""

import os
import tempfile
import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import sessionmaker

from backend.database import Base, create_db_engine, get_db
from backend.main import create_app
from backend.services.auth_service import auth_rate_limiter


@pytest.fixture(autouse=True)
def reset_auth_limits():
    auth_rate_limiter.reset()
    yield
    auth_rate_limiter.reset()


@pytest.fixture()
def test_db_engine():
    fd, path = tempfile.mkstemp(prefix="vk_test_", suffix=".db")
    os.close(fd)
    url = f"sqlite:///{path}"
    eng = create_db_engine(url)
    from backend import models  # noqa: F401
    Base.metadata.create_all(bind=eng)
    try:
        yield eng
    finally:
        eng.dispose()
        if os.path.exists(path):
            os.remove(path)


@pytest.fixture()
def db_session(test_db_engine):
    TestingSessionLocal = sessionmaker(bind=test_db_engine, autocommit=False, autoflush=False)
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()


class AuthenticatedClient:
    """Wrapper around TestClient that automatically injects the user's CSRF token on mutations."""

    def __init__(self, raw_client: TestClient, user_data: dict, csrf_token: str):
        self.raw = raw_client
        self.user = user_data
        self.csrf_token = csrf_token

    def get(self, url: str, **kwargs):
        return self.raw.get(url, **kwargs)

    def post(self, url: str, **kwargs):
        headers = dict(kwargs.pop("headers", {}) or {})
        headers.setdefault("X-CSRF-Token", self.csrf_token)
        return self.raw.post(url, headers=headers, **kwargs)

    def put(self, url: str, **kwargs):
        headers = dict(kwargs.pop("headers", {}) or {})
        headers.setdefault("X-CSRF-Token", self.csrf_token)
        return self.raw.put(url, headers=headers, **kwargs)

    def delete(self, url: str, **kwargs):
        headers = dict(kwargs.pop("headers", {}) or {})
        headers.setdefault("X-CSRF-Token", self.csrf_token)
        return self.raw.delete(url, headers=headers, **kwargs)


@pytest.fixture()
def client(test_db_engine):
    """Unauthenticated TestClient sharing the test database."""
    TestingSessionLocal = sessionmaker(bind=test_db_engine, autocommit=False, autoflush=False)
    app = create_app()

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture()
def shopkeeper_factory(test_db_engine):
    """Create isolated TestClient instances registered as separate shopkeeper accounts."""
    TestingSessionLocal = sessionmaker(bind=test_db_engine, autocommit=False, autoflush=False)
    app = create_app()

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    created_clients = []

    def _create(
        email: str = "owner@example.com",
        shopkeeper_name: str = "Shopkeeper One",
        shop_name: str = "Kirana Mart",
        password: str = "KiranaPass123",
    ) -> AuthenticatedClient:
        raw = TestClient(app)
        raw.__enter__()
        created_clients.append(raw)
        res = raw.post(
            "/api/auth/register",
            json={
                "shopkeeper_name": shopkeeper_name,
                "shop_name": shop_name,
                "email": email,
                "password": password,
            },
        )
        assert res.status_code == 201, res.text
        payload = res.json()
        return AuthenticatedClient(raw, payload["user"], payload["csrf_token"])

    try:
        yield _create
    finally:
        for raw in created_clients:
            raw.__exit__(None, None, None)


@pytest.fixture()
def auth_client(shopkeeper_factory):
    return shopkeeper_factory()
