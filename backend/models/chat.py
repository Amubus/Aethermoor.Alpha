"""
Aethermoor - Chat Message Model
"""

from datetime import datetime, timezone
from database import Base
from sqlalchemy import Column, Integer, String, Text, DateTime, Boolean, ForeignKey, Index, Float


class ChatMessage(Base):
    """
    Chat message stored for history and moderation.
    """
    __tablename__ = "chat_messages"

    id = Column(Integer, primary_key=True, autoincrement=True)
    channel = Column(String(32), nullable=False, index=True)
    # Channels: local, global, trade, guild, party, whisper, system
    sender_id = Column(Integer, ForeignKey("characters.id"), nullable=False, index=True)
    content = Column(Text, nullable=False)
    position_x = Column(Float, nullable=True)
    position_y = Column(Float, nullable=True)
    zone_id = Column(String(64), nullable=True)
    timestamp = Column(DateTime, default=lambda: datetime.now(timezone.utc), index=True)
    is_flagged = Column(Boolean, default=False)
    flag_reason = Column(String(128), nullable=True)

    __table_args__ = (
        Index("idx_chat_channel_time", "channel", "timestamp"),
        Index("idx_chat_zone", "zone_id", "timestamp"),
    )

    def to_dict(self):
        return {
            "id": self.id,
            "channel": self.channel,
            "sender_id": self.sender_id,
            "content": self.content,
            "position_x": self.position_x,
            "position_y": self.position_y,
            "zone_id": self.zone_id,
            "timestamp": self.timestamp.isoformat() if self.timestamp else None,
            "is_flagged": self.is_flagged,
            "flag_reason": self.flag_reason,
        }

    def __repr__(self):
        return f"<ChatMessage [{self.channel}] {self.content[:50]}>"
