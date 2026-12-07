"""Tests for the Groq LLM service foundation.

All tests mock the Groq SDK so no live API calls, real API keys, or paid
accounts are required.

Covers:
- Successful text response.
- Tool-call response parsing.
- Invalid tool-call arguments (malformed JSON).
- Empty or malformed responses.
- API authentication errors.
- Rate limits.
- Network/timeouts.
- Service not configured (no API key).
"""

from unittest.mock import patch

import httpx
import pytest

from typing import Optional

from backend.config import Settings, get_settings
from backend.services.groq_service import (
    GroqAuthError,
    GroqConfigurationError,
    GroqNetworkError,
    GroqRateLimitError,
    GroqResponseError,
    GroqService,
    GroqTimeoutError,
    GroqToolCall,
)


def _clear_settings_cache() -> None:
    get_settings.cache_clear()


def _make_mock_response() -> object:
    """Build a minimal mock httpx.Response with a .request attribute."""
    req = type("Request", (), {"method": "POST", "url": "https://api.groq.com"})()
    return type("Response", (), {"request": req, "status_code": 200})()


def _make_auth_error() -> object:
    from groq._exceptions import AuthenticationError

    return AuthenticationError("Invalid API key", response=_make_mock_response(), body=None)


def _make_rate_limit_error() -> object:
    from groq._exceptions import RateLimitError

    return RateLimitError(
        "Rate limit reached", response=_make_mock_response(), body=None
    )


def _make_network_error() -> object:
    from groq._exceptions import APIConnectionError

    return APIConnectionError(message="Connection failed", request=_make_mock_response())


def _make_timeout_error() -> object:
    from groq._exceptions import APITimeoutError

    return APITimeoutError(request=_make_mock_response())


def _make_bad_request_error() -> object:
    from groq._exceptions import BadRequestError

    return BadRequestError(
        "Bad request", response=_make_mock_response(), body=None
    )


def _configured_settings() -> Settings:
    return Settings(
        groq_api_key="gsk_test_api_key_1234567890abcdef",
        groq_model="openai/gpt-oss-20b",
        groq_timeout_seconds=30.0,
    )


def _unconfigured_settings() -> Settings:
    return Settings(
        groq_api_key="",
        groq_model="openai/gpt-oss-20b",
        groq_timeout_seconds=30.0,
    )


# ---------------------------------------------------------------------------
# Mock response builders
# ---------------------------------------------------------------------------


def _make_tool_call(call_id: str, name: str, arguments: str) -> object:
    """Build a mock ChatCompletionMessageToolCall-like object."""
    fn = type("Function", (), {"name": name, "arguments": arguments})()
    return type("ToolCall", (), {"id": call_id, "function": fn, "type": "function"})()


def _make_message(content: Optional[str] = None, tool_calls: Optional[list] = None) -> object:
    """Build a mock ChatCompletionMessage-like object."""
    return type(
        "Message",
        (),
        {"content": content, "tool_calls": tool_calls or []},
    )()


def _make_choice(message: object, finish_reason: str = "stop") -> object:
    """Build a mock Choice-like object."""
    return type("Choice", (), {"message": message, "finish_reason": finish_reason})()


def _make_completion(choices: list, model: str = "openai/gpt-oss-20b") -> object:
    """Build a mock ChatCompletion-like object."""
    return type(
        "Completion",
        (),
        {"choices": choices, "model": model, "object": "chat.completion"},
    )()


# ---------------------------------------------------------------------------
# Configuration / construction
# ---------------------------------------------------------------------------


def test_service_not_configured_without_api_key():
    _clear_settings_cache()
    service = GroqService(settings=_unconfigured_settings())
    assert not service.is_configured
    with pytest.raises(GroqConfigurationError):
        service.chat(messages=[{"role": "user", "content": "hello"}])


def test_service_configured_with_api_key():
    _clear_settings_cache()
    service = GroqService(settings=_configured_settings())
    assert service.is_configured
    assert service.model == "openai/gpt-oss-20b"


