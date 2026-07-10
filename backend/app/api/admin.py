from fastapi import APIRouter, Depends, HTTPException
from typing import List
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy import update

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
    from sqlalchemy import delete
    stmt = delete(UserModel).where(UserModel.id == user_id)
    result = await session.execute(stmt)
    if result.rowcount == 0:
        raise HTTPException(status_code=404, detail="User not found")
    await session.commit()
    return {"status": "success", "message": "User deleted"}
