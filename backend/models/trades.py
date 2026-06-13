"""
Aethermoor - Trade Model

Player-to-player trade sessions.
"""

from datetime import datetime, timezone
from database import Base
from sqlalchemy import Column, Integer, String, Boolean, DateTime, JSON, Text, ForeignKey, Index


class Trade(Base):
    """
    A trade session between two players.
    """
    __tablename__ = "trades"

    id = Column(Integer, primary_key=True, autoincrement=True)
    player_a_id = Column(Integer, ForeignKey("characters.id"), nullable=False, index=True)
    player_b_id = Column(Integer, ForeignKey("characters.id"), nullable=False, index=True)
    player_a_items = Column(JSON, default=list)  # Item IDs offered by A
    player_b_items = Column(JSON, default=list)  # Item IDs offered by B
    player_a_gold = Column(Integer, default=0)  # Gold offered by A
    player_b_gold = Column(Integer, default=0)  # Gold offered by B
    status = Column(String(16), default="pending", index=True)
    # Status: pending, accepted, completed, cancelled
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    completed_at = Column(DateTime, nullable=True)

    __table_args__ = (
        Index("idx_trade_players", "player_a_id", "player_b_id"),
    )

    def to_dict(self):
        return {
            "id": self.id,
            "player_a_id": self.player_a_id,
            "player_b_id": self.player_b_id,
            "player_a_items": self.player_a_items,
            "player_b_items": self.player_b_items,
            "player_a_gold": self.player_a_gold,
            "player_b_gold": self.player_b_gold,
            "status": self.status,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "completed_at": self.completed_at.isoformat() if self.completed_at else None,
        }

    def __repr__(self):
        return f"<Trade #{self.id} {self.player_a_id} <-> {self.player_b_id}>"
