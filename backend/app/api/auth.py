from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from datetime import timedelta

from app.config import settings
from app.db.database import get_db
from app.memory import UserModel, WorkspaceModel, WorkspaceMemberModel
from app.models.domain import UserCreate, User, _new_id, UserRole, WorkspaceRole
from app.api.auth_utils import verify_password, get_password_hash, create_access_token, get_current_user

router = APIRouter(prefix="/api/auth", tags=["auth"])

@router.post("/register", response_model=User)
async def register(user_data: UserCreate, session: AsyncSession = Depends(get_db)):
    result = await session.execute(select(UserModel).filter_by(username=user_data.username))
    existing = result.scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=400, detail="Username already registered")
        
    new_user = UserModel(
        id=_new_id(),
        username=user_data.username,
        hashed_password=get_password_hash(user_data.password),
        role=UserRole.USER,
        is_approved=False,
        rate_limit_rpm=2
    )
    session.add(new_user)
    await session.flush()
    
    # Auto-create a default personal workspace
    ws = WorkspaceModel(id=_new_id(), name=f"{user_data.username}'s Workspace", owner_id=new_user.id)
    session.add(ws)
    await session.flush()
    
    member = WorkspaceMemberModel(workspace_id=ws.id, user_id=new_user.id, role=WorkspaceRole.ADMIN)
    session.add(member)
    await session.flush()
    
    await session.commit()
    return new_user.to_domain()

@router.post("/login")
async def login(form_data: OAuth2PasswordRequestForm = Depends(), session: AsyncSession = Depends(get_db)):
    result = await session.execute(select(UserModel).filter_by(username=form_data.username))
    user = result.scalar_one_or_none()
    if not user or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
        
    access_token = create_access_token(
        data={"sub": user.username},
        expires_delta=timedelta(minutes=settings.jwt_access_token_expire_minutes)
    )
    return {"access_token": access_token, "token_type": "bearer"}

@router.get("/me", response_model=User)
async def read_users_me(current_user: User = Depends(get_current_user)):
    return current_user
