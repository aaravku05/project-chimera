"""
Email Service — Zoho Mail SMTP Integration
============================================
Sends verification emails using Zoho Mail Free Plan SMTP.
Includes rate-limit error wrapping so Zoho's daily 150-email limit
produces a clean, user-friendly error rather than a crash.
"""

import logging
import secrets
import ssl
from datetime import datetime, timezone, timedelta
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from typing import Optional

import aiosmtplib
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from app.config import settings
from app.models.domain import _new_id

logger = logging.getLogger(__name__)


# ── Email Verification Token Storage ──────────────────────────────────
# We store tokens in the VerificationSession table with a special prefix.
# For simplicity, we use a separate lightweight model via raw SQL or
# reuse the verification_sessions table with a different prefix.

class EmailVerificationTokenModel:
    """Lightweight wrapper — stores email tokens in verification_sessions table with 'EMAIL-' prefix."""
    pass


def generate_email_token() -> str:
    """Generate a secure URL-safe token for email verification."""
    return secrets.token_urlsafe(32)


async def send_verification_email(to_email: str, token: str, base_url: str = "") -> bool:
    """
    Send an email verification link via Zoho Mail SMTP.
    
    Args:
        to_email: Recipient email address.
        token: The verification token to embed in the link.
        base_url: Base URL for the verification endpoint.
    
    Returns:
        True if email was sent successfully.
    
    Raises:
        EmailServiceError: If Zoho rate limit is hit or SMTP config is missing.
    """
    if not settings.zoho_smtp_user or not settings.zoho_smtp_password:
        raise EmailServiceError(
            "Email service is not configured. Please set CHIMERA_ZOHO_SMTP_USER and CHIMERA_ZOHO_SMTP_PASSWORD."
        )
    
    from_email = settings.zoho_from_email or settings.zoho_smtp_user
    domain_base = (base_url or settings.backend_url).rstrip("/")
    verify_url = f"{domain_base}/api/auth/verify-email?token={token}"
    
    # Build HTML email
    msg = MIMEMultipart("alternative")
    msg["Subject"] = "Verify your Project Chimera account"
    msg["From"] = f"Project Chimera <{from_email}>"
    msg["To"] = to_email
    
    text_body = f"""
    Welcome to Project Chimera!
    
    Please verify your email address by clicking the link below:
    {verify_url}
    
    This link expires in 24 hours.
    
    If you did not create an account, please ignore this email.
    """
    
    html_body = f"""
    <!DOCTYPE html>
    <html>
    <head><meta charset="utf-8"></head>
    <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #09090b; color: #fafafa; padding: 40px;">
        <div style="max-width: 480px; margin: 0 auto; background: #18181b; border-radius: 16px; padding: 32px; border: 1px solid #27272a;">
            <h1 style="color: #818cf8; font-size: 24px; margin-bottom: 8px;">Project Chimera</h1>
            <p style="color: #a1a1aa; font-size: 14px; margin-bottom: 24px;">AI Cognition Operating System</p>
            <hr style="border: none; border-top: 1px solid #27272a; margin: 24px 0;">
            <p style="font-size: 15px; line-height: 1.6;">Welcome! Please verify your email address to continue setting up your account.</p>
            <a href="{verify_url}" style="display: inline-block; background: linear-gradient(135deg, #4f46e5, #7c3aed); color: white; padding: 14px 28px; border-radius: 12px; text-decoration: none; font-weight: 700; font-size: 14px; margin: 24px 0;">
                Verify Email Address
            </a>
            <p style="color: #71717a; font-size: 12px; margin-top: 24px;">This link expires in 24 hours. If you did not create an account, you can safely ignore this email.</p>
        </div>
    </body>
    </html>
    """
    
    msg.attach(MIMEText(text_body, "plain"))
    msg.attach(MIMEText(html_body, "html"))
    
    try:
        # Use SSL for port 465, STARTTLS for port 587
        use_tls = settings.zoho_smtp_port == 465
        
        await aiosmtplib.send(
            msg,
            hostname=settings.zoho_smtp_host,
            port=settings.zoho_smtp_port,
            username=settings.zoho_smtp_user,
            password=settings.zoho_smtp_password,
            use_tls=use_tls,
            start_tls=not use_tls,  # Use STARTTLS for port 587
        )
        
        logger.info(f"[EmailService] Verification email sent to {to_email}")
        return True
        
    except aiosmtplib.SMTPResponseException as e:
        # Zoho rate limit responses (typically 421 or 550 with rate limit message)
        if e.code in (421, 452, 550) or "rate" in str(e.message).lower() or "limit" in str(e.message).lower():
            logger.warning(f"[EmailService] Zoho rate limit hit: {e.code} {e.message}")
            raise EmailServiceError(
                "Email verification service is temporarily busy. Please try again later."
            )
        logger.error(f"[EmailService] SMTP error: {e.code} {e.message}")
        raise EmailServiceError(f"Failed to send verification email. Please try again later.")
        
    except aiosmtplib.SMTPException as e:
        logger.error(f"[EmailService] SMTP connection error: {e}")
        raise EmailServiceError("Email service is temporarily unavailable. Please try again later.")
        
    except Exception as e:
        logger.error(f"[EmailService] Unexpected error sending email: {e}")
        raise EmailServiceError("Failed to send verification email. Please try again later.")


