"""
Smoke tests for domain models.
Validates that all core Pydantic models can be instantiated,
serialized to JSON, and round-tripped without data loss.
"""

from app.models import (
    AgentResponse,
    CognitionState,
    CognitionStatus,
    GraphEdge,
    GraphNode,
    NodeType,
    EdgeRelation,
    ToolCall,
)


def test_graph_node_defaults():
    node = GraphNode(workspace_id="ws_1", label="Test Concept")
    assert node.label == "Test Concept"
    assert node.node_type == NodeType.CONCEPT
    assert node.weight == 1.0
    assert len(node.id) == 32  # uuid4 hex


def test_graph_node_roundtrip():
    node = GraphNode(workspace_id="ws_1", label="Roundtrip", node_type=NodeType.FACT, content="Some fact.")
    data = node.model_dump_json()
    restored = GraphNode.model_validate_json(data)
    assert restored.label == node.label
    assert restored.content == node.content


def test_graph_edge_defaults():
    edge = GraphEdge(workspace_id="ws_1", source_id="aaa", target_id="bbb")
    assert edge.relation == EdgeRelation.RELATES_TO
    assert edge.weight == 1.0


def test_cognition_state_bounded_memory():
    state = CognitionState(
        current_goal="Build Chimera",
        working_memory=["node_1", "node_2"],
    )
    assert state.status == CognitionStatus.IDLE
    assert len(state.working_memory) == 2
    assert state.turn_count == 0


def test_agent_response_with_tool_calls():
    tool = ToolCall(name="search", arguments={"query": "chimera"}, result="found it")
    resp = AgentResponse(
        agent_id="agent-alpha",
        cognition_state_id="state-001",
        response_text="Here is the answer.",
        tool_calls=[tool],
        tokens_used=150,
        latency_ms=320,
        confidence=0.92,
    )
    assert resp.tool_calls[0].name == "search"
    assert resp.tokens_used == 150
    assert resp.confidence == 0.92


def test_agent_response_roundtrip():
    resp = AgentResponse(
        agent_id="agent-beta",
        cognition_state_id="state-002",
        response_text="Test response.",
    )
    data = resp.model_dump_json()
    restored = AgentResponse.model_validate_json(data)
    assert restored.agent_id == resp.agent_id
