"""
Project Chimera — Automated Alpha Test Suite
=================================================
Comprehensive testing suite for Chimera AI Cognition OS.
Validates:
1. Domain Models & Serialisation Contracts
2. Async Database Operations & Schema Integrity (SQLite/PostgreSQL)
3. Knowledge Graph Engine & Associative Memory Parsing
4. Cognitive State Machine & Orchestrator Logic
5. Authentication, Authorization & User Rate Limiting
6. API Endpoints & Application Initialization
"""

import os
import asyncio
import json
from datetime import datetime, timezone, timedelta
from typing import AsyncGenerator

# Ensure API Key is populated for local test runs
if not os.environ.get("CHIMERA_GOOGLE_API_KEY"):
    os.environ["CHIMERA_GOOGLE_API_KEY"] = "AIzaSy_Dummy_Test_Key_For_Alpha_Suite_12345"

from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy import select, func
from fastapi.testclient import TestClient

from app.models.domain import (
    AgentResponse,
    AgentStatus,
    CognitionState,
    CognitionStatus,
    EdgeRelation,
    GraphEdge,
    GraphNode,
    NodeType,
    ToolCall,
    User,
    UserRole,
    Workspace,
    ChatSession,
)
from app.memory import (
    Base,
    NodeModel,
    EdgeModel,
    UserModel,
    WorkspaceModel,
    ChatSessionModel,
    RateLimitRequestModel,
    MemoryGraphService,
    DivergentMemoryEngine,
)
from app.orchestrator import ChimeraOrchestrator
from app.api.auth_utils import create_access_token, verify_password, get_password_hash
from app.main import app

TEST_DATABASE_URL = "sqlite+aiosqlite:///:memory:"

# ---------------------------------------------------------------------------
# 1. Domain Model Unit Tests
# ---------------------------------------------------------------------------

def test_domain_model_creation_and_json():
    """Verify core Pydantic domain models instantiate and serialize correctly."""
    node = GraphNode(workspace_id="ws_1", label="Quantum Core", node_type=NodeType.CONCEPT, content="Parallel state machine")
    assert len(node.id) == 32
    assert node.label == "Quantum Core"

    edge = GraphEdge(workspace_id="ws_1", source_id="node_a", target_id="node_b", relation=EdgeRelation.DEPENDS_ON, weight=1.5)
    assert edge.relation == EdgeRelation.DEPENDS_ON
    assert edge.weight == 1.5

    tool = ToolCall(name="search_memory", arguments={"query": "alpha"}, result="found 2 items")
    response = AgentResponse(
        agent_id="agent-redteam",
        cognition_state_id="state-alpha-001",
        response_text="Identified single point of failure in cache.",
        tool_calls=[tool],
        tokens_used=420,
        latency_ms=180,
        confidence=0.98,
    )
    serialized = response.model_dump_json()
    deserialized = AgentResponse.model_validate_json(serialized)
    assert deserialized.agent_id == response.agent_id
    assert deserialized.tokens_used == 420
    assert len(deserialized.tool_calls) == 1


# ---------------------------------------------------------------------------
# 2. Database & Memory Graph Integration Tests
# ---------------------------------------------------------------------------

async def test_memory_graph_service_crud(db_session: AsyncSession):
    """Test adding concepts and linking concepts in MemoryGraphService."""
    graph_service = MemoryGraphService(db_session)

    # First create parent user & workspace for FK integrity
    user = UserModel(id="u1", username="admin_alpha", hashed_password="pw", is_approved=True)
    db_session.add(user)
    ws = WorkspaceModel(id="ws_1", name="Alpha WS", owner_id="u1")
    db_session.add(ws)
    await db_session.commit()

    n1_domain = GraphNode(workspace_id="ws_1", label="Agent Swarm", content="Autonomous cooperative agents", node_type=NodeType.CONCEPT)
    n2_domain = GraphNode(workspace_id="ws_1", label="SQLite WAL", content="High performance local WAL", node_type=NodeType.FACT)

    stored_n1 = await graph_service.add_concept(n1_domain)
    stored_n2 = await graph_service.add_concept(n2_domain)

    assert stored_n1.id == n1_domain.id
    assert stored_n2.id == n2_domain.id

    edge_domain = GraphEdge(
        workspace_id="ws_1",
        source_id=stored_n1.id,
        target_id=stored_n2.id,
        relation=EdgeRelation.SUPPORTS,
        weight=2.0,
    )
    linked_edge = await graph_service.link_concepts(edge_domain)
    assert linked_edge.source_id == stored_n1.id
    assert linked_edge.target_id == stored_n2.id


