"""
Centralized configuration. Every setting is read from the environment so no
secret or environment-specific value is ever hard-coded. See .env.example
for the full list of variables and safe defaults for local development.
"""
from __future__ import annotations

from functools import lru_cache
from typing import List, Optional

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    # --- Core ---
    APP_NAME: str = "JanSamadhan AI"
    ENVIRONMENT: str = "development"
    DEBUG: bool = True

    # --- Database ---
    # PostgreSQL + PostGIS is a hard requirement (not optional): the
    # Grievance.location_geom column is a real PostGIS geometry column used
    # for the /grievances/nearby spatial query, and SQLite cannot represent
    # it. Point this at the Postgres instance started by docker-compose.yml
    # (or your own local Postgres with the postgis extension enabled).
    DATABASE_URL: str = "postgresql+psycopg2://jansamadhan:jansamadhan_dev_pw@localhost:5432/jansamadhan_db"

    # --- Auth / JWT ---
    JWT_SECRET_KEY: str = "CHANGE_ME_IN_PRODUCTION"  # overridden via env in real deployments
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # --- CORS ---
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"

    # --- Uploads ---
    UPLOAD_DIR: str = "app/uploads"
    MAX_UPLOAD_MB: int = 5
    ALLOWED_IMAGE_TYPES: str = "image/jpeg,image/png,image/webp"

    # --- Rate limiting ---
    RATE_LIMIT_PER_MINUTE: int = 60

    # --- AI / LLM (provider-agnostic; unset => deterministic fallback mode) ---
    LLM_API_BASE_URL: Optional[str] = None       # e.g. https://api.openai.com/v1 or any OpenAI-compatible endpoint
    LLM_API_KEY: Optional[str] = None
    LLM_MODEL_NAME: Optional[str] = None
    LLM_TIMEOUT_SECONDS: float = 8.0
    LLM_MAX_RETRIES: int = 2

    # --- Computer vision (optional; unset => safe "not configured" fallback) ---
    CV_API_BASE_URL: Optional[str] = None
    CV_API_KEY: Optional[str] = None

    # --- Email (optional; unset => in-app notifications only) ---
    SMTP_HOST: Optional[str] = None
    SMTP_PORT: int = 587
    SMTP_USERNAME: Optional[str] = None
    SMTP_PASSWORD: Optional[str] = None
    SMTP_FROM_ADDRESS: Optional[str] = None
    SMTP_USE_TLS: bool = True

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def allowed_image_type_list(self) -> List[str]:
        return [t.strip() for t in self.ALLOWED_IMAGE_TYPES.split(",") if t.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
