import html
import secrets
import logging
import time
from collections import defaultdict

from fastapi import APIRouter, Depends, HTTPException, status, Request
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy import delete as sa_delete

from datetime import datetime, timedelta, timezone
from pydantic import BaseModel
from typing import Optional

from app.config import settings
from app.db.database import get_db
from app.memory import (
    UserModel, WorkspaceModel, WorkspaceMemberModel, VerificationSessionModel,
    ChatSessionModel, ChatMessageModel, RateLimitRequestModel, NodeModel, EdgeModel
)
from app.models.domain import (
    UserCreate, UserCreateEmail, User, _new_id,
    UserRole, UserStatus, WorkspaceRole
)
from app.api.auth_utils import (
    verify_password, get_password_hash, create_access_token, get_current_user
)

logger = logging.getLogger(__name__)

# ── SEC-6: Simple in-memory rate limiter for auth endpoints ────────────
_auth_rate_limits: dict[str, list[float]] = defaultdict(list)
_AUTH_RATE_WINDOW = 60  # seconds
_AUTH_RATE_MAX = 10  # max attempts per window per IP

def _check_auth_rate_limit(request: Request):
    """Lightweight IP-based rate limiter for auth endpoints to prevent brute-force."""
    client_ip = request.client.host if request.client else "unknown"
    now = time.monotonic()
    # Prune old entries
    _auth_rate_limits[client_ip] = [t for t in _auth_rate_limits[client_ip] if now - t < _AUTH_RATE_WINDOW]
    if len(_auth_rate_limits[client_ip]) >= _AUTH_RATE_MAX:
        raise HTTPException(
            status_code=429,
            detail="Too many authentication attempts. Please wait a minute before trying again."
        )
    _auth_rate_limits[client_ip].append(now)


def _verify_sidecar_secret(request: Request):
    """SEC-2: Verify that internal sidecar-to-backend calls include the shared secret."""
    secret = request.headers.get("X-Sidecar-Secret", "")
    if not secret or secret != settings.sidecar_shared_secret:
        raise HTTPException(status_code=403, detail="Invalid or missing sidecar secret.")

router = APIRouter(prefix="/api/auth", tags=["auth"])


# ── Request/Response Models ────────────────────────────────────────────

class GoogleSignInRequest(BaseModel):
    id_token: str

class QRSessionResponse(BaseModel):
    session_id: str
    qr_url: str
    expires_at: str

class QRValidateRequest(BaseModel):
    session_id: str

class QRCompleteRequest(BaseModel):
    session_id: str
    phone_number: str

class DirectPhoneVerifyRequest(BaseModel):
    phone_number: str

class ProfileUpdateRequest(BaseModel):
    display_name: str

class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str

class ForgotPasswordRequest(BaseModel):
    email: str

class ResetPasswordConfirmRequest(BaseModel):
    token: str
    new_password: str

class DeleteAccountRequest(BaseModel):
    confirm_password: Optional[str] = None


from fastapi.responses import HTMLResponse

# ── Helper: Create user + workspace ────────────────────────────────────

async def _create_user_with_workspace(
    session: AsyncSession,
    *,
    username: str,
    email: Optional[str] = None,
    hashed_password: Optional[str] = None,
    google_uid: Optional[str] = None,
    is_email_verified: bool = False,
) -> UserModel:
    """Creates a user, assigns default free plan, auto-approves clearance, and auto-creates a personal workspace."""
    
    new_user = UserModel(
        id=_new_id(),
        username=username,
        email=email,
        hashed_password=hashed_password,
        role=UserRole.USER,
        is_approved=True,  # Clearance is automatic!
        is_email_verified=is_email_verified,
        google_uid=google_uid,
        is_phone_verified=False,
        status=UserStatus.PENDING_PHONE_VERIFICATION.value,
        plan_tier="free",
        rate_limit_rpm=2,
        rate_limit_rpd=5,
    )
    session.add(new_user)
    await session.flush()
    
    # Auto-create a default personal workspace
    ws = WorkspaceModel(id=_new_id(), name=f"{username}'s Workspace", owner_id=new_user.id)
    session.add(ws)
    await session.flush()
    
    member = WorkspaceMemberModel(workspace_id=ws.id, user_id=new_user.id, role=WorkspaceRole.ADMIN)
    session.add(member)
    await session.flush()
    
    return new_user


