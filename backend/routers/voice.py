"""Voice transcription (Gnani Prisma v3.0) and transaction extraction endpoints."""

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile

from backend.models import User
from backend.schemas import (
    ExtractedTransactionResponse,
    VoiceExtractRequest,
    VoiceTranscribeResponse,
)
from backend.services.auth_service import require_csrf
from backend.services.extraction_service import extract_transaction_from_transcript
from backend.services.gnani_service import GnaniServiceError, transcribe_with_gnani

router = APIRouter(prefix="/api/voice", tags=["voice"])


@router.post("/transcribe", response_model=VoiceTranscribeResponse)
async def transcribe_audio(
    audio_file: UploadFile = File(...),
    language: str = Form(default="indic-auto"),
    _current_user: User = Depends(require_csrf),
):
    """Transcribe uploaded audio using Gnani AI Prisma v3.0 without saving any transaction."""
    audio_bytes = await audio_file.read()
    try:
        result = await transcribe_with_gnani(
            audio_bytes=audio_bytes,
            filename=audio_file.filename,
            content_type=audio_file.content_type,
            preferred_language=language,
        )
        return VoiceTranscribeResponse(**result)
    except GnaniServiceError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail={"error_code": exc.error_code, "message": exc.message},
        ) from exc


@router.post("/extract", response_model=ExtractedTransactionResponse)
def extract_transaction(
    payload: VoiceExtractRequest,
    _current_user: User = Depends(require_csrf),
):
    """Extract editable transaction fields from a transcript for explicit user review."""
    extracted = extract_transaction_from_transcript(
        transcript=payload.transcript,
        language=payload.language,
    )
    return ExtractedTransactionResponse(**extracted)
