"""
Aethermoor - Security Utilities

Rate limiting, session management, IP tracking,
failed login tracking, account lockout, and password reset tokens.
"""

import time
import hashlib
import secrets
import logging
from datetime import datetime, timezone, timedelta
from functools import wraps
from typing import Optional, Dict, Any, Tuple

from flask import request, g, jsonify
from config import get_config
from database import db
from utils.helpers import generate_uuid, now_utc
from utils.error_handler import RateLimitError, AuthenticationError

logger = logging.getLogger("aethermoor.security")

# In-memory rate limit storage (use Redis in production)
_rate_limit_store: Dict[str, list] = {}
_failed_login_store: Dict[str, list] = {}
_ip_track_store: Dict[str, list] = {}

# Account lockout thresholds
MAX_FAILED_LOGIN_ATTEMPTS = 5
LOCKOUT_DURATION_MINUTES = 15


def generate_session_token():
    """Generate a secure random token."""
    return secrets.token_hex(32)


def now_utc():
    """Get current UTC datetime."""
    return datetime.now(timezone.utc)


def hash_token(token: str) -> str:
    """Hash a token for secure storage."""
    return hashlib.sha256(token.encode()).hexdigest()


class SessionManager:
    """Database-backed session storage."""
    
    @classmethod
    def ensure_table(cls):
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
    
    @classmethod
    def create(cls, user_id: int, ip_address: str, user_agent: str = "") -> dict:
        """Create a new session in the database."""
        cls.ensure_table()
        from sqlalchemy import text
        
        token = generate_session_token()
        now_str = datetime.utcnow().isoformat()
        
        with db.engine.connect() as conn:
            params = {
                "token": token,
                "user_id": user_id,
                "ip_address": ip_address,
                "user_agent": user_agent,
                "created_at": now_str,
                "last_active": now_str,
            }
            conn.execute(text("""
                INSERT INTO sessions (token, user_id, ip_address, user_agent, created_at, last_active, is_valid)
                VALUES (:token, :user_id, :ip_address, :user_agent, :created_at, :last_active, 1)
            """), params)
            conn.commit()
        
        logger.info(f"Session created for user {user_id} from {ip_address}")
        return {
            "token": token,
            "user_id": user_id,
            "ip_address": ip_address,
            "user_agent": user_agent,
            "created_at": now_str,
            "last_active": now_str,
            "is_valid": True,
        }
    
    @classmethod
    def get(cls, token: str) -> Optional[dict]:
        """Retrieve a session from the database."""
        cls.ensure_table()
        from sqlalchemy import text
        
        logger.warning(f"[SessionManager.get] Called with token: {repr(token)[:50]}")
        
        if not token or token == 'null' or token == 'undefined':
            logger.warning(f"[SessionManager.get] Invalid token received: {repr(token)}")
            return None
        
        logger.warning(f"[SessionManager.get] Looking for token: {repr(token)[:30]}...")
        
        with db.engine.connect() as conn:
            result = conn.execute(text("""
                SELECT token, user_id, ip_address, user_agent, created_at, last_active, is_valid
                FROM sessions WHERE token = :token
            """), {"token": token})
            row = result.fetchone()
            
            logger.warning(f"[SessionManager.get] Found row: {row}")
            
            if row and row[6]:  # is_valid
                now_str = datetime.utcnow().isoformat()
                conn.execute(text("UPDATE sessions SET last_active = :last_active WHERE token = :token"), {"last_active": now_str, "token": token})
                conn.commit()
                return {
                    "token": row[0],
                    "user_id": row[1],
                    "ip_address": row[2],
                    "user_agent": row[3],
                    "created_at": row[4],
                    "last_active": row[5],
                    "is_valid": bool(row[6]),
                }
        return None
    
    @classmethod
    def revoke(cls, token: str) -> bool:
        """Revoke a session."""
        cls.ensure_table()
        from sqlalchemy import text
        
        with db.engine.connect() as conn:
            conn.execute(text("UPDATE sessions SET is_valid = 0 WHERE token = :token"), {"token": token})
            conn.commit()
            logger.info(f"Session revoked: {token[:8]}...")
            return True
    
    @classmethod
    def revoke_all_user(cls, user_id: int) -> int:
        """Revoke all sessions for a user."""
        cls.ensure_table()
        from sqlalchemy import text
        
        with db.engine.connect() as conn:
            result = conn.execute(text("UPDATE sessions SET is_valid = 0 WHERE user_id = :user_id"), {"user_id": user_id})
            conn.commit()
            count = result.rowcount
            logger.info(f"Revoked {count} sessions for user {user_id}")
            return count


def create_session(user_id: int, ip_address: str, user_agent: str = "") -> dict:
    """Create a new session."""
    return SessionManager.create(user_id, ip_address, user_agent)


def get_session(token: str) -> Optional[dict]:
    """Retrieve a session by token."""
    return SessionManager.get(token)


def revoke_session(token: str) -> bool:
    """Revoke a session."""
    return SessionManager.revoke(token)


def get_user_sessions(user_id: int) -> list:
    """Get all active sessions for a user."""
    from sqlalchemy import text
    with db.engine.connect() as conn:
        result = conn.execute(text("""
            SELECT token, user_id, ip_address, user_agent, created_at, last_active, is_valid
            FROM sessions WHERE user_id = :user_id AND is_valid = 1
        """), {"user_id": user_id})
        sessions = []
        for row in result:
            sessions.append({
                "token": row[0],
                "user_id": row[1],
                "ip_address": row[2],
                "user_agent": row[3],
                "created_at": row[4],
                "last_active": row[5],
                "is_valid": bool(row[6]),
            })
        return sessions


