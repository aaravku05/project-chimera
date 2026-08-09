from fastapi import APIRouter, Depends, HTTPException
from typing import List
from pydantic import BaseModel, field_validator
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy import update

import httpx
from app.config import settings
from app.db.database import get_db
from app.memory import UserModel
from app.models.domain import User
from app.api.auth_utils import get_current_admin_user

router = APIRouter(prefix="/api/admin", tags=["admin"])

class RateLimitUpdate(BaseModel):
    rate_limit_rpm: int
    rate_limit_rpd: int

@router.get("/users", response_model=List[User])
async def list_users(
    session: AsyncSession = Depends(get_db),
    admin: User = Depends(get_current_admin_user)
):
    result = await session.execute(select(UserModel))
    return [u.to_domain() for u in result.scalars().all()]

@router.post("/users/{user_id}/approve")
async def approve_user(
    user_id: str,
    session: AsyncSession = Depends(get_db),
    admin: User = Depends(get_current_admin_user)
):
    stmt = update(UserModel).where(UserModel.id == user_id).values(is_approved=True)
    result = await session.execute(stmt)
    if result.rowcount == 0:
        raise HTTPException(status_code=404, detail="User not found")
    await session.commit()
    return {"status": "success", "message": "User approved"}

class StatusUpdate(BaseModel):
    status: str

@router.post("/users/{user_id}/status")
async def update_user_status(
    user_id: str,
    status_data: StatusUpdate,
    session: AsyncSession = Depends(get_db),
    admin: User = Depends(get_current_admin_user)
):
    if status_data.status not in ("PENDING_PHONE_VERIFICATION", "ACTIVE", "SUSPENDED"):
        raise HTTPException(status_code=400, detail="Invalid status value")
        
    stmt = update(UserModel).where(UserModel.id == user_id).values(status=status_data.status)
    result = await session.execute(stmt)
    if result.rowcount == 0:
        raise HTTPException(status_code=404, detail="User not found")
    await session.commit()
    return {"status": "success", "message": f"User status updated to {status_data.status}"}


class PhoneOverrideRequest(BaseModel):
    phone_number: str
    is_phone_verified: bool = True
    status: str = "ACTIVE"

    @field_validator('status')
    @classmethod
    def validate_status(cls, v: str) -> str:
        valid = {"PENDING_PHONE_VERIFICATION", "ACTIVE", "SUSPENDED"}
        if v not in valid:
            raise ValueError(f"Status must be one of: {', '.join(sorted(valid))}")
        return v


@router.post("/users/{user_id}/verify-phone-override")
async def override_user_phone(
    user_id: str,
    data: PhoneOverrideRequest,
    session: AsyncSession = Depends(get_db),
    admin: User = Depends(get_current_admin_user)
):
    """Admin manual override to verify a user's phone number and set account status to ACTIVE."""
    raw_phone = data.phone_number.strip()
    if not raw_phone:
        raw_phone = "+910000000000"
    elif not raw_phone.startswith("+"):
        raw_phone = f"+{raw_phone}"

    stmt = update(UserModel).where(UserModel.id == user_id).values(
        phone_number=raw_phone,
        is_phone_verified=data.is_phone_verified,
        status=data.status
    )
    result = await session.execute(stmt)
    if result.rowcount == 0:
        raise HTTPException(status_code=404, detail="User not found")
    await session.commit()
    return {"status": "success", "message": "Phone number and verification status updated by admin."}


@router.post("/users/{user_id}/limits")
async def update_rate_limits(
    user_id: str,
    limit_data: RateLimitUpdate,
    session: AsyncSession = Depends(get_db),
    admin: User = Depends(get_current_admin_user)
):
    stmt = update(UserModel).where(UserModel.id == user_id).values(
        rate_limit_rpm=limit_data.rate_limit_rpm,
        rate_limit_rpd=limit_data.rate_limit_rpd
    )
    result = await session.execute(stmt)
    if result.rowcount == 0:
        raise HTTPException(status_code=404, detail="User not found")
    await session.commit()
    return {"status": "success", "message": "Rate limits updated"}

