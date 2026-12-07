"""Tests for the optional Twilio Agent Connect integration foundation.

Covers:
- Application startup without Twilio configuration.
- Twilio configuration detection (missing, placeholder, invalid, valid).
- Application startup with mocked Agent Connect integration.
- Existing application routes and database initialization remaining intact.
- No duplicate route registration (no live Twilio credentials, no network calls).
- Groq on_message_ready callback behavior.
"""

import asyncio
from unittest.mock import patch

import pytest
from pydantic import ValidationError
from fastapi.testclient import TestClient

from backend.config import Settings, get_settings
from backend.database import get_db
from backend.main import create_app

TAC_ROUTE_PATHS = [
    "/webhook",
    "/twiml",
    "/ws",
    "/conversation-relay-callback",
    "/twilio/call-events/status",
    "/twilio/call-events/amd",
    "/twilio/call-events/recording",
]


def _collect_route_paths(routes, prefix=""):
    """Recursively collect every endpoint path, descending into mounted routers."""
    paths = []
    for route in routes:
        path = getattr(route, "path", None)
        if path is None:
            sub_routes = getattr(route, "routes", None)
            if sub_routes:
                paths.extend(_collect_route_paths(sub_routes, prefix))
            continue
        full = prefix + path
        paths.append(full)
        sub_routes = getattr(route, "routes", None)
        if sub_routes:
            paths.extend(_collect_route_paths(sub_routes, full))
    return paths


def _clear_settings_cache() -> None:
    get_settings.cache_clear()


def _empty_twilio_settings() -> Settings:
    return Settings(
        twilio_account_sid="",
        twilio_auth_token="",
        twilio_api_key="",
        twilio_api_secret="",
        twilio_phone_number="",
        twilio_voice_public_domain="",
    )


def _full_twilio_settings() -> Settings:
    return Settings(
        twilio_account_sid="AC00000000000000000000000000000000",
        twilio_auth_token="test_auth_token",
        twilio_api_key="SK00000000000000000000000000000000",
        twilio_api_secret="test_api_secret",
        twilio_phone_number="+12345678901",
        twilio_voice_public_domain="example.ngrok.app",
    )


def test_app_starts_without_twilio_configuration(monkeypatch):
    _clear_settings_cache()
    monkeypatch.setattr("backend.main.get_settings", lambda: _empty_twilio_settings())

    app = create_app()
    with TestClient(app) as client:
        res = client.get("/api/health")
        assert res.status_code == 200
        assert res.json()["status"] == "ok"

    route_paths = set(_collect_route_paths(app.routes))
    for path in TAC_ROUTE_PATHS:
        assert path not in route_paths


def test_twilio_configuration_detection():
    _clear_settings_cache()
    assert not _empty_twilio_settings().is_twilio_configured
    assert _full_twilio_settings().is_twilio_configured

    required_fields = [
        "twilio_account_sid",
        "twilio_auth_token",
        "twilio_api_key",
        "twilio_api_secret",
        "twilio_phone_number",
        "twilio_voice_public_domain",
    ]
    base = _full_twilio_settings().model_dump()
    for field in required_fields:
        incomplete = Settings(**{**base, field: ""})
        assert not incomplete.is_twilio_configured, f"{field} must be required"


def test_twilio_configuration_detection_rejects_placeholders():
    _clear_settings_cache()
    base = _full_twilio_settings().model_dump()

    # Placeholder Account SID from .env.example is rejected by format validation.
    with pytest.raises(ValidationError):
        Settings(**{**base, "twilio_account_sid": "ACXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX"})

    # Placeholder API key from .env.example is rejected by format validation.
    with pytest.raises(ValidationError):
        Settings(**{**base, "twilio_api_key": "SKXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX"})

    # Placeholder phone number (+1555 fictional exchange) is rejected by is_twilio_configured.
    cfg = Settings(**{**base, "twilio_phone_number": "+15550000000"})
    assert not cfg.is_twilio_configured

    # Placeholder public domain ("your-" prefix) is rejected by is_twilio_configured.
    cfg = Settings(**{**base, "twilio_voice_public_domain": "your-app-domain.ngrok.app"})
    assert not cfg.is_twilio_configured


