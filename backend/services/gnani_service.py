"""Gnani AI Prisma v3.0 Speech-to-Text integration service.

Consulted official Gnani docs (https://docs.gnani.ai/):
- Endpoint: POST https://api.vachana.ai/stt/v3
- Auth Header: X-API-Key-ID: <GNANI_API_KEY>
- Multipart Form Fields: audio_file, model=prisma-v3.0, language_code, format=codemix
- Supported Formats: WAV, MP3, OGG, FLAC, AAC, M4A (max 30 seconds for REST)
"""

from __future__ import annotations

import logging
import os
import shutil
import subprocess
import tempfile
from pathlib import Path
from typing import Any, Dict, Optional, Tuple

import httpx

from backend.config import Settings, get_settings

logger = logging.getLogger("voicekirana.gnani")

SUPPORTED_LANGUAGES = {
    "indic-auto": "indic-auto",
    "en-IN": "en-IN",
    "hi-IN": "hi-IN,en-IN",
    "bn-IN": "bn-IN,en-IN",
    "mr-IN": "mr-IN,en-IN",
    "gu-IN": "gu-IN,en-IN",
    "ta-IN": "ta-IN,en-IN",
    "te-IN": "te-IN,en-IN",
    "kn-IN": "kn-IN,en-IN",
    "ml-IN": "ml-IN,en-IN",
    "pa-IN": "pa-IN,en-IN",
}

NATIVE_GNANI_EXTENSIONS = {".wav", ".mp3", ".ogg", ".flac", ".aac", ".m4a"}
ACCEPTED_INPUT_EXTENSIONS = NATIVE_GNANI_EXTENSIONS | {".webm", ".mp4", ".opus"}
ACCEPTED_MIME_PREFIXES = (
    "audio/wav",
    "audio/x-wav",
    "audio/wave",
    "audio/mpeg",
    "audio/mp3",
    "audio/ogg",
    "audio/flac",
    "audio/aac",
    "audio/mp4",
    "audio/m4a",
    "audio/x-m4a",
    "audio/webm",
    "video/webm",  # some browsers label MediaRecorder webm as video/webm
    "application/octet-stream",
)


class GnaniServiceError(Exception):
    """Base error for Gnani STT service."""

    def __init__(self, message: str, status_code: int = 502, error_code: str = "GNANI_ERROR"):
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.error_code = error_code


class GnaniConfigurationError(GnaniServiceError):
    def __init__(self, message: str = "Gnani API key is not configured on the server."):
        super().__init__(message, status_code=503, error_code="GNANI_NOT_CONFIGURED")


class GnaniValidationError(GnaniServiceError):
    def __init__(self, message: str):
        super().__init__(message, status_code=400, error_code="INVALID_AUDIO")


class GnaniAuthError(GnaniServiceError):
    def __init__(self, message: str = "Gnani API credentials were rejected.", status_code: int = 401):
        super().__init__(message, status_code=status_code, error_code="GNANI_AUTH_ERROR")


class GnaniTimeoutError(GnaniServiceError):
    def __init__(self, message: str = "Gnani Speech-to-Text API timed out. Please try a shorter recording."):
        super().__init__(message, status_code=504, error_code="GNANI_TIMEOUT")


class GnaniEmptyTranscriptError(GnaniServiceError):
    def __init__(self, message: str = "No speech was detected in the recording. Please speak clearly and try again."):
        super().__init__(message, status_code=422, error_code="EMPTY_TRANSCRIPT")


def resolve_gnani_language_code(preferred_language: Optional[str]) -> str:
    """Map UI language code to Gnani Prisma v3.0 language_code parameter."""
    if not preferred_language:
        return "indic-auto"
    cleaned = preferred_language.strip()
    if cleaned in SUPPORTED_LANGUAGES:
        return SUPPORTED_LANGUAGES[cleaned]
    return "indic-auto"


def validate_audio_upload(
    audio_bytes: bytes,
    filename: Optional[str],
    content_type: Optional[str],
    settings: Settings,
) -> str:
    """Validate uploaded audio bytes, size, and extension/MIME type. Returns normalized extension."""
    if not audio_bytes or len(audio_bytes) == 0:
        raise GnaniValidationError("Uploaded audio file is empty.")

    if len(audio_bytes) > settings.max_audio_size_bytes:
        max_mb = round(settings.max_audio_size_bytes / (1024 * 1024), 1)
        raise GnaniValidationError(f"Audio file exceeds the {max_mb} MB limit.")

    ext = Path(filename or "recording.webm").suffix.lower()
    mime = (content_type or "").split(";")[0].strip().lower()

    if ext and ext not in ACCEPTED_INPUT_EXTENSIONS:
        raise GnaniValidationError(
            f"Unsupported audio format '{ext}'. Supported formats: WAV, MP3, OGG, FLAC, AAC, M4A, WebM."
        )

    if mime and not any(mime.startswith(prefix) for prefix in ACCEPTED_MIME_PREFIXES):
        raise GnaniValidationError(
            f"Unsupported audio MIME type '{mime}'."
        )

    if not ext:
        if "wav" in mime:
            ext = ".wav"
        elif "mpeg" in mime or "mp3" in mime:
            ext = ".mp3"
        elif "ogg" in mime:
            ext = ".ogg"
        elif "mp4" in mime or "m4a" in mime:
            ext = ".m4a"
        else:
            ext = ".webm"

    return ext


