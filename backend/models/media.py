"""
Aethermoor - Media Models

Tracks uploaded media files, share tokens, and access permissions.
Only accessible via share links - no direct file access.
"""

from datetime import datetime, timezone, timedelta
from database import Base
from sqlalchemy import Column, Integer, String, Text, DateTime, Boolean, BigInteger, ForeignKey
from sqlalchemy.orm import relationship
import secrets


class MediaUpload(Base):
    """
    Tracks all uploaded media files.
    
    Files are stored with secure random names (UUID) and are ONLY accessible
    via share tokens. No direct file path exposure.
    """
    __tablename__ = "media_uploads"

    id = Column(Integer, primary_key=True, autoincrement=True)
    
    # Original filename and extension
    original_filename = Column(String(255), nullable=False)
    file_extension = Column(String(16), nullable=False)
    mime_type = Column(String(64), nullable=False)
    
    # Secure storage path (internal use only)
    storage_path = Column(String(512), nullable=False)
    
    # File metadata
    file_size = Column(BigInteger, nullable=False)  # bytes
    
    # What the file is attached to
    content_type = Column(String(32), nullable=False)  # 'forum_post', 'avatar', 'attachment', etc.
    content_id = Column(Integer, nullable=True)  # forum_post_id, user_id, etc.
    category_id = Column(Integer, nullable=True)
    thread_id = Column(Integer, nullable=True)
    post_id = Column(Integer, nullable=True)
    
    # User who uploaded
    uploader_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    
    # Access control
    is_public = Column(Boolean, default=False)  # If True, accessible via direct link (for avatars)
    requires_auth = Column(Boolean, default=True)  # If True, must have valid session/share token
    
    # Timestamps
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    expires_at = Column(DateTime, nullable=True)  # Optional expiration
    
    # Soft delete
    is_deleted = Column(Boolean, default=False)
    deleted_at = Column(DateTime, nullable=True)

    def generate_share_token(self, expires_hours: int = 168) -> str:
        """
        Generate a secure share token for this upload.
        Default expiration: 7 days (168 hours).
        
        Token is stored in media_share_tokens table.
        """
        from database import db
        
        token = secrets.token_urlsafe(32)
        expires = datetime.now(timezone.utc) + timedelta(hours=expires_hours)
        
        share_token = MediaShareToken(
            token=token,
            media_id=self.id,
            expires_at=expires,
            is_single_use=False
        )
        db.session.add(share_token)
        db.session.flush()
        
        return token
    
    def get_share_url(self, base_url: str = "") -> str:
        """Get the share URL for this media."""
        token = self.generate_share_token()
        return f"{base_url}/media/share/{token}"
    
    def to_dict(self) -> dict:
        """Convert to dictionary (safe for API response)."""
        return {
            "id": self.id,
            "original_filename": self.original_filename,
            "file_extension": self.file_extension,
            "mime_type": self.mime_type,
            "file_size": self.file_size,
            "content_type": self.content_type,
            "content_id": self.content_id,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "is_public": self.is_public,
        }
    
    def __repr__(self):
        return f"<MediaUpload {self.id}: {self.original_filename}>"


class MediaShareToken(Base):
    """
    Share tokens for media access.
    
    Tokens are single-use or multi-use, with optional expiration.
    NO direct file paths are exposed - only tokens.
    """
    __tablename__ = "media_share_tokens"

    id = Column(Integer, primary_key=True, autoincrement=True)
    
    token = Column(String(64), unique=True, nullable=False, index=True)
    media_id = Column(Integer, ForeignKey("media_uploads.id"), nullable=False)
    
    # Access control
    is_single_use = Column(Boolean, default=False)
    is_used = Column(Boolean, default=False)
    use_count = Column(Integer, default=0)
    max_uses = Column(Integer, nullable=True)  # NULL = unlimited
    
    # Expiration
    expires_at = Column(DateTime, nullable=False)
    is_expired = Column(Boolean, default=False)
    
    # Who created this token
    created_by_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    
    # Optional: restrict to specific IP
    ip_restriction = Column(String(45), nullable=True)
    
    def is_valid(self) -> bool:
        """Check if token is still valid."""
        if self.is_expired:
            return False
        if self.expires_at and datetime.now(timezone.utc) > self.expires_at:
            self.is_expired = True
            return False
        if self.is_single_use and self.is_used:
            return False
        if self.max_uses and self.use_count >= self.max_uses:
            return False
        return True
    
    def mark_used(self, ip_address: str = None):
        """Mark token as used."""
        self.use_count += 1
        if self.is_single_use:
            self.is_used = True
        if ip_address and not self.ip_restriction:
            self.ip_restriction = ip_address
    
    def revoke(self):
        """Revoke this token immediately."""
        self.is_expired = True
    
    def to_dict(self) -> dict:
        """Convert to dictionary."""
        return {
            "id": self.id,
            "media_id": self.media_id,
            "is_single_use": self.is_single_use,
            "expires_at": self.expires_at.isoformat() if self.expires_at else None,
            "is_expired": self.is_expired,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
    
    def __repr__(self):
        return f"<MediaShareToken {self.token[:8]}... for media {self.media_id}>"