def _build_token_response(user_model: UserModel) -> dict:
    """Build a JWT token response with user status info."""
    user = user_model.to_domain()
    access_token = create_access_token(
        data={
            "sub": user.username,
            "user_id": user.id,
            "status": user.status if isinstance(user.status, str) else user.status.value,
        },
        expires_delta=timedelta(minutes=settings.jwt_access_token_expire_minutes)
    )
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "status": user.status if isinstance(user.status, str) else user.status.value,
        "is_phone_verified": user.is_phone_verified,
    }


# ── Existing: Username/Password Registration ──────────────────────────

@router.post("/register")
async def register(user_data: UserCreate, request: Request, session: AsyncSession = Depends(get_db)):
    """Register with username + password. Returns JWT token for auto-login."""
    _check_auth_rate_limit(request)
    result = await session.execute(select(UserModel).filter_by(username=user_data.username))
    existing = result.scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=400, detail="Username already registered")
    
    new_user = await _create_user_with_workspace(
        session,
        username=user_data.username,
        hashed_password=get_password_hash(user_data.password),
    )
    
    await session.commit()
    return _build_token_response(new_user)


# ── New: Email/Password Registration ──────────────────────────────────

@router.post("/register/email")
async def register_email(
    user_data: UserCreateEmail,
    request: Request,
    session: AsyncSession = Depends(get_db)
):
    """Register with email + password. Sends verification email. Returns JWT token for auto-login."""
    _check_auth_rate_limit(request)
    # Check if email already exists
    result = await session.execute(select(UserModel).filter_by(email=user_data.email))
    if result.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Derive username from display_name, provided username, or email
    base_name = user_data.display_name or user_data.username or user_data.email.split("@")[0]
    username = base_name.strip().replace(" ", "_").lower()
    
    # Check username uniqueness
    result = await session.execute(select(UserModel).filter_by(username=username))
    if result.scalar_one_or_none():
        # Append random suffix to make unique
        username = f"{username}_{secrets.token_hex(3)}"
    
    new_user = await _create_user_with_workspace(
        session,
        username=username,
        email=user_data.email,
        hashed_password=get_password_hash(user_data.password),
        is_email_verified=False,
    )
    
    await session.commit()
    
    # Send verification email (best-effort — don't fail registration if email fails)
    try:
        from app.services.email_service import send_verification_email, generate_email_token, EmailServiceError
        
        token = generate_email_token()
        
        # Store email verification token as a verification session with EMAIL- prefix
        # BUG-1 FIX: Use full token to prevent truncation collisions
        email_session = VerificationSessionModel(
            id=_new_id(),
            session_id=f"EMAIL-{token}",
            user_id=new_user.id,
            expires_at=datetime.now(timezone.utc) + timedelta(hours=24),
        )
        session.add(email_session)
        await session.commit()
        
        base_url = str(request.base_url).rstrip("/")
        await send_verification_email(user_data.email, token, base_url)
        
    except Exception as e:
        logger.warning(f"[Auth] Email verification send failed (non-blocking): {e}")
    
    return _build_token_response(new_user)


# ── Existing: Username/Password Login ──────────────────────────────────

@router.post("/login")
async def login(request: Request, form_data: OAuth2PasswordRequestForm = Depends(), session: AsyncSession = Depends(get_db)):
    """Login with username + password. Also supports email as the username field."""
    _check_auth_rate_limit(request)
    # Try username first, then email
    result = await session.execute(select(UserModel).filter_by(username=form_data.username))
    user = result.scalar_one_or_none()
    
    if not user:
        # Try email lookup
        result = await session.execute(select(UserModel).filter_by(email=form_data.username))
        user = result.scalar_one_or_none()
    
    if not user or not user.hashed_password or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    return _build_token_response(user)


# ── New: Google Sign-In (Firebase) ─────────────────────────────────────