def _probe_duration_seconds(file_path: str) -> Optional[float]:
    """Use ffprobe if available to verify audio duration."""
    if not shutil.which("ffprobe"):
        return None
    try:
        proc = subprocess.run(
            [
                "ffprobe",
                "-v",
                "error",
                "-show_entries",
                "format=duration",
                "-of",
                "default=noprint_wrappers=1:nokey=1",
                file_path,
            ],
            capture_output=True,
            text=True,
            timeout=5,
            check=False,
        )
        if proc.returncode == 0 and proc.stdout.strip():
            val = float(proc.stdout.strip())
            if val >= 0:
                return val
    except Exception:
        return None
    return None


def prepare_audio_for_gnani(
    audio_bytes: bytes,
    ext: str,
    settings: Settings,
) -> Tuple[bytes, str, str]:
    """Validate duration and convert browser formats (e.g. WebM/Opus) to 16kHz mono WAV using ffmpeg."""
    with tempfile.TemporaryDirectory(prefix="vk_audio_") as tmpdir:
        in_path = os.path.join(tmpdir, f"input{ext}")
        with open(in_path, "wb") as f:
            f.write(audio_bytes)

        duration = _probe_duration_seconds(in_path)
        if duration is not None and duration > settings.max_audio_duration_seconds:
            raise GnaniValidationError(
                f"Recording is {duration:.1f}s long. Maximum supported duration is {int(settings.max_audio_duration_seconds)}s."
            )

        # Convert non-native browser formats (like .webm/.opus/.mp4) to 16kHz mono WAV
        if ext not in NATIVE_GNANI_EXTENSIONS:
            if not shutil.which("ffmpeg"):
                raise GnaniValidationError(
                    "Audio conversion (ffmpeg) is required for WebM recordings and is unavailable on the server."
                )
            out_path = os.path.join(tmpdir, "converted.wav")
            proc = subprocess.run(
                [
                    "ffmpeg",
                    "-y",
                    "-i",
                    in_path,
                    "-ar",
                    "16000",
                    "-ac",
                    "1",
                    "-f",
                    "wav",
                    out_path,
                ],
                capture_output=True,
                text=True,
                timeout=15,
                check=False,
            )
            if proc.returncode != 0 or not os.path.exists(out_path) or os.path.getsize(out_path) == 0:
                raise GnaniValidationError("Could not decode the recorded audio stream. Please try recording again.")

            wav_duration = _probe_duration_seconds(out_path)
            if wav_duration is not None and wav_duration > settings.max_audio_duration_seconds:
                raise GnaniValidationError(
                    f"Recording is {wav_duration:.1f}s long. Maximum supported duration is {int(settings.max_audio_duration_seconds)}s."
                )

            with open(out_path, "rb") as wf:
                return wf.read(), "recording.wav", "audio/wav"

        mime_map = {
            ".wav": "audio/wav",
            ".mp3": "audio/mpeg",
            ".ogg": "audio/ogg",
            ".flac": "audio/flac",
            ".aac": "audio/aac",
            ".m4a": "audio/mp4",
        }
        return audio_bytes, f"recording{ext}", mime_map.get(ext, "audio/wav")


def _extract_error_message(payload: Any, fallback: str) -> str:
    if isinstance(payload, dict):
        if isinstance(payload.get("detail"), dict):
            return str(payload["detail"].get("message") or payload["detail"].get("error_code") or fallback)
        if isinstance(payload.get("detail"), list) and payload["detail"]:
            return str(payload["detail"][0].get("msg") or fallback)
        if isinstance(payload.get("error"), dict):
            return str(payload["error"].get("message") or payload["error"].get("type") or fallback)
        if payload.get("message"):
            return str(payload["message"])
    return fallback


