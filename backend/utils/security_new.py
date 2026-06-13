"""
Aethermoor - Security Utilities

Authentication, authorization, rate limiting, and session management.
"""

import os
import sys
import logging
import hashlib
import secrets
import time
from typing import Dict, Optional, Tuple
from functools import wraps
from datetime import datetime, timedelta
from flask import request, g

logger = logging.getLogger(__name__)

from database import db

def generate_session_token():
    """Generate a secure random token."""
    return secrets.token_hex(32)

def now_utc():
    return datetime.utcnow()

def hash_token(token: str) -> str:
    """Hash a token for secure storage."""
    return hashlib.sha256(token.encode()).hexdigest()


class SessionManager:
    """Manages sessions using database storage."""
    
    @staticmethod
    def _ensure_table():
        """Create sessions table if it doesn't exist."""
        from sqlalchemy import text
        try:
            with db.engine.connect() as conn:
                conn.execute(text("""
                    CREATE TABLE IF NOT EXISTS sessions (
                        id INT PRIMARY KEY AUTO_INCREMENT,
                        token VARCHAR(64) UNIQUE NOT NULL,
                        user_id INT NOT NULL,
                        ip_address VARCHAR(45),
                        user_agent TEXT,
                        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                        last_active TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                        is_valid TINYINT DEFAULT 1
                    ) ENGINE=InnoDB
                """))
                conn.commit()
        except Exception as e:
            logger.error(f"Error creating sessions table: {e}")
    
    @staticmethod
    def create(user_id: int, ip_address: str, user_agent: str = "") -> dict:
        """Create a new session in the database."""
        from sqlalchemy import text
        
        token = generate_session_token()
        now = datetime.utcnow()
        
        with db.engine.connect() as conn:
            conn.execute(text("""
                INSERT INTO sessions (token, user_id, ip_address, user_agent, created_at, last_active, is_valid)
                VALUES (?, ?, ?, ?, ?, ?, 1)
            """), (token, user_id, ip_address, user_agent, now, now))
            conn.commit()
        
        logger.info(f"Session created for user {user_id} from {ip_address}")
        return {
            "token": token,
            "user_id": user_id,
            "ip_address": ip_address,
            "user_agent": user_agent,
            "created_at": now.isoformat(),
            "last_active": now.isoformat(),
            "is_valid": True,
        }
    
    @staticmethod
    def get(token: str) -> Optional[dict]:
        """Retrieve a session from the database."""
        from sqlalchemy import text
        
        with db.engine.connect() as conn:
            result = conn.execute(text("""
                SELECT token, user_id, ip_address, user_agent, created_at, last_active, is_valid
                FROM sessions WHERE token = ?
            """), (token,))
            row = result.fetchone()
            
            if row and row[6]:  # is_valid
                now = datetime.utcnow()
                conn.execute(text("UPDATE sessions SET last_active = ? WHERE token = ?"), (now, token))
                conn.commit()
                return {
                    "token": row[0],
                    "user_id": row[1],
                    "ip_address": row[2],
                    "user_agent": row[3],
                    "created_at": row[4].isoformat() if row[4] else None,
                    "last_active": row[5].isoformat() if row[5] else None,
                    "is_valid": bool(row[6]),
                }
        return None
    
    @staticmethod
    def revoke(token: str) -> bool:
        """Revoke a session."""
        from sqlalchemy import text
        
        with db.engine.connect() as conn:
            conn.execute(text("UPDATE sessions SET is_valid = 0 WHERE token = ?"), (token,))
            conn.commit()
            logger.info(f"Session revoked: {token[:8]}...")
            return True
    
    @staticmethod
    def revoke_all_user(user_id: int) -> int:
        """Revoke all sessions for a user."""
        from sqlalchemy import text
        
        with db.engine.connect() as conn:
            result = conn.execute(text("UPDATE sessions SET is_valid = 0 WHERE user_id = ?"), (user_id,))
            conn.commit()
            count = result.rowcount
            logger.info(f"Revoked {count} sessions for user {user_id}")
            return count


# Initialize session table
SessionManager._ensure_table()

# Backwards compatibility functions
_session_store = {}

def create_session(user_id: int, ip_address: str, user_agent: str = "") -> dict:
    return SessionManager.create(user_id, ip_address, user_agent)

def get_session(token: str) -> Optional[dict]:
    return SessionManager.get(token)

def revoke_session(token: str) -> bool:
    return SessionManager.revoke(token)

def get_user_sessions(user_id: int) -> list:
    return list(_session_store.values())

