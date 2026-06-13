"""
Aethermoor - Reputation Models

Faction: Faction definitions with reputation tiers
CharacterReputation: Character's standing with each faction
"""

from datetime import datetime, timezone
from database import Base
from sqlalchemy import Column, Integer, String, Float, DateTime, JSON, Text, ForeignKey, Index
from sqlalchemy.orm import relationship
from config import get_config


class Faction(Base):
    """
    Faction definition with reputation tiers.
    """
    __tablename__ = "factions"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(64), unique=True, nullable=False)
    description = Column(Text, nullable=True)
    reputation_tiers = Column(JSON, default=list)
    # Format: [{"name": "hated", "min_points": 0}, {"name": "neutral", "min_points": 3000}, ...]
    sprite_id = Column(String(64), nullable=True)

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "description": self.description,
            "reputation_tiers": self.reputation_tiers,
            "sprite_id": self.sprite_id,
        }

    def __repr__(self):
        return f"<Faction {self.name}>"


class CharacterReputation(Base):
    """
    Character's reputation with a faction.
    """
    __tablename__ = "character_reputation"

    id = Column(Integer, primary_key=True, autoincrement=True)
    character_id = Column(Integer, ForeignKey("characters.id"), nullable=False, index=True)
    faction_id = Column(Integer, ForeignKey("factions.id"), nullable=False, index=True)
    points = Column(Integer, default=0)
    tier = Column(String(16), default="neutral")
    last_updated = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    __table_args__ = (
        Index("idx_rep_char_faction", "character_id", "faction_id", unique=True),
    )

    def update_tier(self, session):
        """Update the tier based on current points."""
        tiers = get_config().REPUTATION_TIERS
        current_tier = "hated"
        for tier_name, min_points in sorted(tiers.items(), key=lambda x: x[1]):
            if self.points >= min_points:
                current_tier = tier_name
        self.tier = current_tier
        session.flush()

    def add_points(self, session, amount: int):
        """Add reputation points and update tier."""
        self.points = max(0, self.points + amount)
        self.update_tier(session)

    def to_dict(self):
        return {
            "id": self.id,
            "character_id": self.character_id,
            "faction_id": self.faction_id,
            "points": self.points,
            "tier": self.tier,
            "last_updated": self.last_updated.isoformat() if self.last_updated else None,
        }

    def __repr__(self):
        return f"<CharacterReputation char={self.character_id} faction={self.faction_id} {self.tier}>"
