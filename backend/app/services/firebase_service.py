"""
Firebase Service — Google Sign-In Token Verification
=====================================================
Initializes the Firebase Admin SDK and provides a function to
verify Google ID tokens received from the frontend.
"""

import logging
from typing import Optional

from app.config import settings

logger = logging.getLogger(__name__)

# ── Firebase Admin SDK Initialization ──────────────────────────────────
_firebase_app = None


def _init_firebase():
    """Lazily initialize Firebase Admin SDK from service account JSON."""
    global _firebase_app
    
    if _firebase_app is not None:
        return _firebase_app
    
    try:
        import firebase_admin
        from firebase_admin import credentials
        
        if settings.firebase_service_account_path:
            cred = credentials.Certificate(settings.firebase_service_account_path)
            _firebase_app = firebase_admin.initialize_app(cred)
            logger.info("[FirebaseService] Initialized with service account credentials.")
        else:
            # Try application default credentials
            _firebase_app = firebase_admin.initialize_app()
            logger.info("[FirebaseService] Initialized with application default credentials.")
        
        return _firebase_app
        
    except Exception as e:
        logger.error(f"[FirebaseService] Failed to initialize Firebase Admin SDK: {e}")
        raise FirebaseServiceError(
            "Firebase authentication service is not configured. "
            "Please set CHIMERA_FIREBASE_SERVICE_ACCOUNT_PATH in .env."
        )


async def verify_firebase_token(id_token: str) -> dict:
    """
    Verify a Firebase Google ID Token and extract user claims.
    
    Args:
        id_token: The Firebase ID token string from the frontend.
    
    Returns:
        Dict with decoded token claims including:
        - uid: Firebase user UID
        - email: User's email address
        - name: User's display name (if available)
        - picture: User's profile picture URL (if available)
        - email_verified: Whether the email is verified in Google
    
    Raises:
        FirebaseServiceError: If the token is invalid, expired, or Firebase is not configured.
    """
    _init_firebase()
    
    try:
        from firebase_admin import auth
        
        # verify_id_token is synchronous — run in thread to avoid blocking
        import asyncio
        decoded_token = await asyncio.to_thread(
            auth.verify_id_token, id_token
        )
        
        logger.info(f"[FirebaseService] Token verified for UID: {decoded_token.get('uid')}")
        
        return {
            "uid": decoded_token.get("uid"),
            "email": decoded_token.get("email"),
            "name": decoded_token.get("name", ""),
            "picture": decoded_token.get("picture", ""),
            "email_verified": decoded_token.get("email_verified", False),
        }
        
    except ImportError:
        raise FirebaseServiceError(
            "Firebase Admin SDK is not installed. Run: pip install firebase-admin"
        )
    except Exception as e:
        error_str = str(e).lower()
        
        if "expired" in error_str:
            raise FirebaseServiceError("Google sign-in session has expired. Please sign in again.")
        elif "invalid" in error_str or "malformed" in error_str:
            raise FirebaseServiceError("Invalid Google sign-in token. Please try again.")
        elif "revoked" in error_str:
            raise FirebaseServiceError("Google sign-in has been revoked. Please sign in again.")
        else:
            logger.error(f"[FirebaseService] Token verification failed: {e}")
            raise FirebaseServiceError("Google sign-in verification failed. Please try again.")


class FirebaseServiceError(Exception):
    """Custom exception for Firebase service errors with user-friendly messages."""
    pass
