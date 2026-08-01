"""
Project Chimera — Core Domain Models
=====================================
Pydantic models representing the fundamental entities of the
AI Cognition Operating System.

Design constraints:
  - All models must be JSON-serializable for SQLite storage.
  - No heavy embedding vectors stored inline — use external refs.
  - Timestamps use UTC ISO-8601 strings for portability.
"""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from enum import Enum
from typing import Any, Optional

from pydantic import BaseModel, Field, field_validator


# ---------------------------------------------------------------------------
# Enums
# ---------------------------------------------------------------------------

class CognitionStatus(str, Enum):
    """Lifecycle states of a cognition session."""
    IDLE = "idle"
    REASONING = "reasoning"
    EXECUTING = "executing"
    WAITING = "waiting"
    COMPLETED = "completed"
    ERROR = "error"


class NodeType(str, Enum):
    """Categories of knowledge-graph nodes."""
    CONCEPT = "concept"
    FACT = "fact"
    MEMORY = "memory"
    GOAL = "goal"
    TASK = "task"
    OBSERVATION = "observation"
    ARTIFACT = "artifact"


class EdgeRelation(str, Enum):
    """Semantic relationship types between graph nodes."""
    RELATES_TO = "relates_to"
    CAUSES = "causes"
    SUPPORTS = "supports"
    CONTRADICTS = "contradicts"
    DEPENDS_ON = "depends_on"
    DERIVED_FROM = "derived_from"
    PART_OF = "part_of"
    PRECEDES = "precedes"
    INSTANCE_OF = "instance_of"


class AgentStatus(str, Enum):
    """Execution status of an agent response."""
    PENDING = "pending"
    STREAMING = "streaming"
    SUCCESS = "success"
    FAILED = "failed"
    CANCELLED = "cancelled"


class UserRole(str, Enum):
    """Roles for access control."""
    ADMIN = "admin"
    USER = "user"


class UserStatus(str, Enum):
    """Account verification lifecycle states."""
    PENDING_PHONE_VERIFICATION = "PENDING_PHONE_VERIFICATION"
    ACTIVE = "ACTIVE"
    SUSPENDED = "SUSPENDED"


class WorkspaceRole(str, Enum):
    """Roles within a collaborative workspace."""
    ADMIN = "admin"
    MEMBER = "member"


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _new_id() -> str:
    return uuid.uuid4().hex


# ---------------------------------------------------------------------------
# Domain Models
# ---------------------------------------------------------------------------

class GraphNode(BaseModel):
    """
    A single vertex in the knowledge / memory graph.

    Nodes carry typed content and optional metadata.  Embedding vectors
    are **not** stored inline (to avoid RAM bloat) — instead we keep an
    opaque `embedding_ref` that the memory service can resolve lazily.
    """

    id: str = Field(default_factory=_new_id, description="Unique node identifier.")
    workspace_id: str = Field(..., description="ID of the workspace this node belongs to.")
    label: str = Field(..., min_length=1, max_length=256, description="Human-readable label.")
    node_type: NodeType = Field(default=NodeType.CONCEPT, description="Semantic category.")
    content: str = Field(default="", description="Full textual content of this node.")
    metadata: dict[str, Any] = Field(default_factory=dict, description="Arbitrary key-value metadata.")
    embedding_ref: Optional[str] = Field(
        default=None,
        description="Opaque reference to a precomputed embedding (resolved by MemoryService).",
    )
    weight: float = Field(default=1.0, ge=0.0, le=100.0, description="Importance / relevance weight.")
    created_at: datetime = Field(default_factory=_utc_now)
    updated_at: datetime = Field(default_factory=_utc_now)

    model_config = {"from_attributes": True}


