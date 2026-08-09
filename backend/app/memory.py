"""
Associative Memory & Divergent Engine (Module 1)
=================================================
Implements the core semantic graph using SQLite (via SQLAlchemy).
Includes the `MemoryGraphService` for basic CRUD, and the 
`DivergentMemoryEngine` which uses a random-walk approach to force
creative tangents, abiding by strict 8GB RAM constraints (no heavy vectors).
"""

import random
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import Column, String, Float, DateTime, ForeignKey, JSON, Enum, Boolean, Integer, delete
from sqlalchemy.orm import declarative_base
from sqlalchemy.sql.expression import func
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from app.models.domain import (
    GraphNode, GraphEdge, NodeType, EdgeRelation, User, UserRole, UserStatus,
    WorkspaceRole, Workspace, WorkspaceMember, ChatSession, ChatMessage,
    VerificationSession,
)
from app.config import settings

Base = declarative_base()

class UserModel(Base):
    """SQLAlchemy ORM model for Auth and User management."""
    __tablename__ = "users"
    
    id = Column(String(32), primary_key=True)
    username = Column(String(50), unique=True, nullable=False, index=True)
    hashed_password = Column(String(128), nullable=True)  # Nullable for Google-only users
    role = Column(Enum(UserRole), default=UserRole.USER)
    is_approved = Column(Boolean, default=True)
    rate_limit_rpm = Column(Integer, default=2)
    rate_limit_rpd = Column(Integer, default=5)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    # ── New MFA / Auth fields ──────────────────────────────────────────
    email = Column(String(255), unique=True, nullable=True, index=True)
    is_email_verified = Column(Boolean, default=False)
    google_uid = Column(String(128), unique=True, nullable=True)
    phone_number = Column(String(20), unique=True, nullable=True, index=True)  # UNIQUE constraint
    is_phone_verified = Column(Boolean, default=False)
    status = Column(String(40), default="ACTIVE")  # Existing users grandfathered as ACTIVE
    plan_tier = Column(String(20), default="free")
    custom_rate_limits = Column(JSON, nullable=True)
    updated_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc)
    )

    def to_domain(self) -> User:
        now = datetime.now(timezone.utc)
        return User(
            id=self.id,
            username=self.username,
            email=self.email,
            role=self.role if self.role is not None else UserRole.USER,
            is_approved=self.is_approved if self.is_approved is not None else False,
            is_email_verified=self.is_email_verified if self.is_email_verified is not None else False,
            google_uid=self.google_uid,
            phone_number=self.phone_number,
            is_phone_verified=self.is_phone_verified if self.is_phone_verified is not None else False,
            status=self.status or UserStatus.ACTIVE,
            plan_tier=self.plan_tier or "free",
            custom_rate_limits=self.custom_rate_limits,
            rate_limit_rpm=self.rate_limit_rpm if self.rate_limit_rpm is not None else 2,
            rate_limit_rpd=self.rate_limit_rpd if self.rate_limit_rpd is not None else settings.TIER_LIMITS["free"]["rpd"],
            created_at=self.created_at or now,
            updated_at=self.updated_at or self.created_at or now,
        )


class VerificationSessionModel(Base):
    """SQLAlchemy ORM model for WhatsApp QR phone verification sessions."""
    __tablename__ = "verification_sessions"

    id = Column(String(32), primary_key=True)
    session_id = Column(String(64), unique=True, nullable=False, index=True)  # Full token (EMAIL-xxx, VERIFY-xxx, RESET-xxx)
    user_id = Column(String(32), ForeignKey("users.id"), nullable=False, index=True)
    expires_at = Column(DateTime(timezone=True), nullable=False)

    def to_domain(self) -> VerificationSession:
        return VerificationSession(
            id=self.id,
            session_id=self.session_id,
            user_id=self.user_id,
            expires_at=self.expires_at,
        )


class RateLimitRequestModel(Base):
    """SQLAlchemy ORM model for tracking API request timestamps for rate limiting."""
    __tablename__ = "rate_limit_requests"
    
    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(String(32), ForeignKey("users.id"), nullable=False, index=True)
    timestamp = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), index=True)


