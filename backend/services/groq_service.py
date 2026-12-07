"""Groq LLM service for VoiceKirana.

Provides an isolated, configurable Groq client abstraction for sending
conversation messages and parsing structured tool-call responses.

No tool calls are executed in this layer -- that responsibility belongs to
the caller. Model-generated arguments are treated as untrusted input and
validated before being returned.
"""

from __future__ import annotations

import json
import logging
from dataclasses import dataclass, field
from typing import Any, Dict, Iterable, List, Optional

from groq import Groq
from groq._exceptions import (
    APIConnectionError,
    APIResponseValidationError,
    APIStatusError,
    APITimeoutError,
    AuthenticationError,
    BadRequestError,
    GroqError,
    RateLimitError,
)

from backend.config import Settings, get_settings

logger = logging.getLogger("voicekirana.groq")


# ---------------------------------------------------------------------------
# Service exceptions
# ---------------------------------------------------------------------------


class GroqServiceError(Exception):
    """Base error for the Groq service.

    Never embeds API keys, raw SDK exceptions, response bodies, request
    headers, or sensitive conversation content in public attributes.
    """

    def __init__(
        self,
        message: str,
        status_code: int = 502,
        error_code: str = "GROQ_ERROR",
    ):
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.error_code = error_code


class GroqConfigurationError(GroqServiceError):
    """Groq is not configured or misconfigured."""

    def __init__(
        self,
        message: str = "Groq API key is not configured on the server.",
    ):
        super().__init__(message, status_code=503, error_code="GROQ_NOT_CONFIGURED")


class GroqAuthError(GroqServiceError):
    """Groq API credentials were rejected."""

    def __init__(
        self,
        message: str = "Groq API credentials were rejected.",
        status_code: int = 401,
    ):
        super().__init__(message, status_code=status_code, error_code="GROQ_AUTH_ERROR")


class GroqRateLimitError(GroqServiceError):
    """Groq API rate limit reached."""

    def __init__(
        self,
        message: str = "Groq API rate limit reached. Please wait and retry.",
    ):
        super().__init__(message, status_code=429, error_code="GROQ_RATE_LIMITED")


class GroqTimeoutError(GroqServiceError):
    """Groq API request timed out."""

    def __init__(
        self,
        message: str = "Groq API request timed out.",
    ):
        super().__init__(message, status_code=504, error_code="GROQ_TIMEOUT")


class GroqNetworkError(GroqServiceError):
    """Network failure reaching the Groq API."""

    def __init__(
        self,
        message: str = "Unable to reach the Groq API.",
    ):
        super().__init__(message, status_code=502, error_code="GROQ_NETWORK_ERROR")


class GroqResponseError(GroqServiceError):
    """Malformed or unexpected response from the Groq API."""

    def __init__(
        self,
        message: str = "Malformed response from Groq API.",
        status_code: int = 502,
        error_code: str = "GROQ_INVALID_RESPONSE",
    ):
        super().__init__(message, status_code=status_code, error_code=error_code)


# ---------------------------------------------------------------------------
# Data models
# ---------------------------------------------------------------------------


_MAX_TOOL_ARGUMENTS_SIZE = 32 * 1024  # 32 KB maximum for raw argument strings


@dataclass
class GroqToolCall:
    """A single parsed tool call from the model.

    ``arguments`` is a dict parsed from the model-generated JSON string.
    Model output is treated as untrusted: arguments are validated by the
    caller before any execution.
    """

    id: str
    name: str
    arguments: Dict[str, Any] = field(default_factory=dict)


@dataclass
class GroqResponse:
    """Result of a Groq chat completion request.

    Attributes:
        content: Assistant text content, if any.
        tool_calls: Parsed tool calls, if any.
        finish_reason: Why the model stopped ("stop", "tool_calls", etc.).
        model: Model name used for the completion.
    """

    content: Optional[str] = None
    tool_calls: List[GroqToolCall] = field(default_factory=list)
    finish_reason: Optional[str] = None
    model: Optional[str] = None


# ---------------------------------------------------------------------------
# Service
# ---------------------------------------------------------------------------


