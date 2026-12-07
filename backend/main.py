"""FastAPI application entry point for VoiceKirana."""

import asyncio
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.config import get_settings
from backend.database import init_db
from backend.routers import auth, budgets, dashboard, health, transactions, voice
from backend.services.groq_service import GroqService, GroqServiceError


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    application = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description="Voice-first digital khata backend powered by FastAPI, PostgreSQL/SQLite, and Gnani Prisma v3.0.",
        lifespan=lifespan,
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    application.include_router(health.router)
    application.include_router(auth.router)
    application.include_router(transactions.router)
    application.include_router(budgets.router)
    application.include_router(dashboard.router)
    application.include_router(voice.router)

    if settings.is_twilio_configured:
        from tac import TAC, TACConfig
        from tac.channels.voice import VoiceChannel
        from tac.models import ConversationSession, InterruptMessage, TACMemoryResponse
        from tac.server import TACFastAPIServer

        tac_config = TACConfig(
            account_sid=settings.twilio_account_sid,
            auth_token=settings.twilio_auth_token,
            api_key=settings.twilio_api_key,
            api_secret=settings.twilio_api_secret,
            phone_number=settings.twilio_phone_number,
            voice_public_domain=settings.twilio_voice_public_domain,
        )
        tac = TAC(config=tac_config)
        voice_channel = VoiceChannel(tac)
        TACFastAPIServer(tac=tac, voice_channel=voice_channel, app=application)

        # --- Twilio Agent Connect voice callbacks (ConversationRelay-only mode) ---
        # These wire the SDK's normal response/interrupt/ended/error lifecycle
        # into VoiceKirana. Groq provides LLM responses for on_message_ready.

        groq_service = GroqService()

        FALLBACK_RESPONSE = (
            "I'm sorry, I'm having trouble understanding you right now. "
            "Please try again in a moment."
        )

        SYSTEM_INSTRUCTION = (
            "You are VoiceKirana, an AI assistant for Indian kirana "
            "(neighborhood shop) owners. Speak naturally and conversationally "
            "in simple language, as if talking over the phone. Do not claim "
            "that a sale, expense, or any business operation has been "
            "recorded, because business tools are not yet implemented. "
            "Keep responses short and friendly."
        )

        async def _on_message_ready(
            message: str,
            context: ConversationSession,
            memory: TACMemoryResponse | None,
        ) -> str:
            """Respond to a transcribed caller message using Groq.

            The returned string is auto-sent by TAC through its normal
            ConversationRelay response mechanism; no independent TTS is used.
            """
            if not groq_service.is_configured:
                return FALLBACK_RESPONSE

            messages = [
                {"role": "system", "content": SYSTEM_INSTRUCTION},
                {"role": "user", "content": message},
            ]

            try:
                groq_response = await asyncio.to_thread(
                    groq_service.chat, messages=messages
                )
            except GroqServiceError:
                return FALLBACK_RESPONSE

            content = groq_response.content or ""
            content = content.strip()
            if content:
                return content

            return FALLBACK_RESPONSE

        def _on_interrupt(context: ConversationSession, interrupt_data: InterruptMessage) -> None:
            """Handle caller barge-in safely without logging sensitive content."""
            pass

        def _on_conversation_ended(context: ConversationSession) -> None:
            """Clean up when a conversation ends."""
            pass

        def _on_error(error: Exception, context: dict) -> None:
            """Handle TAC recoverable errors without logging sensitive data."""
            pass

        def _on_call_ended(session: ConversationSession) -> None:
            """Clean up per-call state when the WebSocket tears down."""
            pass

        tac.on_message_ready(_on_message_ready)
        tac.on_interrupt(_on_interrupt)
        tac.on_conversation_ended(_on_conversation_ended)
        tac.on_error(_on_error)
        voice_channel.on_call_ended(_on_call_ended)

    return application


app = create_app()