def test_invalid_account_sid_rejected():
    base = _full_twilio_settings().model_dump()
    for bad in [
        "AC0000000000000000000000000000000",  # 31 hex chars
        "AC000000000000000000000000000000000",  # 33 hex chars
        "AC0000000000000000000000000000000G",  # non-hex
        "ACXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",  # placeholder X's
        "not-a-sid",
        "",
    ]:
        if bad == "":
            # Empty is allowed (not configured, not malformed)
            cfg = Settings(**{**base, "twilio_account_sid": ""})
            assert not cfg.is_twilio_configured
            continue
        with pytest.raises(ValidationError):
            Settings(**{**base, "twilio_account_sid": bad})


def test_invalid_api_key_rejected():
    base = _full_twilio_settings().model_dump()
    for bad in [
        "SK0000000000000000000000000000000",  # 31 hex chars
        "SK000000000000000000000000000000000",  # 33 hex chars
        "SK0000000000000000000000000000000G",  # non-hex
        "SKXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",  # placeholder X's
        "not-a-key",
    ]:
        with pytest.raises(ValidationError):
            Settings(**{**base, "twilio_api_key": bad})


def test_invalid_phone_number_rejected():
    base = _full_twilio_settings().model_dump()
    # These are malformed E.164 -> ValidationError at construction.
    for bad in [
        "15550000001",  # missing leading +
        "+05550000000",  # country code must start 1-9
        "not-a-phone",
    ]:
        with pytest.raises(ValidationError):
            Settings(**{**base, "twilio_phone_number": bad})

    # Documented .env.example placeholder and reserved NANP fictional block are
    # unconfigured (not a format error).
    cfg = Settings(**{**base, "twilio_phone_number": "+15550000000"})
    assert not cfg.is_twilio_configured
    cfg = Settings(**{**base, "twilio_phone_number": "+12125550100"})
    assert not cfg.is_twilio_configured
    cfg = Settings(**{**base, "twilio_phone_number": "+12125550199"})
    assert not cfg.is_twilio_configured

    # Legitimate NANP number with 555 exchange but outside the reserved
    # subscriber block (0100-0199) is accepted.
    cfg = Settings(**{**base, "twilio_phone_number": "+12125551234"})
    assert cfg.twilio_phone_number == "+12125551234"

    # Valid E.164 formats are accepted.
    for good in ["+12345678901", "+1555000000", "+15550000001"]:
        cfg = Settings(**{**base, "twilio_phone_number": good})
        assert cfg.twilio_phone_number == good


def test_public_domain_scheme_handling():
    base = _full_twilio_settings().model_dump()

    # Explicitly insecure schemes are rejected, never silently converted.
    for insecure in ["http://example.com", "ws://example.com", "wss://example.com"]:
        with pytest.raises(ValidationError):
            Settings(**{**base, "twilio_voice_public_domain": insecure})

    # Explicitly secure https:// is accepted and stored as bare hostname.
    cfg = Settings(**{**base, "twilio_voice_public_domain": "https://example.com"})
    assert cfg.twilio_voice_public_domain == "example.com"

    # Bare hostname is accepted as-is.
    cfg = Settings(**{**base, "twilio_voice_public_domain": "example.ngrok.app"})
    assert cfg.twilio_voice_public_domain == "example.ngrok.app"

    # Paths, query strings, fragments, embedded credentials, and ports rejected.
    for bad in [
        "example.com/path",
        "example.com?query=1",
        "example.com#fragment",
        "user:pass@example.com",
        "example.com:8080",
    ]:
        with pytest.raises(ValidationError):
            Settings(**{**base, "twilio_voice_public_domain": bad})



