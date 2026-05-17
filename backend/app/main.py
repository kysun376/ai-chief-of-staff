from contextlib import asynccontextmanager
import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.config import get_settings
from app.database import engine
from app.db.models import Base

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Create all DB tables
    Base.metadata.create_all(bind=engine)

    # Ensure upload/audio dirs exist
    os.makedirs(settings.upload_dir, exist_ok=True)
    os.makedirs(settings.audio_dir, exist_ok=True)
    os.makedirs(settings.chroma_persist_dir, exist_ok=True)

    # Initialize ChromaDB collections
    from app.modules.memory.vector_store import get_chroma_client
    get_chroma_client()

    # Start APScheduler with existing user schedules
    from app.scheduler.runner import start_scheduler
    start_scheduler()

    yield

    from app.scheduler.runner import scheduler
    if scheduler.running:
        scheduler.shutdown(wait=False)


app = FastAPI(title="AI Chief of Staff", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_url],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Serve audio files (Market Scan briefings)
app.mount("/audio", StaticFiles(directory=settings.audio_dir), name="audio")

# Routers
from app.auth.router import router as auth_router
from app.modules.memory.router import router as memory_router
from app.modules.comms.router import router as comms_router
from app.modules.briefing.router import router as briefing_router
from app.modules.market_scan.router import router as market_scan_router
from app.modules.goal_setting.router import router as goal_setting_router
from app.modules.action_items.router import router as action_items_router
from app.modules.settings_router import router as settings_router

app.include_router(auth_router)
app.include_router(memory_router)
app.include_router(comms_router)
app.include_router(briefing_router)
app.include_router(market_scan_router)
app.include_router(goal_setting_router)
app.include_router(action_items_router)
app.include_router(settings_router)


@app.get("/health")
def health():
    return {"status": "ok"}
