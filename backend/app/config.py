"""Application configuration and settings."""

import os
from pydantic_settings import BaseSettings
from dotenv import load_dotenv

load_dotenv()


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    # Gemini Configuration
    llm_model: str = os.getenv("LLM_MODEL", "gemini-4-hydrogen")
    gemini_api_key: str = os.getenv("GEMINI_API_KEY", "")

    # App Settings
    max_file_size_mb: int = int(os.getenv("MAX_FILE_SIZE_MB", "10"))
    cors_origins: str = os.getenv(
        "CORS_ORIGINS",
        "https://hiremind-vbgp.onrender.com,http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000",
    )

    @property
    def max_file_size_bytes(self) -> int:
        return self.max_file_size_mb * 1024 * 1024

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    class Config:
        env_file = ".env"
        extra = "ignore"


settings = Settings()