def test_app_startup_with_mocked_agent_connect(monkeypatch):
    _clear_settings_cache()
    monkeypatch.setattr("backend.main.get_settings", lambda: _full_twilio_settings())

    with (
        patch("tac.TAC") as mock_tac,
        patch("tac.channels.voice.VoiceChannel") as mock_voice_channel,
        patch("tac.server.TACFastAPIServer") as mock_server,
    ):
        app = create_app()

    mock_tac.assert_called_once()
    tac_config = mock_tac.call_args.kwargs["config"]
    assert tac_config.conversation_configuration_id is None
    assert tac_config.account_sid == "AC00000000000000000000000000000000"

    mock_voice_channel.assert_called_once_with(mock_tac.return_value)

    mock_server.assert_called_once()
    assert mock_server.call_args.kwargs["tac"] is mock_tac.return_value
    assert mock_server.call_args.kwargs["voice_channel"] is mock_voice_channel.return_value
    assert mock_server.call_args.kwargs["app"] is app


def test_callbacks_registered_when_twilio_configured(monkeypatch):
    """All five lifecycle callbacks are registered onto TAC/VoiceChannel."""
    _clear_settings_cache()
    monkeypatch.setattr("backend.main.get_settings", lambda: _full_twilio_settings())

    with (
        patch("tac.TAC") as mock_tac,
        patch("tac.channels.voice.VoiceChannel") as mock_voice_channel,
        patch("tac.server.TACFastAPIServer"),
    ):
        create_app()

    # TAC-level callbacks registered on the TAC instance
    mock_tac.return_value.on_message_ready.assert_called_once()
    mock_tac.return_value.on_interrupt.assert_called_once()
    mock_tac.return_value.on_conversation_ended.assert_called_once()
    mock_tac.return_value.on_error.assert_called_once()

    # Voice-channel callback registered on the VoiceChannel instance
    mock_voice_channel.return_value.on_call_ended.assert_called_once()


def test_message_callback_returns_groq_response(monkeypatch):
    """The on_message_ready callback returns the Groq assistant response."""
    _clear_settings_cache()
    monkeypatch.setattr("backend.main.get_settings", lambda: _full_twilio_settings())

    captured: dict = {}

    def capture_callback(callback):
        captured["on_message_ready"] = callback

    with (
        patch("tac.TAC") as mock_tac,
        patch("tac.channels.voice.VoiceChannel") as mock_voice_channel,
        patch("tac.server.TACFastAPIServer"),
        patch(
            "backend.main.GroqService",
        ) as mock_groq_service,
    ):
        mock_tac.return_value.on_message_ready.side_effect = capture_callback
        # Configure the mocked GroqService instance.
        mock_groq_instance = mock_groq_service.return_value
        mock_groq_instance.is_configured = True
        mock_groq_instance.chat.return_value = type(
            "GroqResponse", (), {"content": "Hello! How can I help your shop today?"}
        )()
        create_app()

    assert "on_message_ready" in captured
    callback = captured["on_message_ready"]
    response = asyncio.run(callback("I want to record a sale", None, None))
    assert response == "Hello! How can I help your shop today?"


def test_message_callback_passes_utterance_to_groq(monkeypatch):
    """The callback sends the caller's utterance to Groq as a user message."""
    _clear_settings_cache()
    monkeypatch.setattr("backend.main.get_settings", lambda: _full_twilio_settings())

    captured_callback: dict = {}
    captured_chat: dict = {}

    def capture_callback(callback):
        captured_callback["on_message_ready"] = callback

    with (
        patch("tac.TAC") as mock_tac,
        patch("tac.channels.voice.VoiceChannel") as mock_voice_channel,
        patch("tac.server.TACFastAPIServer"),
        patch(
            "backend.main.GroqService",
        ) as mock_groq_service,
    ):
        mock_tac.return_value.on_message_ready.side_effect = capture_callback
        mock_groq_instance = mock_groq_service.return_value
        mock_groq_instance.is_configured = True

        def capture_chat(messages=None, **kwargs):
            captured_chat["messages"] = messages
            captured_chat["kwargs"] = kwargs
            return type(
                "GroqResponse", (), {"content": "OK"}
            )()

        mock_groq_instance.chat.side_effect = capture_chat
        create_app()

    callback = captured_callback["on_message_ready"]
    asyncio.run(callback("Record a sale of 500 rupees", None, None))

    assert "messages" in captured_chat
    messages = captured_chat["messages"]
    assert isinstance(messages, list)
    assert len(messages) >= 2
    # First message is system instruction.
    assert messages[0]["role"] == "system"
    assert "VoiceKirana" in messages[0]["content"]
    # Last message is the caller's utterance.
    assert messages[-1]["role"] == "user"
    assert messages[-1]["content"] == "Record a sale of 500 rupees"