class GroqService:
    """Isolated Groq LLM client abstraction.

    Constructs a ``groq.Groq`` client from application settings and exposes
    a single ``chat`` method for sending conversation messages. Tool-call
    arguments are parsed and returned as dicts but never executed here.
    """

    def __init__(self, settings: Optional[Settings] = None):
        cfg = settings or get_settings()
        self._settings = cfg
        self._client: Optional[Groq] = None
        if cfg.is_groq_configured:
            self._client = Groq(api_key=cfg.groq_api_key)

    @property
    def is_configured(self) -> bool:
        """True when a Groq client has been constructed."""
        return self._client is not None

    @property
    def model(self) -> str:
        """Configured model name."""
        return self._settings.groq_model

    def _map_error(self, exc: Exception) -> GroqServiceError:
        """Map a Groq SDK exception to a service exception without leaking keys.

        Uses fixed, sanitized messages for every public service exception.
        Raw SDK messages, response bodies, request headers, and API keys are
        never embedded in the public message or in any service-exception
        attribute.
        """
        if isinstance(exc, AuthenticationError):
            return GroqAuthError(
                "Groq API authentication failed.",
            )
        if isinstance(exc, RateLimitError):
            return GroqRateLimitError(
                "Groq API rate limit reached. Please wait and retry.",
            )
        if isinstance(exc, APITimeoutError):
            return GroqTimeoutError(
                "Groq API request timed out.",
            )
        if isinstance(exc, APIConnectionError):
            return GroqNetworkError(
                "Unable to reach the Groq API.",
            )
        if isinstance(exc, APIResponseValidationError):
            return GroqResponseError(
                "Malformed response from Groq API.",
            )
        if isinstance(exc, BadRequestError):
            return GroqResponseError(
                "Invalid request to Groq API.",
                status_code=400,
                error_code="GROQ_BAD_REQUEST",
            )
        if isinstance(exc, APIStatusError):
            return GroqServiceError(
                "Groq API returned an error.",
                status_code=getattr(exc, "status_code", 502) or 502,
                error_code="GROQ_API_ERROR",
            )
        if isinstance(exc, GroqError):
            return GroqServiceError(
                "Groq API error.",
            )
        return GroqServiceError(
            "Unexpected error from Groq API.",
        )

    def _parse_tool_calls(self, raw_tool_calls: Iterable[Any]) -> List[GroqToolCall]:
        """Parse SDK tool-call objects into :class:`GroqToolCall` instances.

        Model-generated arguments are treated as untrusted input. Malformed
        individual calls are skipped without breaking the entire response.
        No tool calls are executed here; tool-name allowlisting,
        argument-schema validation, user authorization, and execution belong
        to the separate backend tool-execution layer.
        """
        parsed: List[GroqToolCall] = []
        for call in raw_tool_calls:
            try:
                call_id = getattr(call, "id", None)
                if not call_id or not isinstance(call_id, str) or not call_id.strip():
                    logger.warning(
                        "Groq tool call has empty or missing ID; skipping."
                    )
                    continue

                function = getattr(call, "function", None)
                name = getattr(function, "name", "") if function else ""
                if not name or not isinstance(name, str) or not name.strip():
                    logger.warning(
                        "Groq tool call has empty or missing function name; skipping."
                    )
                    continue

                arguments_raw = getattr(function, "arguments", "{}") if function else "{}"

                # Verify arguments_raw is a string before len() / json.loads().
                # Non-string values (None, int, list, etc.) are treated as {}
                # and never executed.
                if not isinstance(arguments_raw, str):
                    logger.warning(
                        "Groq tool call has non-string arguments; using {}."
                    )
                    arguments = {}
                elif len(arguments_raw) > _MAX_TOOL_ARGUMENTS_SIZE:
                    logger.warning(
                        "Groq tool call arguments exceed size limit; using {}."
                    )
                    arguments = {}
                else:
                    try:
                        decoded = json.loads(arguments_raw)
                        if isinstance(decoded, dict):
                            arguments = decoded
                        else:
                            logger.warning(
                                "Groq tool call arguments parsed to non-dict; using {}."
                            )
                            arguments = {}
                    except json.JSONDecodeError:
                        logger.warning(
                            "Groq tool call arguments failed JSON parse; using {}."
                        )
                        arguments = {}

                parsed.append(
                    GroqToolCall(
                        id=call_id.strip(),
                        name=name.strip(),
                        arguments=arguments,
                    )
                )
            except Exception:
                # Never let a single malformed tool call break the whole response.
                # Do not log exc_info to avoid leaking provider details in traces.
                logger.warning("Groq tool call parse failed; skipping call.")
        return parsed

    def chat(
        self,
        messages: List[Dict[str, str]],
        *,
        tools: Optional[List[Dict[str, Any]]] = None,
        tool_choice: Optional[str] = None,
        temperature: Optional[float] = None,
        max_tokens: Optional[int] = None,
    ) -> GroqResponse:
        """Send conversation messages to Groq and return a parsed response.

        Args:
            messages: List of {"role": "system"|"user"|"assistant", "content": str}
                dicts. System instructions must be separate from user messages.
            tools: Optional list of Groq tool definition dicts.
            tool_choice: Optional tool choice directive ("required", "none", "auto").
            temperature: Optional sampling temperature.
            max_tokens: Optional max completion tokens.

        Returns:
            :class:`GroqResponse` with content and/or parsed tool calls.

        Raises:
            GroqConfigurationError: If Groq is not configured.
            GroqAuthError: If authentication fails.
            GroqRateLimitError: If rate limited.
            GroqTimeoutError: If the request times out.
            GroqNetworkError: If the network is unreachable.
            GroqResponseError: If the response is malformed.
            GroqServiceError: For other Groq API errors.
        """
        if not self.is_configured or self._client is None:
            raise GroqConfigurationError()

        api_error = None
        try:
            completion = self._client.chat.completions.create(
                messages=messages,
                model=self._settings.groq_model,
                tools=tools or [],
                tool_choice=tool_choice,
                temperature=temperature,
                max_tokens=max_tokens,
                timeout=self._settings.groq_timeout_seconds,
            )
        except Exception as exc:
            api_error = self._map_error(exc)

        if api_error is not None:
            raise api_error

        parse_error = None
        try:
            if not completion.choices:
                return GroqResponse(model=getattr(completion, "model", None))

            choice = completion.choices[0]
            message = choice.message

            content: Optional[str] = getattr(message, "content", None)
            raw_tool_calls = getattr(message, "tool_calls", None) or []
            tool_calls = self._parse_tool_calls(raw_tool_calls)
            finish_reason = getattr(choice, "finish_reason", None)

            return GroqResponse(
                content=content,
                tool_calls=tool_calls,
                finish_reason=finish_reason,
                model=getattr(completion, "model", None) or self._settings.groq_model,
            )
        except GroqServiceError as exc:
            parse_error = exc
        except Exception as exc:
            parse_error = GroqResponseError(
                "Failed to parse Groq completion response.",
            )

        if parse_error is not None:
            raise parse_error
