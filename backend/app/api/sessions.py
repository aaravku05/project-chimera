from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from app.db.database import get_db
from app.models.domain import User, ChatSession, ChatMessage, _new_id
from app.memory import ChatSessionModel, ChatMessageModel, WorkspaceMemberModel
from app.api.auth_utils import get_current_user
from pydantic import BaseModel

router = APIRouter(prefix="/api", tags=["sessions"])

class SessionCreate(BaseModel):
    workspace_id: str
    title: str = "New Chat"

class SessionUpdate(BaseModel):
    title: str

@router.post("/workspaces/{workspace_id}/sessions", response_model=ChatSession)
async def create_session(workspace_id: str, data: SessionCreate, current_user: User = Depends(get_current_user), session: AsyncSession = Depends(get_db)):
    # Verify membership
    stmt = select(WorkspaceMemberModel).where(WorkspaceMemberModel.workspace_id == workspace_id, WorkspaceMemberModel.user_id == current_user.id)
    member = (await session.execute(stmt)).scalar_one_or_none()
    if not member:
        raise HTTPException(status_code=403, detail="Not a member of this workspace")
    
    # BUG-10 FIX: Always use the path parameter workspace_id, not the body field
    chat = ChatSessionModel(id=_new_id(), workspace_id=workspace_id, user_id=current_user.id, title=data.title)
    session.add(chat)
    await session.commit()
    return chat.to_domain()

@router.get("/workspaces/{workspace_id}/sessions", response_model=list[ChatSession])
async def list_sessions(workspace_id: str, current_user: User = Depends(get_current_user), session: AsyncSession = Depends(get_db)):
    stmt = select(WorkspaceMemberModel).where(WorkspaceMemberModel.workspace_id == workspace_id, WorkspaceMemberModel.user_id == current_user.id)
    if not (await session.execute(stmt)).scalar_one_or_none():
        raise HTTPException(status_code=403, detail="Not a member")
        
    stmt = select(ChatSessionModel).where(ChatSessionModel.workspace_id == workspace_id).order_by(ChatSessionModel.updated_at.desc())
    result = await session.execute(stmt)
    return [s.to_domain() for s in result.scalars().all()]

@router.get("/sessions/{session_id}/messages", response_model=list[ChatMessage])
async def get_messages(session_id: str, current_user: User = Depends(get_current_user), db_session: AsyncSession = Depends(get_db)):
    # Verify access via session -> workspace -> member
    stmt = select(ChatSessionModel).where(ChatSessionModel.id == session_id)
    chat = (await db_session.execute(stmt)).scalar_one_or_none()
    if not chat:
        raise HTTPException(status_code=404, detail="Session not found")
        
    stmt = select(WorkspaceMemberModel).where(WorkspaceMemberModel.workspace_id == chat.workspace_id, WorkspaceMemberModel.user_id == current_user.id)
    if not (await db_session.execute(stmt)).scalar_one_or_none():
        raise HTTPException(status_code=403, detail="Not a member")
        
    stmt = select(ChatMessageModel).where(ChatMessageModel.session_id == session_id).order_by(ChatMessageModel.created_at.asc())
    result = await db_session.execute(stmt)
    return [m.to_domain() for m in result.scalars().all()]

@router.patch("/sessions/{session_id}", response_model=ChatSession)
async def update_session(session_id: str, data: SessionUpdate, current_user: User = Depends(get_current_user), db_session: AsyncSession = Depends(get_db)):
    stmt = select(ChatSessionModel).where(ChatSessionModel.id == session_id)
    chat = (await db_session.execute(stmt)).scalar_one_or_none()
    if not chat:
        raise HTTPException(status_code=404, detail="Session not found")
        
    stmt = select(WorkspaceMemberModel).where(WorkspaceMemberModel.workspace_id == chat.workspace_id, WorkspaceMemberModel.user_id == current_user.id)
    if not (await db_session.execute(stmt)).scalar_one_or_none():
        raise HTTPException(status_code=403, detail="Not a member")
        
    chat.title = data.title
    await db_session.commit()
    return chat.to_domain()

@router.delete("/sessions/{session_id}")
async def delete_session(session_id: str, current_user: User = Depends(get_current_user), db_session: AsyncSession = Depends(get_db)):
    stmt = select(ChatSessionModel).where(ChatSessionModel.id == session_id)
    chat = (await db_session.execute(stmt)).scalar_one_or_none()
    if not chat:
        raise HTTPException(status_code=404, detail="Session not found")
        
    stmt = select(WorkspaceMemberModel).where(WorkspaceMemberModel.workspace_id == chat.workspace_id, WorkspaceMemberModel.user_id == current_user.id)
    if not (await db_session.execute(stmt)).scalar_one_or_none():
        raise HTTPException(status_code=403, detail="Not a member")
        
    # Delete chat messages
    delete_msgs_stmt = ChatMessageModel.__table__.delete().where(ChatMessageModel.session_id == session_id)
    await db_session.execute(delete_msgs_stmt)
    
    # Delete session
    await db_session.delete(chat)
    await db_session.commit()
    return {"status": "ok"}