def test_message_callback_async_integration(monkeypatch):
    """The callback is a coroutine function (async integration)."""
    _clear_settings_cache()
    monkeypatch.setattr("backend.main.get_settings", lambda: _full_twilio_settings())

    captured: dict = {}

    def capture_callback(callback):
        captured["on_message_ready"] = callback

    with (
        patch("tac.TAC") as mock_tac,
        patch("tac.channels.voice.VoiceChannel") as mock_voice_channel,
        patch("tac.server.TACFastAPIServer"),
        patch(
            "backend.main.GroqService",
        ) as mock_groq_service,
    ):
        mock_tac.return_value.on_message_ready.side_effect = capture_callback
        mock_groq_instance = mock_groq_service.return_value
        mock_groq_instance.is_configured = True
        mock_groq_instance.chat.return_value = type(
            "GroqResponse", (), {"content": "Hello!"}
        )()
        create_app()

    callback = captured["on_message_ready"]
    assert asyncio.iscoroutinefunction(callback)
    response = asyncio.run(callback("hi", None, None))
    assert response == "Hello!"


def test_message_callback_unconfigured_groq_returns_fallback(monkeypatch):
    """When Groq is not configured, the callback returns the fallback response."""
    _clear_settings_cache()
    monkeypatch.setattr("backend.main.get_settings", lambda: _full_twilio_settings())

    captured: dict = {}

    def capture_callback(callback):
        captured["on_message_ready"] = callback

    with (
        patch("tac.TAC") as mock_tac,
        patch("tac.channels.voice.VoiceChannel") as mock_voice_channel,
        patch("tac.server.TACFastAPIServer"),
        patch(
            "backend.main.GroqService",
        ) as mock_groq_service,
    ):
        mock_tac.return_value.on_message_ready.side_effect = capture_callback
        mock_groq_instance = mock_groq_service.return_value
        mock_groq_instance.is_configured = False
        create_app()

    callback = captured["on_message_ready"]
    response = asyncio.run(callback("hello", None, None))
    assert response == (
        "I'm sorry, I'm having trouble understanding you right now. "
        "Please try again in a moment."
    )


def test_message_callback_groq_service_error_returns_fallback(monkeypatch):
    """When GroqService raises, the callback returns the fallback without crashing."""
    _clear_settings_cache()
    monkeypatch.setattr("backend.main.get_settings", lambda: _full_twilio_settings())

    from backend.services.groq_service import GroqServiceError

    captured: dict = {}

    def capture_callback(callback):
        captured["on_message_ready"] = callback

    with (
        patch("tac.TAC") as mock_tac,
        patch("tac.channels.voice.VoiceChannel") as mock_voice_channel,
        patch("tac.server.TACFastAPIServer"),
        patch(
            "backend.main.GroqService",
        ) as mock_groq_service,
    ):
        mock_tac.return_value.on_message_ready.side_effect = capture_callback
        mock_groq_instance = mock_groq_service.return_value
        mock_groq_instance.is_configured = True
        mock_groq_instance.chat.side_effect = GroqServiceError("API failure")
        create_app()

    callback = captured["on_message_ready"]
    response = asyncio.run(callback("hello", None, None))
    assert response == (
        "I'm sorry, I'm having trouble understanding you right now. "
        "Please try again in a moment."
    )