async def transcribe_with_gnani(
    audio_bytes: bytes,
    filename: Optional[str] = "recording.webm",
    content_type: Optional[str] = "audio/webm",
    preferred_language: Optional[str] = "indic-auto",
    settings: Optional[Settings] = None,
    transport: Optional[httpx.AsyncBaseTransport] = None,
) -> Dict[str, Any]:
    """Send validated audio to Gnani AI Prisma v3.0 REST API and return parsed transcript metadata."""
    cfg = settings or get_settings()
    if not cfg.is_gnani_configured:
        raise GnaniConfigurationError(
            "Gnani API key is not configured. Set GNANI_API_KEY in the backend environment."
        )

    ext = validate_audio_upload(audio_bytes, filename, content_type, cfg)
    upload_bytes, upload_name, upload_mime = prepare_audio_for_gnani(audio_bytes, ext, cfg)

    language_code = resolve_gnani_language_code(preferred_language)

    headers = {
        "X-API-Key-ID": cfg.gnani_api_key.strip(),
    }
    files = {
        "audio_file": (upload_name, upload_bytes, upload_mime),
    }
    data = {
        "model": cfg.gnani_model,
        "language_code": language_code,
        "format": "codemix",
    }

    try:
        async with httpx.AsyncClient(timeout=cfg.gnani_timeout_seconds, transport=transport) as client:
            response = await client.post(
                cfg.gnani_api_url,
                headers=headers,
                files=files,
                data=data,
            )
    except httpx.TimeoutException as exc:
        logger.warning("Gnani STT request timed out")
        raise GnaniTimeoutError() from exc
    except httpx.RequestError as exc:
        logger.warning("Gnani STT network error: %s", type(exc).__name__)
        raise GnaniServiceError(
            "Unable to reach Gnani Speech-to-Text service. Please check network connectivity.",
            status_code=502,
            error_code="GNANI_NETWORK_ERROR",
        ) from exc

    try:
        payload = response.json()
    except ValueError:
        payload = None

    if response.status_code in (401, 403):
        msg = _extract_error_message(payload, "Invalid or unauthorized Gnani API key.")
        raise GnaniAuthError(msg, status_code=response.status_code)

    if response.status_code == 402:
        raise GnaniServiceError(
            "Gnani account has insufficient credit balance.",
            status_code=402,
            error_code="INSUFFICIENT_CREDITS",
        )

    if response.status_code == 429:
        raise GnaniServiceError(
            "Gnani API rate limit reached. Please wait a moment and try again.",
            status_code=429,
            error_code="RATE_LIMITED",
        )

    if response.status_code == 504:
        raise GnaniTimeoutError()

    if response.status_code >= 400:
        msg = _extract_error_message(
            payload,
            f"Gnani Speech-to-Text returned HTTP {response.status_code}.",
        )
        raise GnaniServiceError(msg, status_code=502, error_code="GNANI_UPSTREAM_ERROR")

    if not isinstance(payload, dict):
        raise GnaniServiceError(
            "Unexpected response format from Gnani Speech-to-Text API.",
            status_code=502,
            error_code="GNANI_INVALID_RESPONSE",
        )

    if payload.get("success") is False:
        msg = _extract_error_message(payload, "Gnani transcription failed.")
        raise GnaniServiceError(msg, status_code=502, error_code="GNANI_FAILED")

    transcript = str(payload.get("transcript") or "").strip()
    if not transcript:
        raise GnaniEmptyTranscriptError()

    return {
        "success": True,
        "transcript": transcript,
        "detected_language_code": payload.get("detected_language_code") or payload.get("language_code"),
        "requested_language": language_code,
        "model": str(payload.get("model") or cfg.gnani_model),
        "processing_time": payload.get("processing_time"),
    }


async def check_gnani_health(
    settings: Optional[Settings] = None,
    probe_remote: bool = False,
    transport: Optional[httpx.AsyncBaseTransport] = None,
) -> Dict[str, Any]:
    """Check Gnani configuration and optionally probe API endpoint reachability without exposing secrets."""
    cfg = settings or get_settings()
    info: Dict[str, Any] = {
        "configured": cfg.is_gnani_configured,
        "model": cfg.gnani_model,
        "endpoint": cfg.gnani_api_url,
        "status": "configured" if cfg.is_gnani_configured else "unconfigured",
    }

    if not probe_remote:
        return info

    if not cfg.is_gnani_configured:
        info["reachable"] = False
        info["status"] = "unconfigured"
        return info

    try:
        async with httpx.AsyncClient(timeout=5.0, transport=transport) as client:
            # Lightweight probe without uploading audio to verify TLS/API reachability
            resp = await client.get(cfg.gnani_api_url, headers={"X-API-Key-ID": cfg.gnani_api_key.strip()})
            info["reachable"] = True
            info["http_status"] = resp.status_code
            info["status"] = "reachable"
    except httpx.RequestError:
        info["reachable"] = False
        info["status"] = "unreachable"

    return info