class GraphEdge(BaseModel):
    """
    A directed, weighted edge connecting two `GraphNode` vertices.

    Edges encode semantic relationships (e.g. *supports*, *contradicts*)
    and carry an optional metadata payload for provenance tracking.
    """

    id: str = Field(default_factory=_new_id, description="Unique edge identifier.")
    workspace_id: str = Field(..., description="ID of the workspace this edge belongs to.")
    source_id: str = Field(..., description="ID of the source GraphNode.")
    target_id: str = Field(..., description="ID of the target GraphNode.")
    relation: EdgeRelation = Field(default=EdgeRelation.RELATES_TO, description="Semantic relation type.")
    weight: float = Field(default=1.0, ge=0.0, le=100.0, description="Strength of the relationship.")
    metadata: dict[str, Any] = Field(default_factory=dict, description="Provenance and extra context.")
    created_at: datetime = Field(default_factory=_utc_now)

    model_config = {"from_attributes": True}


class CognitionState(BaseModel):
    """
    Snapshot of the system's cognitive state at a point in time.

    This is the central "register file" of the cognition engine:
    it tracks the active goal, working-memory window, accumulated
    reasoning trace, and the current execution status.

    Working memory is kept as a **bounded list** of node IDs to
    avoid unbounded RAM growth during long sessions.
    """

    id: str = Field(default_factory=_new_id, description="Unique state identifier.")
    session_id: str = Field(default_factory=_new_id, description="Parent session identifier.")
    status: CognitionStatus = Field(default=CognitionStatus.IDLE, description="Current lifecycle status.")
    current_goal: Optional[str] = Field(default=None, description="Natural-language description of the active goal.")
    active_context: str = Field(
        default="",
        description="Compressed context string fed to the LLM on the next turn.",
    )
    working_memory: list[str] = Field(
        default_factory=list,
        max_length=64,
        description="Bounded list of GraphNode IDs currently in working memory.",
    )
    reasoning_trace: list[str] = Field(
        default_factory=list,
        description="Ordered chain-of-thought steps accumulated so far.",
    )
    turn_count: int = Field(default=0, ge=0, description="Number of LLM turns executed in this state.")
    token_budget_remaining: int = Field(
        default=1_000_000,
        ge=0,
        description="Estimated remaining token budget for the session.",
    )
    metadata: dict[str, Any] = Field(default_factory=dict)
    created_at: datetime = Field(default_factory=_utc_now)
    updated_at: datetime = Field(default_factory=_utc_now)

    model_config = {"from_attributes": True}


class ToolCall(BaseModel):
    """A single tool invocation recorded inside an AgentResponse."""

    name: str = Field(..., description="Tool / function name.")
    arguments: dict[str, Any] = Field(default_factory=dict, description="Arguments passed to the tool.")
    result: Optional[str] = Field(default=None, description="Serialized result, if available.")


class AgentResponse(BaseModel):
    """
    The output of a single agent execution cycle.

    Captures the generated text, any tool calls, performance metrics,
    and a link back to the `CognitionState` that triggered it.
    Token and latency tracking is critical for staying within the
    resource budget on constrained hardware.
    """

    id: str = Field(default_factory=_new_id, description="Unique response identifier.")
    agent_id: str = Field(..., description="Identifier of the agent that produced this response.")
    cognition_state_id: str = Field(
        ...,
        description="ID of the CognitionState that was active when this response was generated.",
    )
    status: AgentStatus = Field(default=AgentStatus.PENDING, description="Execution status.")
    response_text: str = Field(default="", description="The agent's natural-language output.")
    reasoning_trace: list[str] = Field(
        default_factory=list,
        description="Internal chain-of-thought steps (if exposed by the model).",
    )
    tool_calls: list[ToolCall] = Field(
        default_factory=list,
        description="Ordered list of tool invocations made during this response.",
    )
    confidence: float = Field(
        default=0.0,
        ge=0.0,
        le=1.0,
        description="Self-assessed confidence score (0–1).",
    )
    tokens_used: int = Field(default=0, ge=0, description="Total tokens consumed (prompt + completion).")
    latency_ms: int = Field(default=0, ge=0, description="Wall-clock execution time in milliseconds.")
    error_message: Optional[str] = Field(default=None, description="Error details if status is FAILED.")
    created_at: datetime = Field(default_factory=_utc_now)

    model_config = {"from_attributes": True}