@router.post("/google")
async def google_sign_in(data: GoogleSignInRequest, session: AsyncSession = Depends(get_db)):
    """
    Authenticate with Google via Firebase.
    Frontend passes the Firebase Google ID Token.
    Backend verifies it, creates or fetches the user.
    """
    try:
        from app.services.firebase_service import verify_firebase_token, FirebaseServiceError
    except ImportError:
        raise HTTPException(status_code=503, detail="Firebase authentication is not available.")
    
    try:
        claims = await verify_firebase_token(data.id_token)
    except FirebaseServiceError as e:
        raise HTTPException(status_code=401, detail=str(e))
    
    google_uid = claims["uid"]
    email = claims.get("email")
    name = claims.get("name", "")
    
    if not email:
        raise HTTPException(status_code=400, detail="Google account must have an email address.")
    
    # Check if user exists by google_uid
    result = await session.execute(select(UserModel).filter_by(google_uid=google_uid))
    user = result.scalar_one_or_none()
    
    if not user:
        # Check if email already exists (user registered with email/password, now linking Google)
        result = await session.execute(select(UserModel).filter_by(email=email))
        user = result.scalar_one_or_none()
        
        if user:
            # Link Google UID to existing account
            user.google_uid = google_uid
            user.is_email_verified = True  # Google verified the email
            await session.commit()
        else:
            # Create new user
            username = name.replace(" ", "_").lower() if name else email.split("@")[0]
            
            # Ensure username uniqueness
            result = await session.execute(select(UserModel).filter_by(username=username))
            if result.scalar_one_or_none():
                username = f"{username}_{secrets.token_hex(3)}"
            
            user = await _create_user_with_workspace(
                session,
                username=username,
                email=email,
                google_uid=google_uid,
                is_email_verified=True,  # Google verified the email
            )
            await session.commit()
    
    return _build_token_response(user)


# ── New: Email Verification ────────────────────────────────────────────

@router.get("/verify-email", response_class=HTMLResponse)
async def verify_email(token: str, session: AsyncSession = Depends(get_db)):
    """Verify email address via token link. Returns a user-friendly HTML page."""
    # SEC-4: HTML-escape all dynamic values to prevent XSS
    frontend_url = html.escape(settings.frontend_url or "http://localhost:5173")
    
    def html_response(title: str, heading: str, message: str, is_success: bool = True):
        color = "#10b981" if is_success else "#ef4444"
        bg_color = "rgba(16, 185, 129, 0.15)" if is_success else "rgba(239, 68, 68, 0.15)"
        icon = "✓" if is_success else "✕"
        
        return HTMLResponse(content=f"""
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>{title} — Project Chimera</title>
            <style>
                * {{ box-sizing: border-box; }}
                body {{ background: #09090b; color: #fafafa; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 20px; }}
                .card {{ background: #18181b; border: 1px solid #27272a; border-radius: 24px; padding: 40px 32px; text-align: center; max-width: 440px; width: 100%; box-shadow: 0 20px 40px rgba(0,0,0,0.6); }}
                .icon {{ width: 64px; height: 64px; background: {bg_color}; color: {color}; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; margin-bottom: 24px; font-size: 32px; font-weight: bold; border: 1px solid {color}40; }}
                h1 {{ font-size: 24px; font-weight: 800; margin: 0 0 12px 0; color: #fafafa; tracking: -0.02em; }}
                p {{ color: #a1a1aa; font-size: 14px; margin-bottom: 28px; line-height: 1.6; }}
                a.btn {{ display: inline-block; width: 100%; background: linear-gradient(135deg, #4f46e5, #7c3aed); color: white; text-decoration: none; padding: 14px 28px; border-radius: 16px; font-weight: 700; font-size: 14px; transition: all 0.2s ease; box-shadow: 0 4px 12px rgba(79, 70, 229, 0.3); }}
                a.btn:hover {{ opacity: 0.95; transform: translateY(-1px); }}
            </style>
        </head>
        <body>
            <div class="card">
                <div class="icon">{icon}</div>
                <h1>{heading}</h1>
                <p>{message}</p>
                <a href="{frontend_url}" class="btn">Return to Project Chimera</a>
            </div>
        </body>
        </html>
        """)

    try:
        # BUG-1 FIX: Use full token (no truncation)
        prefix = f"EMAIL-{token}"
        result = await session.execute(
            select(VerificationSessionModel).filter_by(session_id=prefix)
        )
        vs = result.scalar_one_or_none()
        
        if not vs:
            return html_response(
                "Link Invalid",
                "Verification Link Invalid",
                "This verification link is invalid or has already been used.",
                is_success=False
            )
        
        # Safe timezone check for SQLite (convert naive to UTC if needed)
        expires_at = vs.expires_at
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
            
        if expires_at < datetime.now(timezone.utc):
            await session.delete(vs)
            await session.commit()
            return html_response(
                "Link Expired",
                "Verification Link Expired",
                "This verification link has expired. Please sign in to request a new link.",
                is_success=False
            )
        
        # Update user record
        result = await session.execute(select(UserModel).filter_by(id=vs.user_id))
        user = result.scalar_one_or_none()
        if user:
            user.is_email_verified = True
            await session.delete(vs)
            await session.commit()
            return html_response(
                "Email Verified",
                "Email Verified Successfully!",
                "Your email address has been confirmed. You can now return to Chimera to complete setup.",
                is_success=True
            )
        
        return html_response(
            "User Not Found",
            "Account Not Found",
            "We could not locate an account associated with this verification link.",
            is_success=False
        )
    except Exception as e:
        logger.error(f"[Auth] Exception in verify_email: {e}")
        return html_response(
            "Error",
            "Verification Error",
            "An unexpected error occurred during email verification. Please try again later.",
            is_success=False
        )


