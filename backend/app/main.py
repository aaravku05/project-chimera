from contextlib import asynccontextmanager
from typing import AsyncGenerator
import json
import asyncio
import logging
import os

from fastapi import FastAPI, Depends, Request, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse, FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from app.config import settings
from app.db.database import engine, get_db
from app.memory import Base, NodeModel, EdgeModel, MemoryGraphService
from app.orchestrator import ChimeraOrchestrator
from app.models.domain import User
from app.api.auth_utils import get_current_approved_user, get_current_verified_user
from app.api import auth, admin, workspaces, sessions
import time
from collections import defaultdict
from datetime import datetime, timezone

from datetime import timedelta
from sqlalchemy import func, delete

async def enforce_rate_limit(user: User, session: AsyncSession):
    from app.memory import RateLimitRequestModel
    
    now = datetime.now(timezone.utc)
    one_minute_ago = now - timedelta(minutes=1)
    start_of_day = now.replace(hour=0, minute=0, second=0, microsecond=0)
    
    # 1. Check RPD (Requests Per Day)
    rpd_stmt = select(func.count()).select_from(RateLimitRequestModel).where(
        RateLimitRequestModel.user_id == user.id,
        RateLimitRequestModel.timestamp >= start_of_day
    )
    rpd_count = await session.scalar(rpd_stmt) or 0
    
    if rpd_count >= user.rate_limit_rpd:
        raise HTTPException(
            status_code=429,
            detail=f"Daily limit exceeded. Maximum {user.rate_limit_rpd} requests per day."
        )
        
    # 2. Check RPM (Requests Per Minute)
    rpm_stmt = select(func.count()).select_from(RateLimitRequestModel).where(
        RateLimitRequestModel.user_id == user.id,
        RateLimitRequestModel.timestamp >= one_minute_ago
    )
    rpm_count = await session.scalar(rpm_stmt) or 0
    
    if rpm_count >= user.rate_limit_rpm:
        raise HTTPException(
            status_code=429, 
            detail=f"Rate limit exceeded. Maximum {user.rate_limit_rpm} requests per minute."
        )
        
    # 3. Register request
    new_request = RateLimitRequestModel(user_id=user.id, timestamp=now)
    session.add(new_request)
    
    # 4. Cleanup old records
    twenty_four_hours_ago = now - timedelta(hours=24)
    await session.execute(delete(RateLimitRequestModel).where(
        RateLimitRequestModel.user_id == user.id,
        RateLimitRequestModel.timestamp < twenty_four_hours_ago
    ))
    
    # Don't commit here, it might interrupt transactions. Just flush or let the calling endpoint commit if necessary.
    await session.flush()

