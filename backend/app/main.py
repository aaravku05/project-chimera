from contextlib import asynccontextmanager
from typing import AsyncGenerator
import json
import asyncio
import logging

from fastapi import FastAPI, Depends, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from app.config import settings
from app.db.database import engine, get_db
from app.memory import Base, NodeModel, EdgeModel
from app.orchestrator import ChimeraOrchestrator
from app.models.domain import User
from app.api.auth_utils import get_current_approved_user
from app.api import auth, admin
import time
from collections import defaultdict
from fastapi import HTTPException
from datetime import datetime, timezone

# Simple in-memory RPM tracker: { user_id: [timestamps] }
user_request_times = defaultdict(list)
# RPD tracker: { user_id: { "date": "YYYY-MM-DD", "count": 0 } }
user_daily_counts = defaultdict(lambda: {"date": "", "count": 0})

def enforce_rate_limit(user: User):
    now = time.time()
    today_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    
    # 1. Check RPD (Requests Per Day)
    daily_tracker = user_daily_counts[user.id]
    if daily_tracker["date"] != today_str:
        daily_tracker["date"] = today_str
        daily_tracker["count"] = 0
        
    if daily_tracker["count"] >= user.rate_limit_rpd:
        raise HTTPException(
            status_code=429,
            detail=f"Daily limit exceeded. Maximum {user.rate_limit_rpd} requests per day."
        )
        
    # 2. Check RPM (Requests Per Minute)
    # Filter timestamps older than 60 seconds
    user_request_times[user.id] = [t for t in user_request_times[user.id] if now - t < 60]
    
    if len(user_request_times[user.id]) >= user.rate_limit_rpm:
        raise HTTPException(
            status_code=429, 
            detail=f"Rate limit exceeded. Maximum {user.rate_limit_rpm} requests per minute."
        )
        
    # Register request
    user_request_times[user.id].append(now)
    daily_tracker["count"] += 1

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

# ── CORS (dynamic — supports localhost + Vercel domain) ───────────────
allowed_origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]
# Add the production frontend URL from env if set
if settings.frontend_url and settings.frontend_url not in allowed_origins:
    allowed_origins.append(settings.frontend_url)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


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

# ── Endpoints ─────────────────────────────────────────────────────────

class CognitionRequest(BaseModel):
    prompt: str


@app.post("/api/cognition/stream", tags=["cognition"])
async def cognition_stream(
    req: CognitionRequest,
    request: Request,
    session: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_approved_user)
):
    """
    Kicks off the multi-agent cognition pipeline.
    Streams SSE with multiplexed meta-events and text chunks.
    Handles client disconnection gracefully.
    """
    enforce_rate_limit(user)
    
    orchestrator = ChimeraOrchestrator(db_session=session)

    async def sse_generator() -> AsyncGenerator[str, None]:
        try:
            async for chunk_json in orchestrator.run_pipeline(req.prompt):
                if await request.is_disconnected():
                    break

                data = json.loads(chunk_json)
                if "phase" in data:
                    payload = {"type": "meta", "phase": data["phase"]}
                elif "chunk" in data:
                    payload = {"type": "chunk", "text": data["chunk"]}
                else:
                    payload = data

                yield f"data: {json.dumps(payload)}\n\n"
        except asyncio.CancelledError:
            pass
        except Exception as e:
            import traceback
            error_msg = (
                f"\n\n**BACKEND ERROR:**\n```\n{traceback.format_exc()}\n```\n"
            )
            yield f"data: {json.dumps({'type': 'chunk', 'text': error_msg})}\n\n"

    return StreamingResponse(sse_generator(), media_type="text/event-stream")


@app.get("/api/memory/graph", tags=["memory"])
async def get_memory_graph(
    session: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_approved_user)
):
    """Returns recent nodes and edges for the MindView sidebar."""
    stmt_nodes = select(NodeModel).order_by(NodeModel.created_at.desc()).limit(100)
    result_nodes = await session.execute(stmt_nodes)
    nodes = result_nodes.scalars().all()

    stmt_edges = select(EdgeModel).order_by(EdgeModel.created_at.desc()).limit(100)
    result_edges = await session.execute(stmt_edges)
    edges = result_edges.scalars().all()

    return {
        "nodes": [n.to_domain().model_dump() for n in nodes],
        "edges": [e.to_domain().model_dump() for e in edges],
    }