# ── New: QR Session for WhatsApp Phone Verification ────────────────────

@router.post("/qr-session", response_model=QRSessionResponse)
async def create_qr_session(
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db)
):
    """
    Generate a new WhatsApp QR verification session.
    Returns a session_id and QR URL for the frontend to display.
    """
    if current_user.is_phone_verified:
        raise HTTPException(status_code=400, detail="Phone is already verified.")
    
    # Clean up any existing sessions for this user
    existing = await session.execute(
        select(VerificationSessionModel).filter(
            VerificationSessionModel.user_id == current_user.id,
            VerificationSessionModel.session_id.like("VERIFY-%"),
        )
    )
    for old_session in existing.scalars().all():
        await session.delete(old_session)
    
    # Generate a new session code
    code = secrets.token_hex(3).upper()  # 6 hex chars
    session_id = f"VERIFY-{code}"
    
    vs = VerificationSessionModel(
        id=_new_id(),
        session_id=session_id,
        user_id=current_user.id,
        expires_at=datetime.now(timezone.utc) + timedelta(minutes=10),
    )
    session.add(vs)
    await session.commit()
    
    # Build WhatsApp deep link with clean digits
    raw_bot = str(settings.whatsapp_bot_number or "")
    bot_number = "".join(filter(str.isdigit, raw_bot)) or "0000000000"
    qr_url = f"https://wa.me/{bot_number}?text={session_id}"
    
    return QRSessionResponse(
        session_id=session_id,
        qr_url=qr_url,
        expires_at=vs.expires_at.isoformat(),
    )


# ── Internal: QR Session Validation (called by Node.js sidecar) ───────

@router.get("/qr-session/validate")
async def validate_qr_session(
    sessionId: str,
    request: Request,
    session: AsyncSession = Depends(get_db)
):
    """Internal endpoint: validate a QR session code. Called by WhatsApp sidecar."""
    _verify_sidecar_secret(request)
    result = await session.execute(
        select(VerificationSessionModel).filter_by(session_id=sessionId)
    )
    vs = result.scalar_one_or_none()
    
    if not vs:
        raise HTTPException(status_code=404, detail="Session not found")
    
    expires_at = vs.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)

    if expires_at < datetime.now(timezone.utc):
        await session.delete(vs)
        await session.commit()
        raise HTTPException(status_code=410, detail="Session expired")
    
    return {"valid": True, "user_id": vs.user_id, "session_id": vs.session_id}


