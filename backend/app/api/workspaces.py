from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from app.db.database import get_db
from app.models.domain import User, Workspace, WorkspaceRole, _new_id
from app.memory import WorkspaceModel, WorkspaceMemberModel, UserModel
from app.api.auth_utils import get_current_user
from pydantic import BaseModel

router = APIRouter(prefix="/api/workspaces", tags=["workspaces"])

class WorkspaceCreate(BaseModel):
    name: str

class MemberInvite(BaseModel):
    username: str

class MemberResponse(BaseModel):
    user_id: str
    username: str
    role: str
    joined_at: str

@router.post("", response_model=Workspace)
async def create_workspace(data: WorkspaceCreate, current_user: User = Depends(get_current_user), session: AsyncSession = Depends(get_db)):
    ws = WorkspaceModel(id=_new_id(), name=data.name, owner_id=current_user.id)
    session.add(ws)
    await session.flush()
    
    member = WorkspaceMemberModel(workspace_id=ws.id, user_id=current_user.id, role=WorkspaceRole.ADMIN)
    session.add(member)
    await session.flush()
    await session.commit()
    return ws.to_domain()

@router.get("", response_model=list[Workspace])
async def list_workspaces(current_user: User = Depends(get_current_user), session: AsyncSession = Depends(get_db)):
    stmt = select(WorkspaceModel).join(WorkspaceMemberModel, WorkspaceModel.id == WorkspaceMemberModel.workspace_id).where(WorkspaceMemberModel.user_id == current_user.id)
    result = await session.execute(stmt)
    return [w.to_domain() for w in result.scalars().all()]

@router.get("/{workspace_id}/members", response_model=list[MemberResponse])
async def list_workspace_members(workspace_id: str, current_user: User = Depends(get_current_user), session: AsyncSession = Depends(get_db)):
    # Verify current user is a member
    stmt = select(WorkspaceMemberModel).where(WorkspaceMemberModel.workspace_id == workspace_id, WorkspaceMemberModel.user_id == current_user.id)
    if not (await session.execute(stmt)).scalar_one_or_none():
        raise HTTPException(status_code=403, detail="Not a member of this workspace")
        
    stmt = select(WorkspaceMemberModel, UserModel).join(UserModel, UserModel.id == WorkspaceMemberModel.user_id).where(WorkspaceMemberModel.workspace_id == workspace_id)
    result = await session.execute(stmt)
    members = []
    for member_model, user_model in result.all():
        members.append({
            "user_id": user_model.id,
            "username": user_model.username,
            "role": member_model.role.value if hasattr(member_model.role, 'value') else str(member_model.role),
            "joined_at": member_model.joined_at.isoformat()
        })
    return members

@router.post("/{workspace_id}/members")
async def invite_member(workspace_id: str, data: MemberInvite, current_user: User = Depends(get_current_user), session: AsyncSession = Depends(get_db)):
    # Verify current user is an admin of this workspace
    stmt = select(WorkspaceMemberModel).where(WorkspaceMemberModel.workspace_id == workspace_id, WorkspaceMemberModel.user_id == current_user.id, WorkspaceMemberModel.role == WorkspaceRole.ADMIN)
    if not (await session.execute(stmt)).scalar_one_or_none():
        raise HTTPException(status_code=403, detail="Only workspace admins can invite members")
        
    # Find user to invite
    stmt = select(UserModel).where(UserModel.username == data.username)
    invitee = (await session.execute(stmt)).scalar_one_or_none()
    if not invitee:
        raise HTTPException(status_code=404, detail="User not found")
        
    # Check if already a member
    stmt = select(WorkspaceMemberModel).where(WorkspaceMemberModel.workspace_id == workspace_id, WorkspaceMemberModel.user_id == invitee.id)
    if (await session.execute(stmt)).scalar_one_or_none():
        raise HTTPException(status_code=400, detail="User is already a member")
        
    # Add member
    new_member = WorkspaceMemberModel(workspace_id=workspace_id, user_id=invitee.id, role=WorkspaceRole.MEMBER)
    session.add(new_member)
    await session.commit()
    return {"status": "success", "message": f"{invitee.username} has been added."}

@router.delete("/{workspace_id}")
async def delete_workspace(workspace_id: str, current_user: User = Depends(get_current_user), session: AsyncSession = Depends(get_db)):
    from sqlalchemy import delete as sa_delete
    from app.memory import NodeModel, EdgeModel, ChatSessionModel, ChatMessageModel
    
    # Verify current user is owner of the workspace
    stmt = select(WorkspaceModel).where(WorkspaceModel.id == workspace_id, WorkspaceModel.owner_id == current_user.id)
    ws = (await session.execute(stmt)).scalar_one_or_none()
    if not ws:
        raise HTTPException(status_code=403, detail="Only the workspace owner can delete the workspace")
    
    # Manual cascade delete in correct order (child -> parent)
    # 1. Delete all chat messages from sessions in this workspace
    session_ids_stmt = select(ChatSessionModel.id).where(ChatSessionModel.workspace_id == workspace_id)
    session_ids = [row[0] for row in (await session.execute(session_ids_stmt)).all()]
    if session_ids:
        await session.execute(sa_delete(ChatMessageModel).where(ChatMessageModel.session_id.in_(session_ids)))
    
    # 2. Delete edges (before nodes due to FK)
    await session.execute(sa_delete(EdgeModel).where(EdgeModel.workspace_id == workspace_id))
    
    # 3. Delete nodes
    await session.execute(sa_delete(NodeModel).where(NodeModel.workspace_id == workspace_id))
    
    # 4. Delete chat sessions
    await session.execute(sa_delete(ChatSessionModel).where(ChatSessionModel.workspace_id == workspace_id))
    
    # 5. Delete workspace members
    await session.execute(sa_delete(WorkspaceMemberModel).where(WorkspaceMemberModel.workspace_id == workspace_id))
    
    # 6. Delete the workspace itself
    await session.delete(ws)
    await session.commit()
    return {"status": "success", "message": "Workspace deleted."}

@router.delete("/{workspace_id}/members/{user_id}")
async def remove_member(workspace_id: str, user_id: str, current_user: User = Depends(get_current_user), session: AsyncSession = Depends(get_db)):
    # Verify current user is an admin of this workspace OR removing themselves
    is_self = current_user.id == user_id
    
    if not is_self:
        stmt = select(WorkspaceMemberModel).where(WorkspaceMemberModel.workspace_id == workspace_id, WorkspaceMemberModel.user_id == current_user.id, WorkspaceMemberModel.role == WorkspaceRole.ADMIN)
        if not (await session.execute(stmt)).scalar_one_or_none():
            raise HTTPException(status_code=403, detail="Only workspace admins can remove other members")
            
    # Find member to remove
    stmt = select(WorkspaceMemberModel).where(WorkspaceMemberModel.workspace_id == workspace_id, WorkspaceMemberModel.user_id == user_id)
    member = (await session.execute(stmt)).scalar_one_or_none()
    if not member:
        raise HTTPException(status_code=404, detail="Member not found")
        
    # Cannot remove the owner (ensure owner_id != user_id)
    ws_stmt = select(WorkspaceModel).where(WorkspaceModel.id == workspace_id)
    ws = (await session.execute(ws_stmt)).scalar_one_or_none()
    if ws and ws.owner_id == user_id:
        raise HTTPException(status_code=400, detail="Cannot remove the owner of the workspace. Delete the workspace instead.")
        
    await session.delete(member)
    await session.commit()
    return {"status": "success", "message": "Member removed."}