logging.basicConfig(level=settings.log_level)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup / shutdown lifecycle hook."""
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    logger.info("[Chimera] Database tables initialized.")
    yield


app = FastAPI(
    title=settings.app_name,
    version="0.2.0",
    description="AI Cognition Operating System — REST API",
    lifespan=lifespan,
)

# ── CORS (dynamic — supports localhost, custom domain, and ngrok tunnels) ──
allowed_origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]
if settings.frontend_url:
    clean_frontend = settings.frontend_url.rstrip("/")
    if clean_frontend not in allowed_origins:
        allowed_origins.append(clean_frontend)

# SEC-3 FIX: Never use allow_origins=["*"] with allow_credentials=True.
# In debug mode, add common dev origins instead of wildcard.
if settings.debug:
    for port in [3000, 3001, 5174, 8080]:
        for host in ["http://localhost", "http://127.0.0.1"]:
            origin = f"{host}:{port}"
            if origin not in allowed_origins:
                allowed_origins.append(origin)

# Only allow ngrok regex in debug mode
cors_kwargs = {
    "allow_origins": allowed_origins,
    "allow_credentials": True,
    "allow_methods": ["*"],
    "allow_headers": ["*"],
}
if settings.debug:
    cors_kwargs["allow_origin_regex"] = r"https?://.*\.ngrok-free\.app"

app.add_middleware(CORSMiddleware, **cors_kwargs)


# ── Health Check ──────────────────────────────────────────────────────
@app.get("/health", tags=["system"])
async def health_check():
    return {
        "status": "ok",
        "service": settings.app_name,
        "version": "0.2.0",
        "serial_execution": settings.serial_execution,
    }

app.include_router(auth.router)
app.include_router(admin.router)
app.include_router(workspaces.router)
app.include_router(sessions.router)

async def auto_name_session(session_id: str, prompt: str, engine):
    try:
        from app.agents import _call_with_retry, FLASH_MODEL
        from google.genai import types
        from app.memory import ChatSessionModel
        from sqlalchemy.ext.asyncio import AsyncSession
        
        title = await _call_with_retry(
            model=FLASH_MODEL,
            contents=f"Generate a very short 2-4 word title summarizing this user prompt (no quotes): {prompt[:200]}",
            config=types.GenerateContentConfig(temperature=0.3)
        )
        title = title.strip().replace('"', '').replace("Title:", "").strip()
        
        async with AsyncSession(engine) as db:
            stmt = select(ChatSessionModel).where(ChatSessionModel.id == session_id)
            chat = (await db.execute(stmt)).scalar_one_or_none()
            if chat:
                chat.title = title[:100]
                await db.commit()
    except Exception as e:
        # BUG-4 FIX: Log at ERROR for non-transient failures to aid debugging
        logger.error(f"Auto-name failed for session {session_id}: {e}")

# ── Endpoints ─────────────────────────────────────────────────────────

class CognitionRequest(BaseModel):
    prompt: str = Field(..., min_length=1, max_length=4000)
    session_id: str = Field(...)
    workspace_id: str = Field(...)
    use_global_memory: bool = True
    mode: str = Field(default="auto", description="Execution mode: auto, technical, or creative.")


@app.post("/api/cognition/stream", tags=["cognition"])
async def cognition_stream(
    req: CognitionRequest,
    request: Request,
    session: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_verified_user)
):
    """
    Kicks off the multi-agent cognition pipeline.
    Streams SSE with multiplexed meta-events and text chunks.
    Handles client disconnection gracefully.
    """
    await enforce_rate_limit(user, session)
    
    from app.memory import ChatSessionModel, ChatMessageModel, WorkspaceMemberModel
    from app.models.domain import _new_id
    
    # 1. Verify access
    stmt = select(ChatSessionModel).where(ChatSessionModel.id == req.session_id, ChatSessionModel.workspace_id == req.workspace_id)
    chat = (await session.execute(stmt)).scalar_one_or_none()
    if not chat:
        raise HTTPException(status_code=404, detail="Session not found")
        
    stmt = select(WorkspaceMemberModel).where(WorkspaceMemberModel.workspace_id == req.workspace_id, WorkspaceMemberModel.user_id == user.id)
    if not (await session.execute(stmt)).scalar_one_or_none():
        raise HTTPException(status_code=403, detail="Not a member of this workspace")

    # 2. Fetch history
    stmt = select(ChatMessageModel).where(ChatMessageModel.session_id == req.session_id).order_by(ChatMessageModel.created_at.asc())
    msgs = (await session.execute(stmt)).scalars().all()
    history = [{"role": m.role, "content": m.content} for m in msgs]

    # 3. Save user message & trigger auto-name
    user_msg = ChatMessageModel(id=_new_id(), session_id=req.session_id, role="user", content=req.prompt)
    session.add(user_msg)
    await session.commit()
    
    if len(msgs) == 0:
        asyncio.create_task(auto_name_session(req.session_id, req.prompt, engine))
        
    orchestrator = ChimeraOrchestrator(db_session=session, workspace_id=req.workspace_id)

    async def sse_generator() -> AsyncGenerator[str, None]:
        final_synthesis = ""
        current_phase = ""
        try:
            async for chunk_json in orchestrator.run_pipeline(req.prompt, history, req.use_global_memory, mode=req.mode):
                if await request.is_disconnected():
                    break

                data = json.loads(chunk_json)
                if "phase" in data:
                    current_phase = data["phase"]
                    payload = {"type": "meta", "phase": current_phase}
                elif "chunk" in data:
                    if current_phase == "EXECUTIVE_SYNTHESIS" or current_phase == "":
                        final_synthesis += data["chunk"]
                    payload = {"type": "chunk", "text": data["chunk"]}
                else:
                    payload = data

                yield f"data: {json.dumps(payload)}\n\n"
                
            # BUG-3 FIX: Create a dedicated DB session for the final commit,
            # because the FastAPI Depends(get_db) session is closed after the
            # endpoint function returns, and StreamingResponse runs after that.
            if final_synthesis:
                from app.db.database import async_session_factory
                async with async_session_factory() as save_session:
                    ai_msg = ChatMessageModel(id=_new_id(), session_id=req.session_id, role="assistant", content=final_synthesis)
                    save_session.add(ai_msg)
                    await save_session.commit()
                
        except asyncio.CancelledError:
            pass
        except Exception as e:
            import traceback
            logger.error(f"[Chimera Pipeline] Error: {traceback.format_exc()}")
            if isinstance(e, ValueError) and ("[SAFETY_BLOCK]" in str(e) or "[API_ERROR]" in str(e)):
                error_msg = str(e)
            else:
                error_msg = "An error occurred while processing your request. Please try again."
            yield f"data: {json.dumps({'type': 'error', 'text': f'⚠️ {error_msg}'})}\n\n"

    return StreamingResponse(sse_generator(), media_type="text/event-stream")


@app.get("/api/memory/graph", tags=["memory"])
async def get_memory_graph(
    workspace_id: str,
    session: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_verified_user)
):
    """Returns recent nodes and edges for the MindView sidebar for a specific workspace."""
    from app.memory import WorkspaceMemberModel
    
    # Verify access to the workspace
    stmt = select(WorkspaceMemberModel).where(WorkspaceMemberModel.workspace_id == workspace_id, WorkspaceMemberModel.user_id == user.id)
    if not (await session.execute(stmt)).scalar_one_or_none():
        raise HTTPException(status_code=403, detail="Not a member of this workspace")

    stmt_nodes = select(NodeModel).where(NodeModel.workspace_id == workspace_id).order_by(NodeModel.created_at.desc()).limit(100)
    result_nodes = await session.execute(stmt_nodes)
    nodes = result_nodes.scalars().all()

    stmt_edges = select(EdgeModel).where(EdgeModel.workspace_id == workspace_id).order_by(EdgeModel.created_at.desc()).limit(100)
    result_edges = await session.execute(stmt_edges)
    edges = result_edges.scalars().all()

    return {
        "nodes": [n.to_domain().model_dump() for n in nodes],
        "edges": [e.to_domain().model_dump() for e in edges],
    }

@app.delete("/api/memory/graph/{node_id}", tags=["memory"])
async def delete_memory_node(
    node_id: str,
    session: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_verified_user)
):
    """Deletes a node and its connected edges from the memory graph."""
    from app.memory import WorkspaceMemberModel
    
    # 1. Fetch the node to determine its workspace
    stmt_node = select(NodeModel).where(NodeModel.id == node_id)
    node = (await session.execute(stmt_node)).scalar_one_or_none()
    if not node:
        raise HTTPException(status_code=404, detail="Node not found")
        
    # 2. Verify access to the workspace
    stmt_member = select(WorkspaceMemberModel).where(WorkspaceMemberModel.workspace_id == node.workspace_id, WorkspaceMemberModel.user_id == user.id)
    if not (await session.execute(stmt_member)).scalar_one_or_none():
        raise HTTPException(status_code=403, detail="Not a member of the workspace containing this node")

    service = MemoryGraphService(session)
    success = await service.delete_concept(node_id)
    if not success:
        raise HTTPException(status_code=404, detail="Node not found")
    return {"status": "ok"}

# ── Mount Frontend ──────────────────────────────────────────────────
frontend_dist = os.path.join(os.path.dirname(__file__), "../../frontend/dist")

if os.path.isdir(frontend_dist):
    app.mount("/assets", StaticFiles(directory=os.path.join(frontend_dist, "assets")), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    async def serve_frontend(full_path: str):
        file_path = os.path.join(frontend_dist, full_path)
        if os.path.isfile(file_path):
            return FileResponse(file_path)
        return FileResponse(os.path.join(frontend_dist, "index.html"))
