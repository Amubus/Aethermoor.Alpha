"""
Aethermoor - Friend Model
"""

from datetime import datetime, timezone
from database import Base
from sqlalchemy import Column, Integer, String, Boolean, DateTime, Text, ForeignKey, Index


class Friend(Base):
    """
    Friend relationship between characters.
    """
    __tablename__ = "friends"

    id = Column(Integer, primary_key=True, autoincrement=True)
    requester_id = Column(Integer, ForeignKey("characters.id"), nullable=False, index=True)
    recipient_id = Column(Integer, ForeignKey("characters.id"), nullable=False, index=True)
    status = Column(String(16), default="pending", index=True)
    # Status: pending, accepted, blocked
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    accepted_at = Column(DateTime, nullable=True)

    __table_args__ = (
        Index("idx_friend_requester", "requester_id", "status"),
        Index("idx_friend_recipient", "recipient_id", "status"),
    )

    def to_dict(self):
        return {
            "id": self.id,
            "requester_id": self.requester_id,
            "recipient_id": self.recipient_id,
            "status": self.status,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "accepted_at": self.accepted_at.isoformat() if self.accepted_at else None,
        }

    def __repr__(self):
        return f"<Friend {self.requester_id} -> {self.recipient_id} ({self.status})>"