def test_service_uses_default_model():
    _clear_settings_cache()
    settings = Settings(groq_api_key="gsk_test_key_abcdef123456")
    service = GroqService(settings=settings)
    assert service.model == "openai/gpt-oss-20b"


# ---------------------------------------------------------------------------
# Configuration validation
# ---------------------------------------------------------------------------


def test_groq_api_key_empty_is_optional():
    """Empty API key is allowed (Groq is optional)."""
    _clear_settings_cache()
    settings = Settings(groq_api_key="")
    assert settings.groq_api_key == ""
    assert not settings.is_groq_configured


def test_groq_api_key_placeholder_rejected():
    """Placeholder Groq API key values are rejected."""
    _clear_settings_cache()
    for bad in [
        "gsk_your_key_here",
        "gsk_my_key_here",
        "gsk_change_me",
        "gsk_replace_me",
        "gsk_placeholder",
        "gsk_xxxxxxxxxxxxxxxx",
        "gsk_",
    ]:
        with pytest.raises(ValueError):
            Settings(groq_api_key=bad)


def test_groq_api_key_malformed_rejected():
    """Keys without the gsk_ prefix are rejected."""
    _clear_settings_cache()
    for bad in [
        "sk_test1234567890",
        "not-a-key",
        "",
    ]:
        if bad == "":
            continue  # empty is allowed (optional)
        with pytest.raises(ValueError):
            Settings(groq_api_key=bad)


def test_groq_api_key_valid_accepted():
    """A valid-looking key with gsk_ prefix and non-empty suffix is accepted."""
    _clear_settings_cache()
    settings = Settings(groq_api_key="gsk_abc123def456ghi789jkl012mno345pqr678stu901vwx234yz")
    assert settings.groq_api_key == "gsk_abc123def456ghi789jkl012mno345pqr678stu901vwx234yz"


def test_groq_api_key_whitespace_stripped():
    """Surrounding whitespace is stripped from the API key."""
    _clear_settings_cache()
    settings = Settings(groq_api_key="  gsk_test_key_abcdef123456  ")
    assert settings.groq_api_key == "gsk_test_key_abcdef123456"


def test_groq_model_empty_rejected():
    """Empty or whitespace-only model name is rejected."""
    _clear_settings_cache()
    for bad in ["", "   "]:
        with pytest.raises(ValueError):
            Settings(groq_model=bad)


def test_groq_timeout_zero_rejected():
    """Zero timeout is rejected."""
    _clear_settings_cache()
    with pytest.raises(ValueError):
        Settings(groq_timeout_seconds=0)


def test_groq_timeout_negative_rejected():
    """Negative timeout is rejected."""
    _clear_settings_cache()
    with pytest.raises(ValueError):
        Settings(groq_timeout_seconds=-5.0)


def test_groq_timeout_valid():
    """Positive timeout is accepted."""
    _clear_settings_cache()
    settings = Settings(groq_timeout_seconds=60.0)
    assert settings.groq_timeout_seconds == 60.0


def test_groq_model_none_uses_default():
    """Explicit groq_model=None uses the default model."""
    _clear_settings_cache()
    settings = Settings(groq_api_key="gsk_test_key_abcdef123456", groq_model=None)
    assert settings.groq_model == "openai/gpt-oss-20b"


def test_groq_timeout_nan_rejected():
    """NaN timeout is rejected."""
    _clear_settings_cache()
    with pytest.raises(ValueError):
        Settings(groq_timeout_seconds=float("nan"))


def test_groq_timeout_positive_inf_rejected():
    """Positive infinity timeout is rejected."""
    _clear_settings_cache()
    with pytest.raises(ValueError):
        Settings(groq_timeout_seconds=float("inf"))


def test_groq_timeout_negative_inf_rejected():
    """Negative infinity timeout is rejected."""
    _clear_settings_cache()
    with pytest.raises(ValueError):
        Settings(groq_timeout_seconds=float("-inf"))


# ---------------------------------------------------------------------------
# Successful text response
# ---------------------------------------------------------------------------