def revoke_all_user_sessions(user_id: int) -> int:
    """Revoke all sessions for a user."""
    return SessionManager.revoke_all_user(user_id)


def rate_limit(key: str = "default", limit: int = 100, window: int = 60):
    """
    Decorator that enforces rate limiting on a route.
    """
    def decorator(func):
        @wraps(func)
        def wrapper(*args, **kwargs):
            client_ip = request.remote_addr or "unknown"
            rate_key = f"{key}:{client_ip}"
            
            now = time.time()
            
            if rate_key in _rate_limit_store:
                _rate_limit_store[rate_key] = [
                    t for t in _rate_limit_store[rate_key]
                    if now - t < window
                ]
            else:
                _rate_limit_store[rate_key] = []
            
            if len(_rate_limit_store[rate_key]) >= limit:
                oldest = _rate_limit_store[rate_key][0]
                retry_after = int(window - (now - oldest))
                raise RateLimitError(
                    f"Rate limit exceeded. Try again in {retry_after} seconds.",
                    details={"retry_after": retry_after},
                )
            
            _rate_limit_store[rate_key].append(now)
            return func(*args, **kwargs)
        return wrapper
    return decorator


def track_ip(ip_address: str, action: str) -> None:
    """Track IP address activity."""
    now = time.time()
    if ip_address not in _ip_track_store:
        _ip_track_store[ip_address] = []
    _ip_track_store[ip_address].append({"action": action, "time": now})


def get_ip_activity(ip_address: str, window_seconds: int = 3600) -> list:
    """Get recent activity for an IP address."""
    if ip_address not in _ip_track_store:
        return []
    
    now = time.time()
    return [
        item for item in _ip_track_store[ip_address]
        if now - item["time"] < window_seconds
    ]


def record_failed_login(identifier: str) -> int:
    """Record a failed login attempt and return count."""
    now = time.time()
    if identifier not in _failed_login_store:
        _failed_login_store[identifier] = []
    
    _failed_login_store[identifier] = [
        t for t in _failed_login_store[identifier]
        if now - t < LOCKOUT_DURATION_MINUTES * 60
    ]
    
    _failed_login_store[identifier].append(now)
    return len(_failed_login_store[identifier])


def check_account_locked(identifier: str) -> Tuple[bool, Optional[int]]:
    """Check if an account is locked. Returns (is_locked, retry_after_seconds)."""
    if identifier not in _failed_login_store:
        return False, None
    
    now = time.time()
    attempts = [t for t in _failed_login_store[identifier] if now - t < LOCKOUT_DURATION_MINUTES * 60]
    _failed_login_store[identifier] = attempts
    
    if len(attempts) >= MAX_FAILED_LOGIN_ATTEMPTS:
        oldest = min(attempts)
        retry_after = int(LOCKOUT_DURATION_MINUTES * 60 - (now - oldest))
        return True, max(retry_after, 0)
    
    return False, None


def clear_failed_logins(identifier: str) -> None:
    """Clear failed login attempts after successful login."""
    if identifier in _failed_login_store:
        del _failed_login_store[identifier]


def generate_reset_token() -> str:
    """Generate a secure password reset token."""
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
    logger.warning(f"[require_admin] DEFINED with level={level}")
    
    def decorator(f):
        logger.warning(f"[require_admin] decorator called for {f.__name__}")
        
        @wraps(f)
        def decorated(*args, **kwargs):
            logger.warning(f"[require_admin] decorated called for {f.__name__}")
            
            token = request.headers.get("X-Session-Token") or \
                    request.cookies.get("session_token") or \
                    request.headers.get("Authorization", "").replace("Bearer ", "")
            
            logger.warning(f"[require_admin DECORATOR] token = {token[:30] if token else 'NONE'}...")
            
            if not token:
                logger.warning(f"[require_admin DECORATOR] No token found!")
                raise AuthenticationError("Authentication required")
            
            session = get_session(token)
            logger.warning(f"[require_admin DECORATOR] session = {session}")
            
            if not session:
                logger.warning(f"[require_admin DECORATOR] Session not found!")
                raise AuthenticationError("Invalid or expired session")
            
            logger.warning(f"[require_admin DECORATOR] session user_id = {session['user_id']}")
            
            with db.session_context() as db_session:
                from models.user import User
                user = db_session.query(User).filter_by(id=session["user_id"]).first()
                
                if not user:
                    logger.warning(f"[require_admin DECORATOR] User not found in DB!")
                    from utils.error_handler import AuthorizationError
                    raise AuthorizationError("User not found")
                
                logger.warning(f"[require_admin DECORATOR] user.username = {user.username}, is_admin = {user.is_admin}, admin_level = {user.admin_level}")
                
                if not user.is_admin or user.admin_level < level:
                    logger.warning(f"[require_admin DECORATOR] Permission denied! is_admin={user.is_admin}, admin_level={user.admin_level}, required={level}")
                    from utils.error_handler import AuthorizationError
                    raise AuthorizationError("Insufficient permissions")
                
                g.current_user_id = session["user_id"]
                g.current_session = session
                g.admin_user = user
                return f(*args, **kwargs)
        return decorated
    return decorator