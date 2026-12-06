"""FastAPI application entry point for VoiceKirana."""

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.config import get_settings
from backend.database import init_db
from backend.routers import auth, budgets, dashboard, health, transactions, voice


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

    return application


app = create_app()
