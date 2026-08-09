"""
Chimera Configuration
=====================
Centralised settings loaded from environment variables / .env file.
All memory-sensitive defaults are tuned for 8 GB RAM systems.
Supports both SQLite (local dev) and PostgreSQL (Supabase production).
"""

import secrets
import logging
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

    # ── Tier Limits ────────────────────────────────────────────────────
    TIER_LIMITS: dict = {
        "free": {"rpd": 3, "rpm": 1, "max_nodes": 0, "agents": 2},
        "welcome": {"rpd": 30, "rpm": 2, "max_nodes": 75, "agents": 4},
        "pro": {"rpd": 150, "rpm": 5, "max_nodes": 500, "agents": 4},
        "ultra": {"rpd": 999999, "rpm": 15, "max_nodes": -1, "agents": 4}
    }

    # ── Database ───────────────────────────────────────────────────────
    # Local dev: sqlite+aiosqlite:///./chimera.db
    # Docker VPS Production: postgresql+asyncpg://user:pass@postgres:5432/db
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

    # ── Frontend & Backend Domain URLs ────────────────────────────────
    frontend_url: str = Field(
        default="http://localhost:5173",
        description="Frontend origin URL for CORS and email links.",
    )
    backend_url: str = Field(
        default="http://localhost:8000",
        description="Backend API base URL for generating absolute link URLs.",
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
    agent_delay_seconds: float = Field(
        default=1.5,
        ge=0.0,
        le=10.0,
        description="Artificial delay between pipeline stages to avoid API rate limits. Set to 0 to disable.",
    )

    # ── Authentication ─────────────────────────────────────────────────
    jwt_secret_key: str = Field(
        default_factory=lambda: secrets.token_hex(32),
        description="Secret key to sign JWTs. Set CHIMERA_JWT_SECRET_KEY in production!",
    )
    jwt_algorithm: str = Field(default="HS256")
    jwt_access_token_expire_minutes: int = Field(default=60 * 24 * 7)  # 1 week

    # ── Zoho Mail SMTP ─────────────────────────────────────────────────
    zoho_smtp_host: str = Field(default="smtp.zoho.com", description="Zoho SMTP server hostname.")
    zoho_smtp_port: int = Field(default=465, description="Zoho SMTP port (465 for SSL, 587 for TLS).")
    zoho_smtp_user: Optional[str] = Field(default=None, description="Zoho SMTP username (email address).")
    zoho_smtp_password: Optional[str] = Field(default=None, description="Zoho SMTP app password.")
    zoho_from_email: Optional[str] = Field(default=None, description="From address for outgoing emails.")

    # ── Firebase Admin SDK ─────────────────────────────────────────────
    firebase_service_account_path: Optional[str] = Field(
        default=None,
        description="Path to Firebase service account JSON file.",
    )

    # ── WhatsApp Bot Sidecar ───────────────────────────────────────────
    whatsapp_bot_number: Optional[str] = Field(
        default=None,
        description="WhatsApp bot phone number (with country code, e.g., 919876543210).",
    )
    whatsapp_sidecar_url: str = Field(
        default="http://localhost:3001",
        description="URL of the Node.js WhatsApp sidecar service.",
    )
    sidecar_shared_secret: str = Field(
        default_factory=lambda: secrets.token_hex(32),
        description="Shared secret for authenticating internal sidecar-to-backend API calls. "
                    "Set CHIMERA_SIDECAR_SHARED_SECRET in both backend .env and sidecar .env.",
    )

    # ── Paths ──────────────────────────────────────────────────────────
    project_root: Path = Field(default_factory=lambda: Path(__file__).resolve().parent.parent)

    model_config = {
        "env_prefix": "CHIMERA_",
        "env_file": ".env",
        "env_file_encoding": "utf-8",
        "extra": "ignore",
    }


# Singleton
settings = Settings()

# Warn if JWT secret was auto-generated (not set in .env)
_config_logger = logging.getLogger(__name__)
if "CHIMERA_JWT_SECRET_KEY" not in __import__("os").environ:
    _config_logger.warning(
        "[Chimera] CHIMERA_JWT_SECRET_KEY not set — using auto-generated secret. "
        "All tokens will be invalidated on server restart. Set it in .env for production!"
    )
