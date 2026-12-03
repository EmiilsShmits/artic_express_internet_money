from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

_BACKEND_ENV = Path(__file__).resolve().parent.parent / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(str(_BACKEND_ENV), ".env", "../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # Keenable
    keenable_api_key: str = ""

    # Verda Inference API
    verda_inference_api_key: str = ""
    verda_inference_base_url: str = "https://inference.verda.com/v1"
    verda_fast_model: str = "deepseek-4-1-flash-1017"
    verda_reasoning_model: str = "kimi-k3-1-pro"
    verda_brain_url: str = ""

    # Anthropic
    anthropic_api_key: str = ""
    anthropic_model: str = "claude-opus-5-5"

    # CREEM
    creem_api_key: str = ""
    creem_api_base: str = "https://test-api.creem.io/v1"
    creem_audit_product_id: str = ""
    creem_subscription_product_id: str = ""
    creem_webhook_secret: str = ""

    # Boat.dev
    boat_api_key: str = ""

    # URLs
    app_base_url: str = "http://localhost:3000"
    api_base_url: str = "http://localhost:8000"


@lru_cache
def get_settings() -> Settings:
    return Settings()