def test_successful_text_response():
    _clear_settings_cache()
    service = GroqService(settings=_configured_settings())

    message = _make_message(content="Hello! I am VoiceKirana.")
    choice = _make_choice(message, finish_reason="stop")
    completion = _make_completion([choice])

    with patch.object(service._client.chat.completions, "create", return_value=completion):
        response = service.chat(messages=[{"role": "user", "content": "Hi"}])

    assert response.content == "Hello! I am VoiceKirana."
    assert response.tool_calls == []
    assert response.finish_reason == "stop"
    assert response.model == "openai/gpt-oss-20b"


# ---------------------------------------------------------------------------
# Tool-call response parsing
# ---------------------------------------------------------------------------


def test_tool_call_response_parsing():
    _clear_settings_cache()
    service = GroqService(settings=_configured_settings())

    tool_call = _make_tool_call("call_123", "record_transaction", '{"type": "sale", "amount": 100.00}')
    message = _make_message(content=None, tool_calls=[tool_call])
    choice = _make_choice(message, finish_reason="tool_calls")
    completion = _make_completion([choice])

    with patch.object(service._client.chat.completions, "create", return_value=completion):
        response = service.chat(
            messages=[{"role": "user", "content": "Record a sale of $100"}],
            tools=[{"type": "function", "function": {"name": "record_transaction", "parameters": {}}}],
        )

    assert response.content is None
    assert response.finish_reason == "tool_calls"
    assert len(response.tool_calls) == 1
    tc = response.tool_calls[0]
    assert isinstance(tc, GroqToolCall)
    assert tc.id == "call_123"
    assert tc.name == "record_transaction"
    assert tc.arguments == {"type": "sale", "amount": 100.00}


# ---------------------------------------------------------------------------
# Invalid tool-call arguments
# ---------------------------------------------------------------------------


def test_invalid_tool_call_arguments_become_empty_dict():
    _clear_settings_cache()
    service = GroqService(settings=_configured_settings())

    # Malformed JSON in arguments -- should not crash, becomes empty dict.
    tool_call = _make_tool_call("call_bad", "record_transaction", "{not valid json!!!")
    message = _make_message(content=None, tool_calls=[tool_call])
    choice = _make_choice(message, finish_reason="tool_calls")
    completion = _make_completion([choice])

    with patch.object(service._client.chat.completions, "create", return_value=completion):
        response = service.chat(messages=[{"role": "user", "content": "x"}])

    assert len(response.tool_calls) == 1
    assert response.tool_calls[0].id == "call_bad"
    assert response.tool_calls[0].name == "record_transaction"
    assert response.tool_calls[0].arguments == {}


def test_tool_call_arguments_non_dict_become_empty_dict():
    _clear_settings_cache()
    service = GroqService(settings=_configured_settings())

    # Arguments parse to a list, not a dict -- should become {}.
    tool_call = _make_tool_call("call_list", "record_transaction", '[1, 2, 3]')
    message = _make_message(content=None, tool_calls=[tool_call])
    choice = _make_choice(message, finish_reason="tool_calls")
    completion = _make_completion([choice])

    with patch.object(service._client.chat.completions, "create", return_value=completion):
        response = service.chat(messages=[{"role": "user", "content": "x"}])

    assert response.tool_calls[0].arguments == {}


def test_tool_call_arguments_scalar_become_empty_dict():
    """Arguments that parse to a scalar (string/number) become {}."""
    _clear_settings_cache()
    service = GroqService(settings=_configured_settings())

    tool_call = _make_tool_call("call_scalar", "record_transaction", '"just a string"')
    message = _make_message(content=None, tool_calls=[tool_call])
    choice = _make_choice(message, finish_reason="tool_calls")
    completion = _make_completion([choice])

    with patch.object(service._client.chat.completions, "create", return_value=completion):
        response = service.chat(messages=[{"role": "user", "content": "x"}])

    assert response.tool_calls[0].arguments == {}