class WorkspaceModel(Base):
    __tablename__ = "workspaces"
    id = Column(String(32), primary_key=True)
    name = Column(String(100), nullable=False)
    owner_id = Column(String(32), ForeignKey("users.id"), nullable=False, index=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    def to_domain(self) -> Workspace:
        return Workspace(id=self.id, name=self.name, owner_id=self.owner_id, created_at=self.created_at)


class WorkspaceMemberModel(Base):
    __tablename__ = "workspace_members"
    workspace_id = Column(String(32), ForeignKey("workspaces.id"), primary_key=True)
    user_id = Column(String(32), ForeignKey("users.id"), primary_key=True)
    role = Column(Enum(WorkspaceRole), default=WorkspaceRole.MEMBER)
    joined_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    def to_domain(self) -> WorkspaceMember:
        return WorkspaceMember(workspace_id=self.workspace_id, user_id=self.user_id, role=self.role, joined_at=self.joined_at)


class ChatSessionModel(Base):
    __tablename__ = "chat_sessions"
    id = Column(String(32), primary_key=True)
    workspace_id = Column(String(32), ForeignKey("workspaces.id"), nullable=False, index=True)
    user_id = Column(String(32), ForeignKey("users.id"), nullable=False, index=True)
    title = Column(String(255), default="New Chat")
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    updated_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc)
    )

    def to_domain(self) -> ChatSession:
        return ChatSession(
            id=self.id, workspace_id=self.workspace_id, user_id=self.user_id, 
            title=self.title, created_at=self.created_at, updated_at=self.updated_at
        )


class ChatMessageModel(Base):
    __tablename__ = "chat_messages"
    id = Column(String(32), primary_key=True)
    session_id = Column(String(32), ForeignKey("chat_sessions.id"), nullable=False, index=True)
    role = Column(String(50), nullable=False)
    content = Column(String, nullable=False)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    def to_domain(self) -> ChatMessage:
        return ChatMessage(
            id=self.id, session_id=self.session_id, role=self.role, 
            content=self.content, created_at=self.created_at
        )


class NodeModel(Base):
    """SQLAlchemy ORM model for GraphNode."""
    __tablename__ = "nodes"
    
    id = Column(String(32), primary_key=True)
    workspace_id = Column(String(32), ForeignKey("workspaces.id"), nullable=False, index=True)
    label = Column(String(256), nullable=False)
    node_type = Column(Enum(NodeType), default=NodeType.CONCEPT)
    content = Column(String, default="")
    metadata_payload = Column("metadata", JSON, default=dict)
    embedding_ref = Column(String, nullable=True)
    weight = Column(Float, default=1.0)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    updated_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc)
    )

    def to_domain(self) -> GraphNode:
        return GraphNode(
            id=self.id,
            workspace_id=self.workspace_id,
            label=self.label,
            node_type=self.node_type,
            content=self.content,
            metadata=self.metadata_payload or {},
            embedding_ref=self.embedding_ref,
            weight=self.weight,
            created_at=self.created_at,
            updated_at=self.updated_at
        )


class EdgeModel(Base):
    """SQLAlchemy ORM model for GraphEdge."""
    __tablename__ = "edges"
    
    id = Column(String(32), primary_key=True)
    workspace_id = Column(String(32), ForeignKey("workspaces.id"), nullable=False, index=True)
    source_id = Column(String(32), ForeignKey("nodes.id"), nullable=False, index=True)
    target_id = Column(String(32), ForeignKey("nodes.id"), nullable=False, index=True)
    relation = Column(Enum(EdgeRelation), default=EdgeRelation.RELATES_TO)
    weight = Column(Float, default=1.0)
    metadata_payload = Column("metadata", JSON, default=dict)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    def to_domain(self) -> GraphEdge:
        return GraphEdge(
            id=self.id,
            workspace_id=self.workspace_id,
            source_id=self.source_id,
            target_id=self.target_id,
            relation=self.relation,
            weight=self.weight,
            metadata=self.metadata_payload or {},
            created_at=self.created_at
        )


