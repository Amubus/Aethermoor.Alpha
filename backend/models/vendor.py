"""
Aethermoor - Vendor Model

Vendor NPCs with inventory, restocking, and reputation-based pricing.
"""

from datetime import datetime, timezone
from database import Base
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, JSON, Text, ForeignKey, Index


class Vendor(Base):
    """
    Vendor NPC definition.
    """
    __tablename__ = "vendors"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(128), nullable=False)
    type = Column(String(32), nullable=False, index=True)
    # Types: weapons, armor, general, potions, gems, crafting, special
    zone_id = Column(String(64), nullable=False, index=True)
    position_x = Column(Float, default=0.0)
    position_y = Column(Float, default=0.0)
    sprite_id = Column(String(64), nullable=True)
    faction_id = Column(Integer, ForeignKey("factions.id"), nullable=True)
    reputation_required = Column(Integer, default=0)
    inventory = Column(JSON, default=list)
    # Format: [{"item_template_id": "...", "quantity": 10, "price": 100, "restock_interval": 3600}]
    restock_interval = Column(Integer, default=3600)  # seconds
    is_hidden = Column(Boolean, default=False)
    discovery_conditions = Column(JSON, default=list)
    # Format: [{"type": "quest_completed", "quest_id": 10}]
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
            "faction_id": self.faction_id,
            "reputation_required": self.reputation_required,
            "inventory": self.inventory,
            "restock_interval": self.restock_interval,
            "is_hidden": self.is_hidden,
            "discovery_conditions": self.discovery_conditions,
            "description": self.description,
        }

    def __repr__(self):
        return f"<Vendor {self.name} ({self.type})>"