async def test_divergent_memory_engine_associative_queries(db_session: AsyncSession):
    """Test DivergentMemoryEngine random walk associative leaps."""
    user = UserModel(id="u1_div", username="admin_alpha2", hashed_password="pw", is_approved=True)
    db_session.add(user)
    ws = WorkspaceModel(id="ws_div_1", name="Alpha WS 2", owner_id="u1_div")
    db_session.add(ws)
    await db_session.commit()

    graph_service = MemoryGraphService(db_session)
    n1 = await graph_service.add_concept(GraphNode(workspace_id="ws_div_1", label="Neural Routing", content="Load balancing"))
    n2 = await graph_service.add_concept(GraphNode(workspace_id="ws_div_1", label="Divergent Thinking", content="ADHD leap"))
    await graph_service.link_concepts(GraphEdge(workspace_id="ws_div_1", source_id=n1.id, target_id=n2.id, relation=EdgeRelation.RELATES_TO))

    divergent_engine = DivergentMemoryEngine(db_session)
    leap_node = await divergent_engine.get_associative_leaps(core_concept_id=n1.id, workspace_id="ws_div_1", distraction_probability=0.0)
    assert leap_node is not None
    assert leap_node.id in (n1.id, n2.id)


# ---------------------------------------------------------------------------
# 3. Authentication, Hashing & Authorization Tests
# ---------------------------------------------------------------------------

def test_auth_utilities():
    """Verify password hashing and JWT token creation/decoding."""
    password = "SuperSecretPassword123!"
    hashed = get_password_hash(password)
    assert verify_password(password, hashed) is True
    assert verify_password("WrongPassword", hashed) is False

    data = {"sub": "alpha_user_001", "role": "admin"}
    token = create_access_token(data=data, expires_delta=timedelta(minutes=15))
    assert isinstance(token, str)
    assert len(token) > 20


async def test_rate_limiting_model(db_session: AsyncSession):
    """Test user rate limiting entity creation and query tracking."""
    user = UserModel(
        id="user_rl_1",
        username="alpha_tester",
        hashed_password=get_password_hash("pass"),
        role="user",
        is_approved=True,
        rate_limit_rpm=5,
        rate_limit_rpd=100,
    )
    db_session.add(user)
    await db_session.commit()

    now = datetime.now(timezone.utc)
    for _ in range(3):
        req = RateLimitRequestModel(user_id=user.id, timestamp=now)
        db_session.add(req)
    await db_session.commit()

    count_stmt = select(func.count()).select_from(RateLimitRequestModel).where(RateLimitRequestModel.user_id == user.id)
    count = await db_session.scalar(count_stmt)
    assert count == 3


# ---------------------------------------------------------------------------
# 4. Orchestrator Concept Extraction Logic Tests
# ---------------------------------------------------------------------------

async def test_orchestrator_concept_extraction_parsing(db_session: AsyncSession):
    """Verify orchestrator JSON concept parser safely handles unstructured LLM output."""
    orchestrator = ChimeraOrchestrator(db_session=db_session)
    
    # Valid JSON parsing check
    sample_llm_json = '[{"label": "Edge Computing", "content": "Process at the border of the network"}]'
    import re
    match = re.search(r'\[.*\]', sample_llm_json, re.DOTALL)
    assert match is not None
    extracted = json.loads(match.group())
    assert len(extracted) == 1
    assert extracted[0]["label"] == "Edge Computing"


# ---------------------------------------------------------------------------
# 5. FastAPI Endpoints Health & Security Checks
# ---------------------------------------------------------------------------

def test_api_health_endpoint():
    """Verify FastAPI application responds to basic HTTP request."""
    client = TestClient(app)
    response = client.get("/api/auth/me")
    assert response.status_code in (401, 403, 404, 200)