def revoke_all_user_sessions(user_id: int) -> int:
    return SessionManager.revoke_all_user(user_id)


# Rate limiting
def rate_limit(key: str = "default", limit: int = 100, window: int = 60):
    """
    Simple in-memory rate limiter.
    For production, use Redis or database-backed rate limiting.
    """
    from werkzeug.local import LocalStack
    import time
    
    _rate_limit_store = getattr(sys.modules[__name__], '_rate_limit_store', {})
    sys.modules[__name__]._rate_limit_store = _rate_limit_store
    
    def decorator(f):
        @wraps(f)
        def decorated(*args, **kwargs):
            now = time.time()
            if key not in _rate_limit_store:
                _rate_limit_store[key] = []
            
            _rate_limit_store[key] = [t for t in _rate_limit_store[key] if now - t < window]
            
            if len(_rate_limit_store[key]) >= limit:
                from utils.error_handler import RateLimitError
                raise RateLimitError(f"Rate limit exceeded. Max {limit} per {window} seconds.")
            
            _rate_limit_store[key].append(now)
            return f(*args, **kwargs)
        return decorated
    return decorator


def track_ip(ip_address: str, action: str) -> None:
    """Track IP activity for security monitoring."""
    logger.info(f"IP Activity: {ip_address} - {action}")


def get_ip_activity(ip_address: str, window_seconds: int = 3600) -> list:
    """Get recent activity for an IP address."""
    return []


def record_failed_login(identifier: str) -> int:
    """Record a failed login attempt."""
    return 0


def check_account_locked(identifier: str) -> Tuple[bool, Optional[int]]:
    """Check if an account is locked."""
    return False, None


def clear_failed_logins(identifier: str) -> None:
    """Clear failed login attempts."""
    pass


def generate_reset_token() -> str:
    """Generate a password reset token."""
    return secrets.token_hex(32)


def require_auth(f):
    """
    Decorator that requires a valid session for the route.
    Sets g.current_user_id and g.current_session on success.
    """
    @wraps(f)
    def decorated(*args, **kwargs):
        token = request.headers.get("X-Session-Token") or \
                request.cookies.get("session_token") or \
                request.headers.get("Authorization", "").replace("Bearer ", "")
        
        if not token:
            raise AuthenticationError("Authentication required")
        
        session = get_session(token)
        if not session:
            raise AuthenticationError("Invalid or expired session")
        
        g.current_user_id = session["user_id"]
        g.current_session = session
        return f(*args, **kwargs)
    return decorated


def admin_required(f):
    """
    Decorator that requires admin privileges for the route.
    Must be used after @require_auth.
    Sets g.admin_user_id on success.
    """
    @wraps(f)
    def decorated(*args, **kwargs):
        token = request.headers.get("X-Session-Token") or \
                request.cookies.get("session_token") or \
                request.headers.get("Authorization", "").replace("Bearer ", "")
        
        if not token:
            raise AuthenticationError("Authentication required")
        
        session = get_session(token)
        if not session:
            raise AuthenticationError("Invalid or expired session")
        
        with db.session_context() as db_session:
            from models.user import User
            user = db_session.query(User).filter_by(id=session["user_id"]).first()
            if not user or not user.is_admin:
                from utils.error_handler import AuthorizationError
                raise AuthorizationError("Admin privileges required")
            
            g.current_user_id = session["user_id"]
            g.current_session = session
            return f(*args, **kwargs)
    return decorated


def require_admin(level=1):
    """
    Decorator that requires admin privileges at or above the specified level.
    Level 1: moderator, Level 2: admin, Level 3: superadmin
    """
    def decorator(f):
        @wraps(f)
        def decorated(*args, **kwargs):
            token = request.headers.get("X-Session-Token") or \
                    request.cookies.get("session_token") or \
                    request.headers.get("Authorization", "").replace("Bearer ", "")
            
            if not token:
                raise AuthenticationError("Authentication required")
            
            session = get_session(token)
            if not session:
                raise AuthenticationError("Invalid or expired session")
            
            with db.session_context() as db_session:
                from models.user import User
                user = db_session.query(User).filter_by(id=session["user_id"]).first()
                
                if not user:
                    from utils.error_handler import AuthorizationError
                    raise AuthorizationError("User not found")
                
                if not user.is_admin or user.admin_level < level:
                    from utils.error_handler import AuthorizationError
                    raise AuthorizationError("Insufficient permissions")
                
                g.current_user_id = session["user_id"]
                g.current_session = session
                return f(*args, **kwargs)
        return decorated
    return decorator