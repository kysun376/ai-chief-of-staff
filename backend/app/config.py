from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    # Auth
    jwt_secret_key: str
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 10080  # 7 days
    otp_expire_minutes: int = 10

    # AI (not needed until Phase 2+)
    anthropic_api_key: str = ""
    exa_api_key: str = ""         # Briefing Room dossiers (Phase 3+)

    # Storage
    database_url: str = "sqlite:///./chief_of_staff.db"
    chroma_persist_dir: str = "./chroma_store"
    upload_dir: str = "./uploads"
    audio_dir: str = "./audio"

    # App
    frontend_url: str = "http://localhost:5173"

    class Config:
        env_file = ".env"


@lru_cache
def get_settings() -> Settings:
    return Settings()
