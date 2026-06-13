"""
Aethermoor - NPC Model
"""

from datetime import datetime, timezone
from database import Base
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, JSON, Text, ForeignKey, Index


class NPC(Base):
    """
    Non-player character in the world.
    NPCs provide quests, services, dialogue, and lore.
    """
    __tablename__ = "npcs"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(128), nullable=False)
    type = Column(String(32), nullable=False, index=True)
    # Types: vendor, quest_giver, trainer, lore, service, invisible
    zone_id = Column(String(64), nullable=False, index=True)
    position_x = Column(Float, default=0.0)
    position_y = Column(Float, default=0.0)
    sprite_id = Column(String(64), nullable=True)
    dialogue = Column(JSON, default=list)
    # Format: [{"trigger": "greeting", "text": "Welcome, traveler.", "responses": [...]}]
    services = Column(JSON, default=list)
    # Format: ["vendor", "quest", "crafting", "teleport", "repair"]
    conditions = Column(JSON, default=list)
    # Format: [{"type": "quest_completed", "quest_id": 5}, {"type": "reputation", "faction_id": 1, "min_tier": "friendly"}]
    faction_id = Column(Integer, ForeignKey("factions.id"), nullable=True)
    is_discoverable = Column(Boolean, default=True)
    description = Column(Text, nullable=True)

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "type": self.type,
            "zone_id": self.zone_id,
            "position_x": self.position_x,
            "position_y": self.position_y,
            "sprite_id": self.sprite_id,
            "dialogue": self.dialogue,
            "services": self.services,
            "conditions": self.conditions,
            "faction_id": self.faction_id,
            "is_discoverable": self.is_discoverable,
            "description": self.description,
        }

    def __repr__(self):
        return f"<NPC {self.name} ({self.type})>"
