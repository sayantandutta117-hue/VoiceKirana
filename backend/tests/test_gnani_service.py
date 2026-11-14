"""Unit tests for Gnani AI Prisma v3.0 service (mocked transport, separated from live API)."""

import io
import wave
import httpx
import pytest

from backend.config import Settings
from backend.services.gnani_service import (
    GnaniAuthError,
    GnaniConfigurationError,
    GnaniEmptyTranscriptError,
    GnaniTimeoutError,
    GnaniValidationError,
    resolve_gnani_language_code,
    transcribe_with_gnani,
)


def make_dummy_wav(duration_seconds: float = 0.5, sample_rate: int = 16000) -> bytes:
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(b"\x00\x00" * int(sample_rate * duration_seconds))
    return buf.getvalue()


def test_language_code_resolution():
    assert resolve_gnani_language_code("indic-auto") == "indic-auto"
    assert resolve_gnani_language_code("en-IN") == "en-IN"
    assert resolve_gnani_language_code("hi-IN") == "hi-IN,en-IN"
    assert resolve_gnani_language_code("ta-IN") == "ta-IN,en-IN"
    assert resolve_gnani_language_code(None) == "indic-auto"


@pytest.mark.asyncio
async def test_transcribe_unconfigured_key_raises():
    cfg = Settings(gnani_api_key="")
    with pytest.raises(GnaniConfigurationError):
        await transcribe_with_gnani(make_dummy_wav(), filename="test.wav", content_type="audio/wav", settings=cfg)


@pytest.mark.asyncio
async def test_transcribe_empty_audio_rejected():
    cfg = Settings(gnani_api_key="test-key-123")
    with pytest.raises(GnaniValidationError):
        await transcribe_with_gnani(b"", filename="test.wav", content_type="audio/wav", settings=cfg)


@pytest.mark.asyncio
async def test_transcribe_success_mocked_gnani_response():
    captured = {}

    def handler(request: httpx.Request) -> httpx.Response:
        captured["url"] = str(request.url)
        captured["api_key"] = request.headers.get("X-API-Key-ID")
        body_text = request.content.decode("latin-1")
        captured["has_prisma_v3"] = "prisma-v3.0" in body_text
        captured["has_codemix"] = "codemix" in body_text
        captured["has_lang"] = "hi-IN,en-IN" in body_text
        return httpx.Response(
            200,
            json={
                "success": True,
                "request_id": "req-1",
                "transcript": "आज दूध बेचा 500 रुपये",
                "model": "prisma-v3.0",
                "detected_language_code": "hi-IN",
                "processing_time": 0.42,
            },
        )

    transport = httpx.MockTransport(handler)
    cfg = Settings(gnani_api_key="real-format-test-key")
    res = await transcribe_with_gnani(
        make_dummy_wav(),
        filename="sample.wav",
        content_type="audio/wav",
        preferred_language="hi-IN",
        settings=cfg,
        transport=transport,
    )

    assert captured["url"] == "https://api.vachana.ai/stt/v3"
    assert captured["api_key"] == "real-format-test-key"
    assert captured["has_prisma_v3"] is True
    assert captured["has_codemix"] is True
    assert captured["has_lang"] is True
    assert res["transcript"] == "आज दूध बेचा 500 रुपये"
    assert res["detected_language_code"] == "hi-IN"
    assert res["model"] == "prisma-v3.0"


@pytest.mark.asyncio
async def test_transcribe_auth_error_and_empty_transcript():
    cfg = Settings(gnani_api_key="bad-key")

    auth_transport = httpx.MockTransport(
        lambda _req: httpx.Response(401, json={"detail": {"error_code": "INVALID_API_KEY", "message": "Unauthorized"}})
    )
    with pytest.raises(GnaniAuthError):
        await transcribe_with_gnani(make_dummy_wav(), filename="s.wav", content_type="audio/wav", settings=cfg, transport=auth_transport)

    empty_transport = httpx.MockTransport(
        lambda _req: httpx.Response(200, json={"success": True, "transcript": "   "})
    )
    with pytest.raises(GnaniEmptyTranscriptError):
        await transcribe_with_gnani(make_dummy_wav(), filename="s.wav", content_type="audio/wav", settings=cfg, transport=empty_transport)


@pytest.mark.asyncio
async def test_transcribe_timeout_error():
    cfg = Settings(gnani_api_key="key")

    def timeout_handler(_req):
        raise httpx.ReadTimeout("timed out")

    with pytest.raises(GnaniTimeoutError):
        await transcribe_with_gnani(
            make_dummy_wav(),
            filename="s.wav",
            content_type="audio/wav",
            settings=cfg,
            transport=httpx.MockTransport(timeout_handler),
        )
