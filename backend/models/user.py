"""
Aethermoor - User Model

Represents a player account. Contains authentication data,
account settings, ban/lockout state, and 2FA configuration.
"""

from datetime import datetime, timezone, timedelta
from database import Base
from sqlalchemy import Column, Integer, String, Boolean, DateTime, Text, JSON
from sqlalchemy.orm import relationship


class User(Base):
    """
    User account model.
    
    Each user can have multiple characters (up to config limit).
    Tracks authentication state, bans, lockouts, and premium status.
    """
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, autoincrement=True)
    username = Column(String(64), unique=True, nullable=False, index=True)
    email = Column(String(254), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    last_login = Column(DateTime, nullable=True)
    
    # Ban state
    is_banned = Column(Boolean, default=False, nullable=False)
    ban_reason = Column(Text, nullable=True)
    ban_expires = Column(DateTime, nullable=True)
    
    # Admin state
    is_admin = Column(Boolean, default=False, nullable=False)
    admin_level = Column(Integer, default=0)  # 0=not admin, 1=mod, 2=admin, 3=super
    
    # Premium
    premium_until = Column(DateTime, nullable=True)
    exchange_slots = Column(Integer, default=20)
    
    # Security
    is_active = Column(Boolean, default=True, nullable=False)
    failed_login_attempts = Column(Integer, default=0)
    locked_until = Column(DateTime, nullable=True)
    two_factor_enabled = Column(Boolean, default=False)
    two_factor_secret = Column(String(64), nullable=True)
    recovery_email = Column(String(254), nullable=True)
    email_verified = Column(Boolean, default=False)
    ip_address = Column(String(45), nullable=True)  # Last login IP
    last_password_change = Column(DateTime, nullable=True)

    # Relationships
    characters = relationship("Character", back_populates="user", lazy="select")

    def is_currently_banned(self) -> bool:
        """Check if the user is currently banned (permanent or temporary)."""
        if not self.is_banned:
            return False
        if self.ban_expires is None:
            return True  # Permanent ban
        return datetime.now(timezone.utc) < self.ban_expires

    def is_currently_locked(self) -> bool:
        """Check if the account is locked due to failed login attempts."""
        if self.locked_until is None:
            return False
        return datetime.now(timezone.utc) < self.locked_until

    def ban(self, reason: str, duration_hours: int = None):
        """
        Ban the user.
        
        Args:
            reason: Reason for the ban
            duration_hours: Duration in hours (None for permanent)
        """
        self.is_banned = True
        self.ban_reason = reason
        if duration_hours:
            self.ban_expires = datetime.now(timezone.utc) + timedelta(hours=duration_hours)
        else:
            self.ban_expires = None

    def unban(self):
        """Remove the ban from the user."""
        self.is_banned = False
        self.ban_reason = None
        self.ban_expires = None

    def change_password(self, new_hash: str):
        """Change the user's password hash."""
        self.password_hash = new_hash
        self.last_password_change = datetime.now(timezone.utc)
        self.failed_login_attempts = 0
        self.locked_until = None

    def setup_2fa(self, secret: str):
        """Enable two-factor authentication."""
        self.two_factor_enabled = True
        self.two_factor_secret = secret

    def disable_2fa(self):
        """Disable two-factor authentication."""
        self.two_factor_enabled = False
        self.two_factor_secret = None

    def record_login(self, ip: str):
        """Record a successful login."""
        self.last_login = datetime.now(timezone.utc)
        self.ip_address = ip
        self.failed_login_attempts = 0
        self.locked_until = None

    def record_failed_login(self, max_attempts: int = 5, lockout_minutes: int = 15):
        """Record a failed login attempt. Locks account if threshold exceeded."""
        self.failed_login_attempts += 1
        if self.failed_login_attempts >= max_attempts:
            self.locked_until = datetime.now(timezone.utc) + timedelta(minutes=lockout_minutes)

    def is_premium(self) -> bool:
        """Check if the user currently has premium status."""
        if self.premium_until is None:
            return False
        return datetime.now(timezone.utc) < self.premium_until

    def to_dict(self, include_sensitive: bool = False) -> dict:
        """Convert user to dictionary for API responses."""
        data = {
            "id": self.id,
            "username": self.username,
            "email": self.email,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "last_login": self.last_login.isoformat() if self.last_login else None,
            "is_active": self.is_active,
            "is_banned": self.is_banned,
            "is_admin": self.is_admin,
            "admin_level": self.admin_level,
            "is_premium": self.is_premium(),
            "email_verified": self.email_verified,
            "two_factor_enabled": self.two_factor_enabled,
        }
        if include_sensitive:
            data["failed_login_attempts"] = self.failed_login_attempts
            data["locked_until"] = self.locked_until.isoformat() if self.locked_until else None
            data["ban_reason"] = self.ban_reason
            data["ban_expires"] = self.ban_expires.isoformat() if self.ban_expires else None
            data["ip_address"] = self.ip_address
        return data

    def __repr__(self):
        return f"<User {self.username}>"
