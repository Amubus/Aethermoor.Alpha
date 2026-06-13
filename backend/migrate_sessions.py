"""
Database-backed session storage
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app import create_app
from database import db
from sqlalchemy import Column, Integer, String, DateTime, Boolean, Text

app = create_app()

with app.app_context():
    # Create Session table for persistent sessions
    class DBSession(Base):
        __tablename__ = "sessions"
        
        id = Column(Integer, primary_key=True, autoincrement=True)
        token = Column(String(64), unique=True, nullable=False, index=True)
        user_id = Column(Integer, nullable=False)
        ip_address = Column(String(45))
        user_agent = Column(Text)
        created_at = Column(DateTime)
        last_active = Column(DateTime)
        is_valid = Column(Boolean, default=True)
    
    db.create_all()
    print("Sessions table created!")
    
    # Now update security.py to use database sessions
    print("Updating security.py...")
    
    # Read the security file
    security_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "utils", "security.py")
    with open(security_path, 'r') as f:
        content = f.read()
    
    # Replace the in-memory session store with database-backed version
    # We need to modify _session_store, create_session, get_session, revoke_session
    
    new_content = '''"""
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

# Import database
from database import db

# Database-backed session storage
class SessionManager:
    """Manages sessions using database storage instead of in-memory dict."""
    
    @staticmethod
    def create_table():
        """Create sessions table if it doesn't exist."""
        from sqlalchemy import text
        try:
            with db.engine.connect() as conn:
                conn.execute(text("""
                    CREATE TABLE IF NOT EXISTS sessions (
                        id INT PRIMARY KEY AUTOINCREMENT,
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
        from utils.security import generate_session_token
        
        token = generate_session_token()
        now = datetime.utcnow().isoformat()
        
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
            "created_at": now,
            "last_active": now,
            "is_valid": True,
        }
    
    @staticmethod
    def get(token: str) -> Optional[dict]:
        """Retrieve a session from the database."""
        from sqlalchemy import text
        from datetime import datetime
        
        with db.engine.connect() as conn:
            result = conn.execute(text("""
                SELECT token, user_id, ip_address, user_agent, created_at, last_active, is_valid
                FROM sessions WHERE token = ?
            """), (token,))
            row = result.fetchone()
            
            if row and row[6]:  # is_valid
                now = datetime.utcnow().isoformat()
                conn.execute(text("UPDATE sessions SET last_active = ? WHERE token = ?"), (now, token))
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
    
    @staticmethod
    def cleanup():
        """Remove expired sessions (older than 7 days)."""
        from sqlalchemy import text
        
        cutoff = (datetime.utcnow() - timedelta(days=7)).isoformat()
        with db.engine.connect() as conn:
            conn.execute(text("DELETE FROM sessions WHERE last_active < ?"), (cutoff,))
            conn.commit()

# Initialize session table
SessionManager.create_table()

# Legacy compatibility - these will be replaced by SessionManager
_session_store = {}
def _create_session(user_id, ip_address, user_agent=""):
    return SessionManager.create(user_id, ip_address, user_agent)

def _get_session(token):
    return SessionManager.get(token)

def _revoke_session(token):
    return SessionManager.revoke(token)

def _revoke_all_user_sessions(user_id):
    return SessionManager.revoke_all_user(user_id)

# For backwards compatibility
def generate_session_token():
    """Generate a secure random token."""
    return secrets.token_hex(32)

def hash_token(token: str) -> str:
    """Hash a token for secure storage."""
    return hashlib.sha256(token.encode()).hexdigest()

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
        
        session = _get_session(token)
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
        
        session = _get_session(token)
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
    Must be used after @require_auth.
    """
    def decorator(f):
        @wraps(f)
        def decorated(*args, **kwargs):
            token = request.headers.get("X-Session-Token") or \
                    request.cookies.get("session_token") or \
                    request.headers.get("Authorization", "").replace("Bearer ", "")
            
            if not token:
                raise AuthenticationError("Authentication required")
            
            session = _get_session(token)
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


# Re-export for backwards compatibility
def create_session(user_id, ip_address, user_agent=""):
    return _create_session(user_id, ip_address, user_agent)

def get_session(token):
    return _get_session(token)

def revoke_session(token):
    return _revoke_session(token)

def revoke_all_user_sessions(user_id):
    return _revoke_all_user_sessions(user_id)


# Keep other functions...
def rate_limit(key: str = "default", limit: int = 100, window: int = 60):
    """Rate limiting decorator."""
    from utils.security import rate_limit as original_rate_limit
    return original_rate_limit(key, limit, window)

def track_ip(ip_address: str, action: str) -> None:
    from utils.security import track_ip as original_track_ip
    return original_track_ip(ip_address, action)

def get_ip_activity(ip_address: str, window_seconds: int = 3600) -> list:
    from utils.security import get_ip_activity as original_get_ip_activity
    return original_get_ip_activity(ip_address, window_seconds)

def record_failed_login(identifier: str) -> int:
    from utils.security import record_failed_login as original_record_failed_login
    return original_record_failed_login(identifier)

def check_account_locked(identifier: str) -> Tuple[bool, Optional[int]]:
    from utils.security import check_account_locked as original_check_account_locked
    return original_check_account_locked(identifier)

def clear_failed_logins(identifier: str) -> None:
    from utils.security import clear_failed_logins as original_clear_failed_logins
    return original_clear_failed_logins(identifier)

def generate_reset_token() -> str:
    from utils.security import generate_reset_token as original_generate_reset_token
    return original_generate_reset_token()

def now_utc():
    return datetime.utcnow()
'''

with open(security_path, 'w') as f:
    f.write(new_content)

print("security.py updated with database-backed sessions!")
print("Restart the Python app and try again.")