def test_tool_call_empty_id_skipped():
    """Tool calls with an empty ID are skipped."""
    _clear_settings_cache()
    service = GroqService(settings=_configured_settings())

    tool_call = _make_tool_call("", "record_transaction", '{"type": "sale"}')
    message = _make_message(content=None, tool_calls=[tool_call])
    choice = _make_choice(message, finish_reason="tool_calls")
    completion = _make_completion([choice])

    with patch.object(service._client.chat.completions, "create", return_value=completion):
        response = service.chat(messages=[{"role": "user", "content": "x"}])

    assert response.tool_calls == []


def test_tool_call_empty_name_skipped():
    """Tool calls with an empty function name are skipped."""
    _clear_settings_cache()
    service = GroqService(settings=_configured_settings())

    tool_call = _make_tool_call("call_123", "", '{"type": "sale"}')
    message = _make_message(content=None, tool_calls=[tool_call])
    choice = _make_choice(message, finish_reason="tool_calls")
    completion = _make_completion([choice])

    with patch.object(service._client.chat.completions, "create", return_value=completion):
        response = service.chat(messages=[{"role": "user", "content": "x"}])

    assert response.tool_calls == []


def test_tool_call_oversized_arguments_become_empty_dict():
    """Oversized raw argument strings become {}."""
    _clear_settings_cache()
    service = GroqService(settings=_configured_settings())

    # Arguments larger than _MAX_TOOL_ARGUMENTS_SIZE (32 KB).
    oversized = "{" + " " * (32 * 1024 + 100) + "}"
    tool_call = _make_tool_call("call_big", "record_transaction", oversized)
    message = _make_message(content=None, tool_calls=[tool_call])
    choice = _make_choice(message, finish_reason="tool_calls")
    completion = _make_completion([choice])

    with patch.object(service._client.chat.completions, "create", return_value=completion):
        response = service.chat(messages=[{"role": "user", "content": "x"}])

    assert response.tool_calls[0].arguments == {}


def test_tool_call_malformed_id_and_name_both_skipped():
    """Multiple malformed calls are skipped individually; valid ones survive."""
    _clear_settings_cache()
    service = GroqService(settings=_configured_settings())

    bad_id = _make_tool_call("", "valid_name", '{"a": 1}')
    bad_name = _make_tool_call("call_2", "", '{"a": 1}')
    good = _make_tool_call("call_3", "record_transaction", '{"type": "sale"}')
    message = _make_message(content=None, tool_calls=[bad_id, bad_name, good])
    choice = _make_choice(message, finish_reason="tool_calls")
    completion = _make_completion([choice])

    with patch.object(service._client.chat.completions, "create", return_value=completion):
        response = service.chat(messages=[{"role": "user", "content": "x"}])

    assert len(response.tool_calls) == 1
    assert response.tool_calls[0].id == "call_3"
    assert response.tool_calls[0].name == "record_transaction"


def _make_tool_call_with_args(call_id: str, name: str, arguments: object) -> object:
    """Build a mock tool call with arbitrary (possibly non-string) arguments."""
    fn = type("Function", (), {"name": name, "arguments": arguments})()
    return type("ToolCall", (), {"id": call_id, "function": fn, "type": "function"})()


def test_tool_call_arguments_none_become_empty_dict():
    """None arguments become {}."""
    _clear_settings_cache()
    service = GroqService(settings=_configured_settings())

    tool_call = _make_tool_call_with_args("call_1", "record_transaction", None)
    message = _make_message(content=None, tool_calls=[tool_call])
    choice = _make_choice(message, finish_reason="tool_calls")
    completion = _make_completion([choice])

    with patch.object(service._client.chat.completions, "create", return_value=completion):
        response = service.chat(messages=[{"role": "user", "content": "x"}])

    assert response.tool_calls[0].arguments == {}


def test_tool_call_arguments_int_become_empty_dict():
    """Integer arguments become {}."""
    _clear_settings_cache()
    service = GroqService(settings=_configured_settings())

    tool_call = _make_tool_call_with_args("call_2", "record_transaction", 42)
    message = _make_message(content=None, tool_calls=[tool_call])
    choice = _make_choice(message, finish_reason="tool_calls")
    completion = _make_completion([choice])

    with patch.object(service._client.chat.completions, "create", return_value=completion):
        response = service.chat(messages=[{"role": "user", "content": "x"}])

    assert response.tool_calls[0].arguments == {}


