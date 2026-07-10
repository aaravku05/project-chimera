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

from sqlalchemy import Column, String, Float, DateTime, ForeignKey, JSON, Enum, Boolean, Integer
from sqlalchemy.orm import declarative_base
from sqlalchemy.sql.expression import func
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from app.models.domain import GraphNode, GraphEdge, NodeType, EdgeRelation, User, UserRole

Base = declarative_base()

class UserModel(Base):
    """SQLAlchemy ORM model for Auth and User management."""
    __tablename__ = "users"
    
    id = Column(String(32), primary_key=True)
    username = Column(String(50), unique=True, nullable=False, index=True)
    hashed_password = Column(String(128), nullable=False)
    role = Column(Enum(UserRole), default=UserRole.USER)
    is_approved = Column(Boolean, default=False)
    rate_limit_rpm = Column(Integer, default=2)
    rate_limit_rpd = Column(Integer, default=50)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    def to_domain(self) -> User:
        return User(
            id=self.id,
            username=self.username,
            role=self.role,
            is_approved=self.is_approved,
            rate_limit_rpm=self.rate_limit_rpm,
            rate_limit_rpd=self.rate_limit_rpd,
            created_at=self.created_at
        )


class NodeModel(Base):
    """SQLAlchemy ORM model for GraphNode."""
    __tablename__ = "nodes"
    
    id = Column(String(32), primary_key=True)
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
    source_id = Column(String(32), ForeignKey("nodes.id"), nullable=False, index=True)
    target_id = Column(String(32), ForeignKey("nodes.id"), nullable=False, index=True)
    relation = Column(Enum(EdgeRelation), default=EdgeRelation.RELATES_TO)
    weight = Column(Float, default=1.0)
    metadata_payload = Column("metadata", JSON, default=dict)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    def to_domain(self) -> GraphEdge:
        return GraphEdge(
            id=self.id,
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

    async def link_concepts(self, edge: GraphEdge) -> GraphEdge:
        """Creates a semantic link (Edge) between two concepts."""
        model = EdgeModel(
            id=edge.id,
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

    async def get_associative_leaps(self, core_concept_id: str, distraction_probability: float = 0.35) -> Optional[GraphNode]:
        """
        Executes a random walk through the SQLite graph.
        
        Args:
            core_concept_id: The ID of the node currently in focus.
            distraction_probability: Chance (0.0 to 1.0) to completely abandon 
                                     the current context and pull a random node.
                                     
        Returns:
            A new GraphNode (concept) to shift attention to, or None if graph is empty.
        """
        if random.random() < distraction_probability:
            # ── Divergent Tangent ──
            # Ignore the core concept entirely; pull a totally random node.
            stmt = select(NodeModel).order_by(func.random()).limit(1)
            result = await self.session.execute(stmt)
            model = result.scalar_one_or_none()
            
            if model:
                return model.to_domain()
            return None
            
        else:
            # ── Associative Leap ──
            # Pick a random edge connected to the core concept (a 1-hop random walk).
            stmt = select(EdgeModel).where(
                (EdgeModel.source_id == core_concept_id) | 
                (EdgeModel.target_id == core_concept_id)
            ).order_by(func.random()).limit(1)
            
            result = await self.session.execute(stmt)
            edge = result.scalar_one_or_none()
            
            if not edge:
                # If no edges exist for this concept, fallback to a random node
                stmt = select(NodeModel).order_by(func.random()).limit(1)
                result = await self.session.execute(stmt)
                fallback_model = result.scalar_one_or_none()
                return fallback_model.to_domain() if fallback_model else None
                
            # Follow the edge to discover the connected concept
            next_node_id = edge.target_id if edge.source_id == core_concept_id else edge.source_id
            
            stmt = select(NodeModel).where(NodeModel.id == next_node_id)
            result = await self.session.execute(stmt)
            model = result.scalar_one_or_none()
            
            return model.to_domain() if model else None
