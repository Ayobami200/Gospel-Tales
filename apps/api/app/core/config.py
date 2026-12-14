from functools import lru_cache
from pathlib import Path
from typing import Any

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

REPO_ROOT = Path(__file__).resolve().parents[4]


class Settings(BaseSettings):
    """Application settings loaded from environment variables and .env files."""

    model_config = SettingsConfigDict(
        env_file=(REPO_ROOT / ".env", ".env"),
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )

    APP_NAME: str = "GospelTales API"
    APP_ENV: str = "development"
    DEBUG: bool = True
    API_V1_PREFIX: str = "/api/v1"
    BACKEND_CORS_ORIGINS: list[str] = ["http://localhost:3000"]

    DATABASE_URL: str = (
        "postgresql+asyncpg://gospeltales:gospeltales_dev_password@localhost:5432/gospeltales"
    )
    REDIS_URL: str = "redis://localhost:6379/0"

    # Supabase Auth
    SUPABASE_URL: str = ""
    SUPABASE_JWT_SECRET: str = "gospeltales_dev_jwt_secret_change_me_in_production"
    SUPABASE_JWT_ALGORITHM: str = "HS256"

    # Real-time AI Video & Storage Configuration
    VIDEO_PROVIDER: str = "local_ffmpeg"
    VIDEO_API_KEY: str = ""
    VIDEO_API_BASE_URL: str = ""
    XAI_API_KEY: str = ""
    XAI_VIDEO_MODEL: str = "grok-imagine-video-1.5"
    XAI_API_BASE_URL: str = "https://api.x.ai/v1"
    VIDEO_REQUEST_TIMEOUT_SECONDS: int = 180
    VIDEO_WEBHOOK_SECRET: str = ""
    STORAGE_BACKEND: str = "local"
    PUBLIC_MEDIA_BASE_URL: str = ""
    S3_ENDPOINT_URL: str = ""
    S3_BUCKET_NAME: str = ""
    S3_ACCESS_KEY_ID: str = ""
    S3_SECRET_ACCESS_KEY: str = ""
    S3_REGION: str = "us-east-1"
    MAX_DAILY_RENDERS_PER_USER: int = 50

    @field_validator("DEBUG", mode="before")
    @classmethod
    def parse_debug_flag(cls, value: Any) -> bool:
        """Accept boolean values as well as environment strings like 'release' or 'dev'."""
        if isinstance(value, bool):
            return value
        if isinstance(value, str):
            normalized = value.strip().lower()
            if normalized in {"1", "true", "yes", "on", "debug", "dev", "development"}:
                return True
            if normalized in {"0", "false", "no", "off", "release", "prod", "production"}:
                return False
        return bool(value)


@lru_cache
def get_settings() -> Settings:
    """Return a cached Settings instance."""
    return Settings()