def test_tool_call_arguments_list_become_empty_dict():
    """List arguments become {}."""
    _clear_settings_cache()
    service = GroqService(settings=_configured_settings())

    tool_call = _make_tool_call_with_args("call_3", "record_transaction", [1, 2, 3])
    message = _make_message(content=None, tool_calls=[tool_call])
    choice = _make_choice(message, finish_reason="tool_calls")
    completion = _make_completion([choice])

    with patch.object(service._client.chat.completions, "create", return_value=completion):
        response = service.chat(messages=[{"role": "user", "content": "x"}])

    assert response.tool_calls[0].arguments == {}


def test_tool_call_arguments_bool_become_empty_dict():
    """Boolean arguments become {}."""
    _clear_settings_cache()
    service = GroqService(settings=_configured_settings())

    tool_call = _make_tool_call_with_args("call_4", "record_transaction", True)
    message = _make_message(content=None, tool_calls=[tool_call])
    choice = _make_choice(message, finish_reason="tool_calls")
    completion = _make_completion([choice])

    with patch.object(service._client.chat.completions, "create", return_value=completion):
        response = service.chat(messages=[{"role": "user", "content": "x"}])

    assert response.tool_calls[0].arguments == {}


# ---------------------------------------------------------------------------
# Empty or malformed responses
# ---------------------------------------------------------------------------


def test_empty_choices_returns_empty_response():
    _clear_settings_cache()
    service = GroqService(settings=_configured_settings())

    completion = _make_completion([])
    with patch.object(service._client.chat.completions, "create", return_value=completion):
        response = service.chat(messages=[{"role": "user", "content": "Hi"}])

    assert response.content is None
    assert response.tool_calls == []
    assert response.finish_reason is None


def test_missing_message_attribute_raises_response_error():
    _clear_settings_cache()
    service = GroqService(settings=_configured_settings())

    # Choice with no message attribute.
    bad_choice = type("BadChoice", (), {"finish_reason": "stop"})()
    completion = _make_completion([bad_choice])

    with patch.object(service._client.chat.completions, "create", return_value=completion):
        with pytest.raises(GroqResponseError):
            service.chat(messages=[{"role": "user", "content": "Hi"}])


# ---------------------------------------------------------------------------
# API errors
# ---------------------------------------------------------------------------


def test_authentication_error():
    _clear_settings_cache()
    service = GroqService(settings=_configured_settings())

    with patch.object(
        service._client.chat.completions,
        "create",
        side_effect=_make_auth_error(),
    ):
        with pytest.raises(GroqAuthError) as exc_info:
            service.chat(messages=[{"role": "user", "content": "Hi"}])

    assert exc_info.value.error_code == "GROQ_AUTH_ERROR"
    assert exc_info.value.status_code == 401
    assert str(exc_info.value) == "Groq API authentication failed."
    assert "gsk" not in str(exc_info.value)  # API key must not leak
    # No raw SDK exception stored as a public attribute
    assert not hasattr(exc_info.value, "cause") or exc_info.value.cause is None


def test_rate_limit_error():
    _clear_settings_cache()
    service = GroqService(settings=_configured_settings())

    with patch.object(
        service._client.chat.completions,
        "create",
        side_effect=_make_rate_limit_error(),
    ):
        with pytest.raises(GroqRateLimitError) as exc_info:
            service.chat(messages=[{"role": "user", "content": "Hi"}])

    assert exc_info.value.error_code == "GROQ_RATE_LIMITED"
    assert exc_info.value.status_code == 429
    assert str(exc_info.value) == "Groq API rate limit reached. Please wait and retry."
    assert "gsk" not in str(exc_info.value)