@router.delete("/users/{user_id}")
async def delete_user(
    user_id: str,
    session: AsyncSession = Depends(get_db),
    admin: User = Depends(get_current_admin_user)
):
    from sqlalchemy import delete as sa_delete
    from app.memory import (
        WorkspaceModel, WorkspaceMemberModel, ChatSessionModel,
        ChatMessageModel, NodeModel, EdgeModel
    )
    
    # Prevent admin from deleting themselves
    if user_id == admin.id:
        raise HTTPException(status_code=400, detail="Cannot delete your own admin account")
    
    # 0. Delete any verification sessions associated with this user
    from app.memory import VerificationSessionModel, RateLimitRequestModel
    await session.execute(sa_delete(VerificationSessionModel).where(VerificationSessionModel.user_id == user_id))
    
    # QA-1 FIX: Delete rate limit records for this user (prevents orphan rows)
    await session.execute(sa_delete(RateLimitRequestModel).where(RateLimitRequestModel.user_id == user_id))

    # 1. Clean up all sessions and messages created by this user across any workspace
    all_sess_ids_stmt = select(ChatSessionModel.id).where(ChatSessionModel.user_id == user_id)
    all_sess_ids = [row[0] for row in (await session.execute(all_sess_ids_stmt)).all()]
    if all_sess_ids:
        # Delete messages belonging to those sessions
        await session.execute(sa_delete(ChatMessageModel).where(ChatMessageModel.session_id.in_(all_sess_ids)))
        # Delete sessions themselves
        await session.execute(sa_delete(ChatSessionModel).where(ChatSessionModel.id.in_(all_sess_ids)))
    
    # 2. Find all workspaces OWNED by this user
    owned_ws_stmt = select(WorkspaceModel.id).where(WorkspaceModel.owner_id == user_id)
    owned_ws_ids = [row[0] for row in (await session.execute(owned_ws_stmt)).all()]
    
    for ws_id in owned_ws_ids:
        # Delete any other sessions/messages in these workspaces (e.g., created by other members)
        sess_ids_stmt = select(ChatSessionModel.id).where(ChatSessionModel.workspace_id == ws_id)
        sess_ids = [row[0] for row in (await session.execute(sess_ids_stmt)).all()]
        if sess_ids:
            await session.execute(sa_delete(ChatMessageModel).where(ChatMessageModel.session_id.in_(sess_ids)))
            await session.execute(sa_delete(ChatSessionModel).where(ChatSessionModel.id.in_(sess_ids)))
            
        await session.execute(sa_delete(EdgeModel).where(EdgeModel.workspace_id == ws_id))
        await session.execute(sa_delete(NodeModel).where(NodeModel.workspace_id == ws_id))
        await session.execute(sa_delete(WorkspaceMemberModel).where(WorkspaceMemberModel.workspace_id == ws_id))
    
    # Delete owned workspaces
    if owned_ws_ids:
        await session.execute(sa_delete(WorkspaceModel).where(WorkspaceModel.owner_id == user_id))
    
    # 3. Remove user from any workspaces they are a member of (but don't own)
    await session.execute(sa_delete(WorkspaceMemberModel).where(WorkspaceMemberModel.user_id == user_id))
    
    # 4. Delete the user
    stmt = sa_delete(UserModel).where(UserModel.id == user_id)
    result = await session.execute(stmt)
    if result.rowcount == 0:
        raise HTTPException(status_code=404, detail="User not found")
        
    await session.commit()
    return {"status": "success", "message": "User and all associated data deleted"}


# ── WhatsApp Bot Management (Admin Proxy) ──────────────────────────────

class BotPairCodeRequest(BaseModel):
    phone_number: str


@router.get("/bot/status")
async def get_bot_status(admin: User = Depends(get_current_admin_user)):
    """Admin endpoint: Check WhatsApp bot connection and active pairing QR status."""
    sidecar_url = settings.whatsapp_sidecar_url.rstrip("/")
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            res = await client.get(f"{sidecar_url}/status")
            if res.status_code == 200:
                return res.json()
            return {"status": "error", "detail": f"Sidecar HTTP {res.status_code}"}
    except Exception as e:
        return {"status": "disconnected", "detail": str(e)}


@router.post("/bot/pair-code")
async def get_bot_pairing_code(
    data: BotPairCodeRequest,
    admin: User = Depends(get_current_admin_user)
):
    """Admin endpoint: Request an 8-digit WhatsApp pairing code for remote VPS bot pairing."""
    sidecar_url = settings.whatsapp_sidecar_url.rstrip("/")
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            res = await client.post(
                f"{sidecar_url}/pair-code",
                json={"phoneNumber": data.phone_number}
            )
            if res.status_code == 200:
                return res.json()
            raise HTTPException(status_code=res.status_code, detail=res.text)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to connect to sidecar: {e}")


@router.post("/bot/reset-session")
async def reset_bot_session(admin: User = Depends(get_current_admin_user)):
    """Admin endpoint: Reset WhatsApp bot session and force re-pairing."""
    sidecar_url = settings.whatsapp_sidecar_url.rstrip("/")
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            res = await client.post(f"{sidecar_url}/reset-session")
            if res.status_code == 200:
                return res.json()
            raise HTTPException(status_code=res.status_code, detail=res.text)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to connect to sidecar: {e}")

