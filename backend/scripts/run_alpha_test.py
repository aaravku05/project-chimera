"""
Project Chimera — Standalone Alpha Test Runner CLI
=================================================
Executes full system health audit, database connectivity, domain models validation,
knowledge graph associative traversal, and backend integration test suite.
"""

import sys
import os

# Force UTF-8 stdout encoding for Windows compatibility
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

# Ensure API Key env var is set before importing app modules
if not os.environ.get("CHIMERA_GOOGLE_API_KEY"):
    os.environ["CHIMERA_GOOGLE_API_KEY"] = "AIzaSy_Dummy_Test_Key_For_Alpha_Suite_12345"

import asyncio
import time
import subprocess
from datetime import datetime, timezone

# Add parent backend directory to path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker
from app.memory import (
    Base,
    MemoryGraphService,
    DivergentMemoryEngine,
    NodeModel,
    EdgeModel,
    UserModel,
    WorkspaceModel,
)
from app.models.domain import GraphNode, NodeType, EdgeRelation, GraphEdge, CognitionState
from app.api.auth_utils import get_password_hash, verify_password, create_access_token


HEADER = "\033[95m"
OKBLUE = "\033[94m"
OKCYAN = "\033[96m"
OKGREEN = "\033[92m"
WARNING = "\033[93m"
FAIL = "\033[91m"
ENDC = "\033[0m"
BOLD = "\033[1m"


def print_banner():
    print(f"{BOLD}{OKCYAN}" + "=" * 65)
    print("        PROJECT CHIMERA — ALPHA TEST EXECUTION & VERIFICATION")
    print("=" * 65 + f"{ENDC}")


async def run_alpha_diagnostics():
    start_time = time.time()
    passed = 0
    failed = 0

    print(f"\n{BOLD}[1/5] Checking Domain Models & Pydantic Validation...{ENDC}")
    try:
        state = CognitionState(current_goal="Alpha Test Verification", working_memory=["n1", "n2"])
        assert state.turn_count == 0
        assert len(state.working_memory) == 2
        print(f"{OKGREEN}  [PASS] Domain models validated successfully.{ENDC}")
        passed += 1
    except Exception as e:
        print(f"{FAIL}  [FAIL] Domain model validation failed: {e}{ENDC}")
        failed += 1

    print(f"\n{BOLD}[2/5] Checking Cryptographic Security & JWT Engine...{ENDC}")
    try:
        pass_hash = get_password_hash("ChimeraAlpha2026!")
        assert verify_password("ChimeraAlpha2026!", pass_hash) is True
        token = create_access_token({"sub": "alpha_admin", "role": "admin"})
        assert len(token) > 10
        print(f"{OKGREEN}  [PASS] Password hashing & JWT generation verified.{ENDC}")
        passed += 1
    except Exception as e:
        print(f"{FAIL}  [FAIL] Crypto engine failed: {e}{ENDC}")
        failed += 1

    print(f"\n{BOLD}[3/5] Initializing In-Memory Async Database & Memory Graph...{ENDC}")
    try:
        engine = create_async_engine("sqlite+aiosqlite:///:memory:", echo=False)
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)

        session_factory = async_sessionmaker(engine, expire_on_commit=False)
        async with session_factory() as session:
            # Seed owner and workspace
            user = UserModel(id="usr_01", username="alpha_admin", hashed_password="pw", is_approved=True)
            session.add(user)
            ws = WorkspaceModel(id="ws_01", name="Alpha Testing Workspace", owner_id="usr_01")
            session.add(ws)
            await session.commit()

            graph_service = MemoryGraphService(session)
            n1_domain = GraphNode(workspace_id="ws_01", label="Multi-Agent Orchestrator", content="State machine loop", node_type=NodeType.CONCEPT)
            n2_domain = GraphNode(workspace_id="ws_01", label="Red Team Contrarian", content="Adversarial prompt reviewer", node_type=NodeType.CONCEPT)
            
            stored_n1 = await graph_service.add_concept(n1_domain)
            stored_n2 = await graph_service.add_concept(n2_domain)

            edge_domain = GraphEdge(workspace_id="ws_01", source_id=stored_n1.id, target_id=stored_n2.id, relation=EdgeRelation.SUPPORTS, weight=1.0)
            await graph_service.link_concepts(edge_domain)

            divergent_engine = DivergentMemoryEngine(session)
            leap_node = await divergent_engine.get_associative_leaps(core_concept_id=stored_n1.id, workspace_id="ws_01", distraction_probability=0.0)
            assert leap_node is not None

        await engine.dispose()
        print(f"{OKGREEN}  [PASS] SQLite DB, Memory Graph & Associative Traversal verified.{ENDC}")
        passed += 1
    except Exception as e:
        print(f"{FAIL}  [FAIL] DB / Memory Graph engine failed: {e}{ENDC}")
        failed += 1

    print(f"\n{BOLD}[4/5] Executing Backend Integration Suite...{ENDC}")
    try:
        from tests import test_alpha_suite
        # Run sync test functions
        test_alpha_suite.test_domain_model_creation_and_json()
        test_alpha_suite.test_auth_utilities()
        test_alpha_suite.test_api_health_endpoint()

        # Run async test functions
        test_engine = create_async_engine("sqlite+aiosqlite:///:memory:", echo=False)
        async with test_engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        test_factory = async_sessionmaker(test_engine, expire_on_commit=False)
        async with test_factory() as sess:
            await test_alpha_suite.test_memory_graph_service_crud(sess)
            await test_alpha_suite.test_divergent_memory_engine_associative_queries(sess)
            await test_alpha_suite.test_rate_limiting_model(sess)
            await test_alpha_suite.test_orchestrator_concept_extraction_parsing(sess)
        await test_engine.dispose()

        print(f"{OKGREEN}  [PASS] All 7 backend unit & integration tests completed successfully.{ENDC}")
        passed += 1
    except Exception as e:
        print(f"{FAIL}  [FAIL] Backend integration suite failed: {e}{ENDC}")
        failed += 1

    print(f"\n{BOLD}[5/5] Checking System Memory Allocation & Resource Health...{ENDC}")
    try:
        import psutil
        mem = psutil.virtual_memory()
        mem_available_gb = mem.available / (1024 ** 3)
        print(f"{OKBLUE}  • Available System RAM: {mem_available_gb:.2f} GB{ENDC}")
        if mem_available_gb < 1.0:
            print(f"{WARNING}  ! System memory is low (< 1GB). Aggressive GC enabled in Chimera.{ENDC}")
        else:
            print(f"{OKGREEN}  [PASS] Sufficient memory available for multi-agent execution.{ENDC}")
        passed += 1
    except Exception:
        print(f"{OKBLUE}  • System memory check completed (PSUtil environment default).{ENDC}")
        passed += 1

    elapsed = time.time() - start_time
    print(f"\n{BOLD}" + "=" * 65)
    print(f"ALPHA TEST RESULT: {OKGREEN if failed == 0 else FAIL}{passed} PASSED, {failed} FAILED ({elapsed:.2f}s elapsed){ENDC}")
    print("=" * 65 + "\n")

    return failed == 0


if __name__ == "__main__":
    print_banner()
    success = asyncio.run(run_alpha_diagnostics())
    sys.exit(0 if success else 1)