class User(BaseModel):
    """
    Core User entity for authentication and rate limiting.
    """
    id: str = Field(default_factory=_new_id)
    username: str = Field(..., min_length=3, max_length=50)
    email: Optional[str] = Field(default=None, description="User email address (unique).")
    role: UserRole = Field(default=UserRole.USER)
    is_approved: bool = Field(default=True)
    is_email_verified: bool = Field(default=False)
    google_uid: Optional[str] = Field(default=None, description="Firebase Google UID.")
    phone_number: Optional[str] = Field(default=None, description="Verified phone number (unique).")
    is_phone_verified: bool = Field(default=False)
    status: UserStatus = Field(default=UserStatus.PENDING_PHONE_VERIFICATION)
    plan_tier: str = Field(default="free", description="Subscription plan tier.")
    custom_rate_limits: Optional[dict] = Field(default=None, description="Admin-managed custom rate limits.")
    rate_limit_rpm: int = Field(default=2, ge=0)
    rate_limit_rpd: int = Field(default=5, ge=0)
    created_at: datetime = Field(default_factory=_utc_now)
    updated_at: datetime = Field(default_factory=_utc_now)

    model_config = {"from_attributes": True}


class UserCreate(BaseModel):
    username: str = Field(..., min_length=3, max_length=50)
    password: str = Field(
        ..., min_length=8, max_length=128,
        description="Must be 8+ characters with at least one letter and one number.",
    )

    @field_validator('password')
    @classmethod
    def validate_password(cls, v: str) -> str:
        if not any(char.isalpha() for char in v):
            raise ValueError('Password must contain at least one letter')
        if not any(char.isdigit() for char in v):
            raise ValueError('Password must contain at least one number')
        return v


class UserCreateEmail(BaseModel):
    """Registration model for email-based sign-up."""
    email: str = Field(..., min_length=5, max_length=255, description="User email address.")
    password: str = Field(
        ..., min_length=8, max_length=128,
        description="Must be 8+ characters with at least one letter and one number.",
    )
    display_name: Optional[str] = Field(
        default=None, min_length=1, max_length=100,
        description="User's display name.",
    )
    username: Optional[str] = Field(
        default=None, min_length=3, max_length=50,
        description="Optional username. Defaults to email prefix.",
    )

    @field_validator('password')
    @classmethod
    def validate_password(cls, v: str) -> str:
        if not any(char.isalpha() for char in v):
            raise ValueError('Password must contain at least one letter')
        if not any(char.isdigit() for char in v):
            raise ValueError('Password must contain at least one number')
        return v


class VerificationSession(BaseModel):
    """
    Represents a pending WhatsApp QR phone verification session.
    Sessions expire after 10 minutes.
    """
    id: str = Field(default_factory=_new_id)
    session_id: str = Field(..., description="Session code in format VERIFY-XXXXXX.")
    user_id: str = Field(..., description="Foreign key to User.id.")
    expires_at: datetime = Field(..., description="Session expiration timestamp (10-minute TTL).")

    model_config = {"from_attributes": True}


class Token(BaseModel):
    access_token: str
    token_type: str


class Workspace(BaseModel):
    id: str = Field(default_factory=_new_id)
    name: str = Field(..., min_length=1, max_length=100)
    owner_id: str = Field(...)
    created_at: datetime = Field(default_factory=_utc_now)
    model_config = {"from_attributes": True}


class WorkspaceMember(BaseModel):
    workspace_id: str = Field(...)
    user_id: str = Field(...)
    role: WorkspaceRole = Field(default=WorkspaceRole.MEMBER)
    joined_at: datetime = Field(default_factory=_utc_now)
    model_config = {"from_attributes": True}


class ChatSession(BaseModel):
    id: str = Field(default_factory=_new_id)
    workspace_id: str = Field(...)
    user_id: str = Field(...)
    title: str = Field(default="New Chat")
    created_at: datetime = Field(default_factory=_utc_now)
    updated_at: datetime = Field(default_factory=_utc_now)
    model_config = {"from_attributes": True}


class ChatMessage(BaseModel):
    id: str = Field(default_factory=_new_id)
    session_id: str = Field(...)
    role: str = Field(...)  # "user" or "assistant"
    content: str = Field(...)
    created_at: datetime = Field(default_factory=_utc_now)
    model_config = {"from_attributes": True}
