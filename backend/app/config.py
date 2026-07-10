"""
Chimera Configuration
=====================
Centralised settings loaded from environment variables / .env file.
All memory-sensitive defaults are tuned for 8 GB RAM systems.
Supports both SQLite (local dev) and PostgreSQL (Supabase production).
"""

from pathlib import Path
from typing import Optional

from pydantic import Field
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Application-wide configuration."""

    # ── General ────────────────────────────────────────────────────────
    app_name: str = "Project Chimera"
    debug: bool = False
    log_level: str = "INFO"

    # ── Database ───────────────────────────────────────────────────────
    # Local dev: sqlite+aiosqlite:///./chimera.db
    # Supabase:  postgresql+asyncpg://user:pass@host:port/db
    database_url: str = Field(
        default="sqlite+aiosqlite:///./chimera.db",
        description="Database connection string (SQLite or PostgreSQL).",
    )

    # ── Supabase (optional, for production) ────────────────────────────
    supabase_url: Optional[str] = Field(default=None, description="Supabase project URL.")
    supabase_key: Optional[str] = Field(default=None, description="Supabase anon/service key.")

    # ── Google AI (Gemini) ─────────────────────────────────────────────
    google_api_key: Optional[str] = Field(default=None, description="Google AI Studio API key.")
    gemini_model: str = Field(default="gemini-flash-latest", description="Default Gemini model name.")
    gemini_max_output_tokens: int = Field(default=8192, description="Max output tokens per call.")
    gemini_temperature: float = Field(default=0.7, ge=0.0, le=2.0)

    # ── Frontend / CORS ────────────────────────────────────────────────
    frontend_url: str = Field(
        default="http://localhost:5173",
        description="Frontend origin URL for CORS (Vercel domain in production).",
    )

    # ── Memory / GC Constraints ────────────────────────────────────────
    max_working_memory_nodes: int = Field(
        default=64,
        description="Hard cap on GraphNode IDs held in working memory.",
    )
    max_reasoning_trace_steps: int = Field(
        default=32,
        description="Max chain-of-thought steps before oldest are GC'd.",
    )
    gc_interval_seconds: int = Field(
        default=30,
        description="How often the garbage collector runs during execution.",
    )
    serial_execution: bool = Field(
        default=True,
        description="Force agents to run serially to protect RAM.",
    )

    # ── Authentication ─────────────────────────────────────────────────
    jwt_secret_key: str = Field(
        default="09d25e094faa6ca2556c818166b7a9563b93f7099f6f0f4caa6cf63b88e8d3e7",
        description="Secret key to sign JWTs (override in production!).",
    )
    jwt_algorithm: str = Field(default="HS256")
    jwt_access_token_expire_minutes: int = Field(default=60 * 24 * 7) # 1 week

    # ── Paths ──────────────────────────────────────────────────────────
    project_root: Path = Field(default_factory=lambda: Path(__file__).resolve().parent.parent)

    model_config = {
        "env_prefix": "CHIMERA_",
        "env_file": ".env",
        "env_file_encoding": "utf-8",
    }


# Singleton
settings = Settings()