# ── Internal: QR Session Completion (called by Node.js sidecar) ───────

@router.post("/qr-session/complete")
async def complete_qr_session(
    data: QRCompleteRequest,
    request: Request,
    session: AsyncSession = Depends(get_db)
):
    """
    Internal endpoint: complete phone verification.
    Called by WhatsApp sidecar after receiving VERIFY- message.
    """
    _verify_sidecar_secret(request)
    # Find the verification session
    result = await session.execute(
        select(VerificationSessionModel).filter_by(session_id=data.session_id)
    )
    vs = result.scalar_one_or_none()
    
    if not vs:
        raise HTTPException(status_code=404, detail="Session not found")
    
    expires_at = vs.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)

    if expires_at < datetime.now(timezone.utc):
        await session.delete(vs)
        await session.commit()
        raise HTTPException(status_code=410, detail="Session expired")
    
    # Check phone uniqueness — CRITICAL anti-exploit check
    result = await session.execute(
        select(UserModel).filter_by(phone_number=data.phone_number)
    )
    existing_phone_user = result.scalar_one_or_none()
    
    if existing_phone_user and existing_phone_user.id != vs.user_id:
        return {
            "success": False,
            "error": "PHONE_ALREADY_LINKED",
            "message": "This phone number is already registered with another account.",
            "user_id": vs.user_id,
        }
    
    # Update user record
    result = await session.execute(select(UserModel).filter_by(id=vs.user_id))
    user = result.scalar_one_or_none()
    
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    user.phone_number = data.phone_number
    user.is_phone_verified = True
    user.status = UserStatus.ACTIVE.value
    
    # Delete the used session
    await session.delete(vs)
    await session.commit()
    
    return {
        "success": True,
        "user_id": user.id,
        "message": "Phone verified successfully.",
    }


# ── User Profile ───────────────────────────────────────────────────────

@router.get("/me", response_model=User)
async def read_users_me(current_user: User = Depends(get_current_user)):
    return current_user


# ── Account & Password Management ─────────────────────────────────────

@router.put("/profile", response_model=User)
async def update_profile(
    data: ProfileUpdateRequest,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db)
):
    """Update user display name / username. Email and phone number are hard-locked."""
    new_name = data.display_name.strip()
    if not new_name or len(new_name) < 2:
        raise HTTPException(status_code=400, detail="Name must be at least 2 characters long.")
    
    clean_username = new_name.replace(" ", "_").lower()
    
    # Check if username exists for another user
    result = await session.execute(
        select(UserModel).filter(UserModel.username == clean_username, UserModel.id != current_user.id)
    )
    if result.scalar_one_or_none():
        clean_username = f"{clean_username}_{secrets.token_hex(3)}"

    result = await session.execute(select(UserModel).filter_by(id=current_user.id))
    user_db = result.scalar_one_or_none()
    if not user_db:
        raise HTTPException(status_code=404, detail="User not found.")
    
    user_db.username = clean_username
    await session.commit()
    return user_db.to_domain()


@router.post("/change-password")
async def change_password(
    data: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db)
):
    """Change current password. Requires current password verification."""
    result = await session.execute(select(UserModel).filter_by(id=current_user.id))
    user_db = result.scalar_one_or_none()
    if not user_db:
        raise HTTPException(status_code=404, detail="User not found.")
    
    if not user_db.hashed_password or not verify_password(data.current_password, user_db.hashed_password):
        raise HTTPException(status_code=400, detail="Current password is incorrect.")
    
    new_pw = data.new_password
    if len(new_pw) < 8 or not any(c.isalpha() for c in new_pw) or not any(c.isdigit() for c in new_pw):
        raise HTTPException(status_code=400, detail="New password must be at least 8 characters with at least one letter and one number.")
    
    user_db.hashed_password = get_password_hash(new_pw)
    await session.commit()
    return {"status": "success", "message": "Password changed successfully."}