class MemoryGraphService:
    """Service to handle core structural additions to the Semantic Graph."""
    
    def __init__(self, session: AsyncSession):
        self.session = session

    async def add_concept(self, node: GraphNode) -> GraphNode:
        """Stores a new concept (Node) in the SQLite graph."""
        model = NodeModel(
            id=node.id,
            workspace_id=node.workspace_id,
            label=node.label,
            node_type=node.node_type,
            content=node.content,
            metadata_payload=node.metadata,
            embedding_ref=node.embedding_ref,
            weight=node.weight,
            created_at=node.created_at,
            updated_at=node.updated_at
        )
        self.session.add(model)
        await self.session.commit()
        return node

    async def delete_concept(self, node_id: str) -> bool:
        """Deletes a concept and any edges referencing it."""
        # Delete edges first to avoid foreign key violations if enforced
        await self.session.execute(delete(EdgeModel).where((EdgeModel.source_id == node_id) | (EdgeModel.target_id == node_id)))
        # Delete the node
        result = await self.session.execute(delete(NodeModel).where(NodeModel.id == node_id))
        await self.session.commit()
        return result.rowcount > 0

    async def link_concepts(self, edge: GraphEdge) -> GraphEdge:
        """Creates a semantic link (Edge) between two concepts."""
        model = EdgeModel(
            id=edge.id,
            workspace_id=edge.workspace_id,
            source_id=edge.source_id,
            target_id=edge.target_id,
            relation=edge.relation,
            weight=edge.weight,
            metadata_payload=edge.metadata,
            created_at=edge.created_at
        )
        self.session.add(model)
        await self.session.commit()
        return edge


class DivergentMemoryEngine:
    """
    The 'ADHD' module of the Cognition OS.
    Forces creative tangents and divergent thinking without relying on heavy vectors.
    """
    
    def __init__(self, session: AsyncSession):
        self.session = session

    async def get_associative_leaps(self, core_concept_id: str, workspace_id: str, distraction_probability: float = 0.35) -> Optional[GraphNode]:
        """
        Executes a random walk through the SQLite graph for a given workspace.
        
        Args:
            core_concept_id: The ID of the node currently in focus.
            workspace_id: The workspace ID to scope the memory graph.
            distraction_probability: Chance (0.0 to 1.0) to completely abandon 
                                     the current context and pull a random node.
                                     
        Returns:
            A new GraphNode (concept) to shift attention to, or None if graph is empty.
        """
        if random.random() < distraction_probability:
            # ── Divergent Tangent ──
            # Ignore the core concept entirely; pull a totally random node.
            count_stmt = select(func.count()).select_from(NodeModel).where(NodeModel.workspace_id == workspace_id)
            count = await self.session.scalar(count_stmt)
            if not count:
                return None
                
            offset = random.randint(0, count - 1)
            stmt = select(NodeModel).where(NodeModel.workspace_id == workspace_id).offset(offset).limit(1)
            result = await self.session.execute(stmt)
            model = result.scalar_one_or_none()
            
            if model:
                return model.to_domain()
            return None
            
        else:
            # ── Associative Leap ──
            # Pick a random edge connected to the core concept (a 1-hop random walk).
            stmt = select(EdgeModel).where(
                EdgeModel.workspace_id == workspace_id,
                (EdgeModel.source_id == core_concept_id) | 
                (EdgeModel.target_id == core_concept_id)
            ).order_by(func.random()).limit(1)
            
            result = await self.session.execute(stmt)
            edge = result.scalar_one_or_none()
            
            if not edge:
                # If no edges exist for this concept, fallback to a random node
                count_stmt = select(func.count()).select_from(NodeModel).where(NodeModel.workspace_id == workspace_id)
                count = await self.session.scalar(count_stmt)
                if not count:
                    return None
                    
                offset = random.randint(0, count - 1)
                stmt = select(NodeModel).where(NodeModel.workspace_id == workspace_id).offset(offset).limit(1)
                result = await self.session.execute(stmt)
                fallback_model = result.scalar_one_or_none()
                return fallback_model.to_domain() if fallback_model else None
                
            # Follow the edge to discover the connected concept
            next_node_id = edge.target_id if edge.source_id == core_concept_id else edge.source_id
            
            stmt = select(NodeModel).where(NodeModel.id == next_node_id)
            result = await self.session.execute(stmt)
            model = result.scalar_one_or_none()
            
            return model.to_domain() if model else None