async def send_password_reset_email(to_email: str, token: str, base_url: str = "") -> bool:
    """Send a password reset email via Zoho Mail SMTP."""
    if not settings.zoho_smtp_user or not settings.zoho_smtp_password:
        raise EmailServiceError(
            "Email service is not configured. Please set CHIMERA_ZOHO_SMTP_USER and CHIMERA_ZOHO_SMTP_PASSWORD."
        )
    
    from_email = settings.zoho_from_email or settings.zoho_smtp_user
    frontend_base = (settings.frontend_url or base_url or "http://localhost:5173").rstrip("/")
    reset_url = f"{frontend_base}/reset-password?token={token}"
    
    msg = MIMEMultipart("alternative")
    msg["Subject"] = "Reset your Project Chimera password"
    msg["From"] = f"Project Chimera <{from_email}>"
    msg["To"] = to_email
    
    text_body = f"""
    Reset Your Password — Project Chimera
    
    Click the link below to reset your password:
    {reset_url}
    
    This link expires in 1 hour.
    
    If you did not request a password reset, please ignore this email.
    """
    
    html_body = f"""
    <!DOCTYPE html>
    <html>
    <head><meta charset="utf-8"></head>
    <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #09090b; color: #fafafa; padding: 40px;">
        <div style="max-width: 480px; margin: 0 auto; background: #18181b; border-radius: 16px; padding: 32px; border: 1px solid #27272a;">
            <h1 style="color: #818cf8; font-size: 24px; margin-bottom: 8px;">Project Chimera</h1>
            <p style="color: #a1a1aa; font-size: 14px; margin-bottom: 24px;">Password Reset Request</p>
            <hr style="border: none; border-top: 1px solid #27272a; margin: 24px 0;">
            <p style="font-size: 15px; line-height: 1.6;">We received a request to reset your password. Click the button below to choose a new password:</p>
            <a href="{reset_url}" style="display: inline-block; background: linear-gradient(135deg, #4f46e5, #7c3aed); color: white; padding: 14px 28px; border-radius: 12px; text-decoration: none; font-weight: 700; font-size: 14px; margin: 24px 0;">
                Reset Password
            </a>
            <p style="color: #71717a; font-size: 12px; margin-top: 24px;">This link expires in 1 hour. If you did not request this, you can safely ignore this email.</p>
        </div>
    </body>
    </html>
    """
    
    msg.attach(MIMEText(text_body, "plain"))
    msg.attach(MIMEText(html_body, "html"))
    
    try:
        use_tls = settings.zoho_smtp_port == 465
        await aiosmtplib.send(
            msg,
            hostname=settings.zoho_smtp_host,
            port=settings.zoho_smtp_port,
            username=settings.zoho_smtp_user,
            password=settings.zoho_smtp_password,
            use_tls=use_tls,
            start_tls=not use_tls,
        )
        logger.info(f"[EmailService] Password reset email sent to {to_email}")
        return True
    except Exception as e:
        logger.error(f"[EmailService] Failed to send password reset email: {e}")
        raise EmailServiceError("Failed to send password reset email. Please try again later.")


class EmailServiceError(Exception):
    """Custom exception for email service errors with user-friendly messages."""
    pass