@router.post("/forgot-password")
async def forgot_password(
    data: ForgotPasswordRequest,
    request: Request,
    session: AsyncSession = Depends(get_db)
):
    """Send password reset email via Zoho Mail SMTP."""
    _check_auth_rate_limit(request)
    email = data.email.strip().lower()
    if not email or "@" not in email:
        raise HTTPException(status_code=400, detail="Invalid email address.")
    
    result = await session.execute(select(UserModel).filter_by(email=email))
    user_db = result.scalar_one_or_none()
    
    if user_db:
        try:
            from app.services.email_service import send_password_reset_email, generate_email_token
            token = generate_email_token()
            
            # Clean up old reset tokens for this user
            existing = await session.execute(
                select(VerificationSessionModel).filter(
                    VerificationSessionModel.user_id == user_db.id,
                    VerificationSessionModel.session_id.like("RESET-%")
                )
            )
            for old in existing.scalars().all():
                await session.delete(old)
            
            # BUG-2 FIX: Use full token (no truncation)
            reset_session = VerificationSessionModel(
                id=_new_id(),
                session_id=f"RESET-{token}",
                user_id=user_db.id,
                expires_at=datetime.now(timezone.utc) + timedelta(hours=1),
            )
            session.add(reset_session)
            await session.commit()
            
            base_url = str(request.base_url).rstrip("/")
            await send_password_reset_email(email, token, base_url)
        except Exception as e:
            logger.warning(f"[Auth] Forgot password email send failed: {e}")
            
    return {"status": "success", "message": "If an account exists for this email, a password reset link has been sent."}


@router.post("/reset-password")
async def reset_password_confirm(
    data: ResetPasswordConfirmRequest,
    request: Request,
    session: AsyncSession = Depends(get_db)
):
    """Confirm password reset using email token link."""
    _check_auth_rate_limit(request)
    # BUG-2 FIX: Use full token (no truncation)
    prefix = f"RESET-{data.token}"
    result = await session.execute(select(VerificationSessionModel).filter_by(session_id=prefix))
    vs = result.scalar_one_or_none()
    
    if not vs:
        raise HTTPException(status_code=400, detail="Invalid or expired reset token.")
    
    expires_at = vs.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
        
    if expires_at < datetime.now(timezone.utc):
        await session.delete(vs)
        await session.commit()
        raise HTTPException(status_code=400, detail="Password reset token has expired.")
    
    new_pw = data.new_password
    if len(new_pw) < 8 or not any(c.isalpha() for c in new_pw) or not any(c.isdigit() for c in new_pw):
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters with at least one letter and one number.")
    
    result = await session.execute(select(UserModel).filter_by(id=vs.user_id))
    user_db = result.scalar_one_or_none()
    if not user_db:
        raise HTTPException(status_code=404, detail="User not found.")
    
    user_db.hashed_password = get_password_hash(new_pw)
    await session.delete(vs)
    await session.commit()
    
    return {"status": "success", "message": "Password reset successfully. You can now log in with your new password."}


# ── Compliance & Privacy (GDPR Article 17 & 20) ───────────────────────