def test_message_callback_empty_groq_content_returns_fallback(monkeypatch):
    """When Groq returns empty content, the callback returns the fallback response."""
    _clear_settings_cache()
    monkeypatch.setattr("backend.main.get_settings", lambda: _full_twilio_settings())

    captured: dict = {}

    def capture_callback(callback):
        captured["on_message_ready"] = callback

    with (
        patch("tac.TAC") as mock_tac,
        patch("tac.channels.voice.VoiceChannel") as mock_voice_channel,
        patch("tac.server.TACFastAPIServer"),
        patch(
            "backend.main.GroqService",
        ) as mock_groq_service,
    ):
        mock_tac.return_value.on_message_ready.side_effect = capture_callback
        mock_groq_instance = mock_groq_service.return_value
        mock_groq_instance.is_configured = True
        mock_groq_instance.chat.return_value = type(
            "GroqResponse", (), {"content": ""}
        )()
        create_app()

    callback = captured["on_message_ready"]
    response = asyncio.run(callback("hello", None, None))
    assert response == (
        "I'm sorry, I'm having trouble understanding you right now. "
        "Please try again in a moment."
    )


def test_interrupt_callback_is_safe(monkeypatch):
    """Interrupt callback accepts (context, interrupt_data) without raising."""
    _clear_settings_cache()
    monkeypatch.setattr("backend.main.get_settings", lambda: _full_twilio_settings())

    captured: dict = {}

    def capture_callback(callback):
        captured["on_interrupt"] = callback

    with (
        patch("tac.TAC") as mock_tac,
        patch("tac.channels.voice.VoiceChannel") as mock_voice_channel,
        patch("tac.server.TACFastAPIServer"),
    ):
        mock_tac.return_value.on_interrupt.side_effect = capture_callback
        create_app()

    callback = captured["on_interrupt"]
    # Should not raise with typical ConversationRelay interrupt payload
    callback(None, None)
    callback(object(), None)
    callback(None, object())


def test_conversation_ended_callback_is_safe(monkeypatch):
    """Conversation-ended callback accepts context without raising."""
    _clear_settings_cache()
    monkeypatch.setattr("backend.main.get_settings", lambda: _full_twilio_settings())

    captured: dict = {}

    def capture_callback(callback):
        captured["on_conversation_ended"] = callback

    with (
        patch("tac.TAC") as mock_tac,
        patch("tac.channels.voice.VoiceChannel") as mock_voice_channel,
        patch("tac.server.TACFastAPIServer"),
    ):
        mock_tac.return_value.on_conversation_ended.side_effect = capture_callback
        create_app()

    callback = captured["on_conversation_ended"]
    callback(None)
    callback(object())


def test_call_ended_callback_is_safe(monkeypatch):
    """Voice-channel on_call_ended callback accepts session without raising."""
    _clear_settings_cache()
    monkeypatch.setattr("backend.main.get_settings", lambda: _full_twilio_settings())

    captured: dict = {}

    def capture_callback(callback):
        captured["on_call_ended"] = callback

    with (
        patch("tac.TAC"),
        patch("tac.channels.voice.VoiceChannel") as mock_voice_channel,
        patch("tac.server.TACFastAPIServer"),
    ):
        mock_voice_channel.return_value.on_call_ended.side_effect = capture_callback
        create_app()

    callback = captured["on_call_ended"]
    callback(None)
    callback(object())


def test_error_callback_is_safe(monkeypatch):
    """Error callback accepts (error, context) without raising."""
    _clear_settings_cache()
    monkeypatch.setattr("backend.main.get_settings", lambda: _full_twilio_settings())

    captured: dict = {}

    def capture_callback(callback):
        captured["on_error"] = callback

    with (
        patch("tac.TAC") as mock_tac,
        patch("tac.channels.voice.VoiceChannel") as mock_voice_channel,
        patch("tac.server.TACFastAPIServer"),
    ):
        mock_tac.return_value.on_error.side_effect = capture_callback
        create_app()

    callback = captured["on_error"]
    callback(ValueError("boom"), {"conversation_id": "abc", "channel": "voice"})
    callback(RuntimeError("x"), {})


