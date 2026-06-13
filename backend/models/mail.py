"""
Aethermoor - Mail Model

In-game mail system with attachments and gold.
"""

from datetime import datetime, timezone, timedelta
from database import Base
from sqlalchemy import Column, Integer, String, Text, Boolean, DateTime, JSON, ForeignKey, Index
from config import get_config


class Mail(Base):
    """
    In-game mail message.
    Supports attachments (items) and gold transfers.
    """
    __tablename__ = "mail"

    id = Column(Integer, primary_key=True, autoincrement=True)
    from_character_id = Column(Integer, ForeignKey("characters.id"), nullable=True, index=True)
    to_character_id = Column(Integer, ForeignKey("characters.id"), nullable=False, index=True)
    subject = Column(String(256), nullable=False)
    body = Column(Text, nullable=True)
    attachments = Column(JSON, default=list)  # List of item IDs
    gold_amount = Column(Integer, default=0)
    is_read = Column(Boolean, default=False)
    is_system_mail = Column(Boolean, default=False)
    sent_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    expires_at = Column(DateTime, nullable=True)
    claimed_at = Column(DateTime, nullable=True)

    __table_args__ = (
        Index("idx_mail_to_unread", "to_character_id", "is_read"),
    )

    def __init__(self, **kwargs):
        super().__init__(**kwargs)
        if self.expires_at is None:
            config = get_config()
            self.expires_at = datetime.now(timezone.utc) + timedelta(days=config.MAIL_EXPIRY_DAYS)

    def to_dict(self):
        return {
            "id": self.id,
            "from_character_id": self.from_character_id,
            "to_character_id": self.to_character_id,
            "subject": self.subject,
            "body": self.body,
            "attachments": self.attachments,
            "gold_amount": self.gold_amount,
            "is_read": self.is_read,
            "is_system_mail": self.is_system_mail,
            "sent_at": self.sent_at.isoformat() if self.sent_at else None,
            "expires_at": self.expires_at.isoformat() if self.expires_at else None,
            "claimed_at": self.claimed_at.isoformat() if self.claimed_at else None,
        }

    def __repr__(self):
        return f"<Mail #{self.id} '{self.subject}'>"