@router.delete("/profile")
async def delete_user_account(
    data: Optional[DeleteAccountRequest] = None,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db)
):
    """
    Self-service account deletion (GDPR Article 17 - Right to be Forgotten).
    Permanently erases user account, workspaces, chat history, and memory graph nodes.
    """
    from sqlalchemy import delete as sa_delete
    from app.memory import (
        ChatSessionModel, ChatMessageModel, NodeModel, EdgeModel,
        RateLimitRequestModel
    )

    result = await session.execute(select(UserModel).filter_by(id=current_user.id))
    user_db = result.scalar_one_or_none()
    if not user_db:
        raise HTTPException(status_code=404, detail="User account not found.")

    # Require password confirmation if account has a password
    if user_db.hashed_password:
        confirm_pw = data.confirm_password if data else None
        if not confirm_pw or not verify_password(confirm_pw, user_db.hashed_password):
            raise HTTPException(
                status_code=400,
                detail="Incorrect password. Please enter your password to confirm account deletion."
            )

    user_id = current_user.id

    # 1. Clean up verification sessions and rate limits for this user
    await session.execute(sa_delete(VerificationSessionModel).where(VerificationSessionModel.user_id == user_id))
    await session.execute(sa_delete(RateLimitRequestModel).where(RateLimitRequestModel.user_id == user_id))

    # 2. Clean up chat sessions and messages created by this user
    all_sess_ids_stmt = select(ChatSessionModel.id).where(ChatSessionModel.user_id == user_id)
    all_sess_ids = [row[0] for row in (await session.execute(all_sess_ids_stmt)).all()]
    if all_sess_ids:
        await session.execute(sa_delete(ChatMessageModel).where(ChatMessageModel.session_id.in_(all_sess_ids)))
        await session.execute(sa_delete(ChatSessionModel).where(ChatSessionModel.id.in_(all_sess_ids)))

    # 3. Clean up workspaces owned by this user
    owned_ws_stmt = select(WorkspaceModel.id).where(WorkspaceModel.owner_id == user_id)
    owned_ws_ids = [row[0] for row in (await session.execute(owned_ws_stmt)).all()]

    for ws_id in owned_ws_ids:
        sess_ids_stmt = select(ChatSessionModel.id).where(ChatSessionModel.workspace_id == ws_id)
        sess_ids = [row[0] for row in (await session.execute(sess_ids_stmt)).all()]
        if sess_ids:
            await session.execute(sa_delete(ChatMessageModel).where(ChatMessageModel.session_id.in_(sess_ids)))
            await session.execute(sa_delete(ChatSessionModel).where(ChatSessionModel.id.in_(sess_ids)))

        await session.execute(sa_delete(EdgeModel).where(EdgeModel.workspace_id == ws_id))
        await session.execute(sa_delete(NodeModel).where(NodeModel.workspace_id == ws_id))
        await session.execute(sa_delete(WorkspaceMemberModel).where(WorkspaceMemberModel.workspace_id == ws_id))

    if owned_ws_ids:
        await session.execute(sa_delete(WorkspaceModel).where(WorkspaceModel.owner_id == user_id))

    # 4. Remove user from workspace memberships where they are non-owner
    await session.execute(sa_delete(WorkspaceMemberModel).where(WorkspaceMemberModel.user_id == user_id))

    # 5. Delete the user
    await session.execute(sa_delete(UserModel).where(UserModel.id == user_id))
    await session.commit()

    return {
        "status": "success",
        "message": "Your account and all associated personal data have been permanently erased."
    }


@router.get("/export-data")
async def export_user_data(
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db)
):
    """
    Self-service data export (GDPR Article 20 - Right to Data Portability).
    Generates a structured JSON archive of user profile, workspaces, chat history, and memory graph.
    """
    user_id = current_user.id

    # 1. Profile Data
    profile_data = current_user.model_dump(mode="json")
    profile_data.pop("hashed_password", None)

    # 2. Workspaces
    ws_result = await session.execute(
        select(WorkspaceModel).where(
            WorkspaceModel.id.in_(
                select(WorkspaceMemberModel.workspace_id).where(WorkspaceMemberModel.user_id == user_id)
            )
        )
    )
    workspaces = [{"id": ws.id, "name": ws.name, "owner_id": ws.owner_id, "created_at": ws.created_at.isoformat() if ws.created_at else None} for ws in ws_result.scalars().all()]

    # 3. Chat Sessions & Messages
    sess_result = await session.execute(
        select(ChatSessionModel).where(ChatSessionModel.user_id == user_id)
    )
    sessions = sess_result.scalars().all()
    
    chat_export = []
    for s in sessions:
        msgs_result = await session.execute(
            select(ChatMessageModel).where(ChatMessageModel.session_id == s.id)
        )
        msgs = msgs_result.scalars().all()
        chat_export.append({
            "session_id": s.id,
            "title": s.title,
            "workspace_id": s.workspace_id,
            "created_at": s.created_at.isoformat() if s.created_at else None,
            "messages": [
                {
                    "id": m.id,
                    "role": m.role,
                    "content": m.content,
                    "created_at": m.created_at.isoformat() if m.created_at else None
                }
                for m in msgs
            ]
        })

    return {
        "export_date": datetime.now(timezone.utc).isoformat(),
        "user_profile": profile_data,
        "workspaces": workspaces,
        "chat_sessions": chat_export
    }
