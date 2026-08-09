from datetime import datetime, timedelta, timezone
from typing import Optional
import jwt
import bcrypt
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from app.config import settings
from app.db.database import get_db
from app.memory import UserModel
from app.models.domain import User

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return bcrypt.checkpw(plain_password.encode('utf-8'), hashed_password.encode('utf-8'))


def get_password_hash(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(minutes=15)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)
    return encoded_jwt


async def get_current_user(
    token: str = Depends(oauth2_scheme),
    session: AsyncSession = Depends(get_db)
) -> User:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm])
        # Support both 'sub' (username, legacy) and 'user_id' (new) claims
        username: str = payload.get("sub")
        user_id: str = payload.get("user_id")
        if username is None and user_id is None:
            print(f"[AUTH_UTILS] Missing claims in token: {payload}")
            raise credentials_exception
    except jwt.InvalidTokenError as e:
        print(f"[AUTH_UTILS] Invalid token error: {e}")
        raise credentials_exception
    
    # Look up by user_id first (new tokens), fall back to username (legacy tokens)
    if user_id:
        result = await session.execute(select(UserModel).filter_by(id=user_id))
    else:
        result = await session.execute(select(UserModel).filter_by(username=username))
    
    user_model = result.scalar_one_or_none()
    if user_model is None:
        print(f"[AUTH_UTILS] User not found: user_id={user_id}, username={username}")
        raise credentials_exception
        
    if user_model.status == "SUSPENDED":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account has been suspended. Please contact administrator."
        )
        
    return user_model.to_domain()

async def get_current_approved_user(current_user: User = Depends(get_current_user)) -> User:
    if not current_user.is_approved:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is pending admin approval."
        )
    return current_user

async def get_current_verified_user(current_user: User = Depends(get_current_approved_user)) -> User:
    """Ensures user has completed phone verification and is ACTIVE."""
    if not current_user.is_phone_verified or current_user.status != "ACTIVE":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="PHONE_VERIFICATION_REQUIRED"
        )
    return current_user

async def get_current_admin_user(current_user: User = Depends(get_current_approved_user)) -> User:
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin privileges required."
        )
    return current_user