def test_callback_error_does_not_break_app(monkeypatch, test_db_engine):
    """Callbacks are stored (not invoked) during create_app, so a buggy callback
    cannot crash app startup or existing routes."""
    _clear_settings_cache()
    monkeypatch.setattr("backend.main.get_settings", lambda: _full_twilio_settings())

    from sqlalchemy.orm import sessionmaker

    TestingSessionLocal = sessionmaker(bind=test_db_engine, autocommit=False, autoflush=False)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    captured: dict = {}

    def capture(callback):
        captured[callback.__name__] = callback

    with (
        patch("tac.TAC") as mock_tac,
        patch("tac.channels.voice.VoiceChannel") as mock_voice_channel,
        patch("tac.server.TACFastAPIServer"),
    ):
        mock_tac.return_value.on_message_ready.side_effect = capture
        mock_tac.return_value.on_interrupt.side_effect = capture
        mock_tac.return_value.on_conversation_ended.side_effect = capture
        mock_tac.return_value.on_error.side_effect = capture
        mock_voice_channel.return_value.on_call_ended.side_effect = capture
        app = create_app()

    # All five callbacks were captured during registration.
    assert "_on_message_ready" in captured
    assert "_on_interrupt" in captured
    assert "_on_conversation_ended" in captured
    assert "_on_error" in captured
    assert "_on_call_ended" in captured

    # App is still up and routes still work.
    app.dependency_overrides[get_db] = override_get_db

    with TestClient(app) as client:
        res = client.get("/api/health")
        assert res.status_code == 200
        assert res.json()["status"] == "ok"
        assert res.json()["database"]["connected"] is True

        assert client.get("/api/auth/register").status_code == 405
        assert client.get("/api/voice/transcribe").status_code == 405


def test_existing_routes_and_database_init_remain_intact(monkeypatch, test_db_engine):
    _clear_settings_cache()
    monkeypatch.setattr("backend.main.get_settings", lambda: _full_twilio_settings())

    from sqlalchemy.orm import sessionmaker

    TestingSessionLocal = sessionmaker(bind=test_db_engine, autocommit=False, autoflush=False)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    with (
        patch("tac.TAC"),
        patch("tac.channels.voice.VoiceChannel"),
        patch("tac.server.TACFastAPIServer"),
    ):
        app = create_app()

    app.dependency_overrides[get_db] = override_get_db

    with TestClient(app) as client:
        res = client.get("/api/health")
        assert res.status_code == 200
        body = res.json()
        assert body["status"] == "ok"
        assert body["database"]["connected"] is True

        # Existing routes remain registered (Twilio integration is layered on top).
        assert client.get("/api/auth/register").status_code == 405
        assert client.get("/api/voice/transcribe").status_code == 405

    top_level_paths = {
        getattr(route, "path") for route in app.routes if getattr(route, "path", None)
    }
    for path in TAC_ROUTE_PATHS:
        assert path not in top_level_paths


def test_no_duplicate_twilio_route_registration(monkeypatch):
    """Registers each TAC route exactly once.

    Uses real SDK objects (no mocking of TACFastAPIServer) so routes are
    actually registered. The SDK objects use test fixture credentials
    (AC000..., SK000...) that are not live Twilio credentials and make no
    external network calls during construction.
    """
    _clear_settings_cache()
    monkeypatch.setattr("backend.main.get_settings", lambda: _full_twilio_settings())

    app = create_app()

    path_counts: dict[str, int] = {}
    for path in _collect_route_paths(app.routes):
        path_counts[path] = path_counts.get(path, 0) + 1

    for path in TAC_ROUTE_PATHS:
        assert path_counts.get(path, 0) == 1, (
            f"route {path} registered {path_counts.get(path, 0)} times, expected exactly once"
        )