def test_network_error():
    _clear_settings_cache()
    service = GroqService(settings=_configured_settings())

    with patch.object(
        service._client.chat.completions,
        "create",
        side_effect=_make_network_error(),
    ):
        with pytest.raises(GroqNetworkError) as exc_info:
            service.chat(messages=[{"role": "user", "content": "Hi"}])

    assert exc_info.value.error_code == "GROQ_NETWORK_ERROR"
    assert str(exc_info.value) == "Unable to reach the Groq API."
    assert "Connection failed" not in str(exc_info.value)  # raw SDK msg not leaked


def test_timeout_error():
    _clear_settings_cache()
    service = GroqService(settings=_configured_settings())

    with patch.object(
        service._client.chat.completions,
        "create",
        side_effect=_make_timeout_error(),
    ):
        with pytest.raises(GroqTimeoutError) as exc_info:
            service.chat(messages=[{"role": "user", "content": "Hi"}])

    assert exc_info.value.error_code == "GROQ_TIMEOUT"
    assert exc_info.value.status_code == 504
    assert str(exc_info.value) == "Groq API request timed out."
    assert "Request timed out" not in str(exc_info.value)  # raw SDK msg not leaked


def test_bad_request_error():
    _clear_settings_cache()
    service = GroqService(settings=_configured_settings())

    with patch.object(
        service._client.chat.completions,
        "create",
        side_effect=_make_bad_request_error(),
    ):
        with pytest.raises(GroqResponseError) as exc_info:
            service.chat(messages=[{"role": "user", "content": "Hi"}])

    assert exc_info.value.error_code == "GROQ_BAD_REQUEST"
    assert exc_info.value.status_code == 400
    assert str(exc_info.value) == "Invalid request to Groq API."
    assert "Bad request" not in str(exc_info.value)  # raw SDK msg not leaked


def test_api_response_validation_error():
    _clear_settings_cache()
    service = GroqService(settings=_configured_settings())

    from groq._exceptions import APIResponseValidationError

    with patch.object(
        service._client.chat.completions,
        "create",
        side_effect=APIResponseValidationError(
            response=_make_mock_response(), body=None, message="Invalid response body"
        ),
    ):
        with pytest.raises(GroqResponseError) as exc_info:
            service.chat(messages=[{"role": "user", "content": "Hi"}])

    assert exc_info.value.error_code == "GROQ_INVALID_RESPONSE"
    assert str(exc_info.value) == "Malformed response from Groq API."
    assert "Invalid response body" not in str(exc_info.value)  # raw SDK msg not leaked


# ---------------------------------------------------------------------------
# No sensitive data in errors or logs
# ---------------------------------------------------------------------------


def test_error_messages_do_not_contain_api_key():
    _clear_settings_cache()
    settings = Settings(groq_api_key="gsk_secret_key_12345")
    service = GroqService(settings=settings)

    with patch.object(
        service._client.chat.completions,
        "create",
        side_effect=_make_auth_error(),
    ):
        with pytest.raises(GroqAuthError) as exc_info:
            service.chat(messages=[{"role": "user", "content": "Hi"}])

    assert "gsk_secret_key_12345" not in str(exc_info.value)
    assert "gsk" not in str(exc_info.value)


def test_public_exception_messages_are_sanitized_for_all_error_types():
    """No raw SDK exception text, API key, or provider details leak into
    any public service exception message."""
    _clear_settings_cache()
    settings = Settings(groq_api_key="gsk_secret_key_12345")
    service = GroqService(settings=settings)

    error_cases = [
        (_make_auth_error(), GroqAuthError, "Groq API authentication failed."),
        (_make_rate_limit_error(), GroqRateLimitError, "Groq API rate limit reached. Please wait and retry."),
        (_make_network_error(), GroqNetworkError, "Unable to reach the Groq API."),
        (_make_timeout_error(), GroqTimeoutError, "Groq API request timed out."),
        (_make_bad_request_error(), GroqResponseError, "Invalid request to Groq API."),
    ]

    for sdk_error, expected_type, expected_message in error_cases:
        with patch.object(
            service._client.chat.completions,
            "create",
            side_effect=sdk_error,
        ):
            with pytest.raises(expected_type) as exc_info:
                service.chat(messages=[{"role": "user", "content": "Hi"}])

        msg = str(exc_info.value)
        assert msg == expected_message
        assert "gsk_secret_key_12345" not in msg
        assert "gsk" not in msg
        # No raw SDK exception stored as a public attribute
        assert not hasattr(exc_info.value, "cause") or exc_info.value.cause is None


def test_service_exception_attributes_contain_no_raw_sdk_details():
    """Public service exception attributes (message, error_code, status_code)
    contain only sanitized application-level values. No raw SDK message,
    response body, request headers, or credentials are stored or exposed."""
    _clear_settings_cache()
    settings = Settings(groq_api_key="gsk_secret_key_12345")
    service = GroqService(settings=settings)

    error_cases = [
        (_make_auth_error(), GroqAuthError),
        (_make_rate_limit_error(), GroqRateLimitError),
        (_make_network_error(), GroqNetworkError),
        (_make_timeout_error(), GroqTimeoutError),
        (_make_bad_request_error(), GroqResponseError),
    ]

    for sdk_error, expected_type in error_cases:
        with patch.object(
            service._client.chat.completions,
            "create",
            side_effect=sdk_error,
        ):
            with pytest.raises(expected_type) as exc_info:
                service.chat(messages=[{"role": "user", "content": "Hi"}])

        exc = exc_info.value

        # message is sanitized fixed text
        assert isinstance(exc.message, str)
        assert len(exc.message) > 0
        assert "gsk_secret_key_12345" not in exc.message
        assert "gsk" not in exc.message
        # error_code is a fixed application code
        assert isinstance(exc.error_code, str)
        assert exc.error_code.startswith("GROQ_")
        # status_code is a standard HTTP code
        assert isinstance(exc.status_code, int)
        # No raw SDK exception attribute
        assert not hasattr(exc, "cause") or exc.cause is None
        # str() representation is sanitized
        assert "Connection failed" not in str(exc)
        assert "Invalid API key" not in str(exc)
        assert "Rate limit reached" not in str(exc)
        assert "Bad request" not in str(exc)
        assert "Invalid response body" not in str(exc)


def test_service_exceptions_have_no_chained_cause():
    """Raised service exceptions must not retain the original SDK exception
    through __cause__."""
    _clear_settings_cache()
    settings = Settings(groq_api_key="gsk_secret_key_12345")
    service = GroqService(settings=settings)

    error_cases = [
        (_make_auth_error(), GroqAuthError),
        (_make_rate_limit_error(), GroqRateLimitError),
        (_make_network_error(), GroqNetworkError),
        (_make_timeout_error(), GroqTimeoutError),
        (_make_bad_request_error(), GroqResponseError),
    ]

    for sdk_error, expected_type in error_cases:
        with patch.object(
            service._client.chat.completions,
            "create",
            side_effect=sdk_error,
        ):
            with pytest.raises(expected_type) as exc_info:
                service.chat(messages=[{"role": "user", "content": "Hi"}])

        exc = exc_info.value
        assert exc.__cause__ is None, (
            f"{type(exc).__name__} has a non-None __cause__: {exc.__cause__}"
        )


def test_service_exceptions_have_no_implicit_context():
    """Raised service exceptions must not retain the original SDK exception
    through __context__ (Python's implicit exception chaining)."""
    _clear_settings_cache()
    settings = Settings(groq_api_key="gsk_secret_key_12345")
    service = GroqService(settings=settings)

    error_cases = [
        (_make_auth_error(), GroqAuthError),
        (_make_rate_limit_error(), GroqRateLimitError),
        (_make_network_error(), GroqNetworkError),
        (_make_timeout_error(), GroqTimeoutError),
        (_make_bad_request_error(), GroqResponseError),
    ]

    for sdk_error, expected_type in error_cases:
        with patch.object(
            service._client.chat.completions,
            "create",
            side_effect=sdk_error,
        ):
            with pytest.raises(expected_type) as exc_info:
                service.chat(messages=[{"role": "user", "content": "Hi"}])

        exc = exc_info.value
        assert exc.__context__ is None, (
            f"{type(exc).__name__} has a non-None __context__: {exc.__context__}"
        )
