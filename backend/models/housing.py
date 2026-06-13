"""
Aethermoor - Housing Model
"""

from datetime import datetime, timezone
from database import Base
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, JSON, ForeignKey, Index
from sqlalchemy.orm import relationship


class Housing(Base):
    """
    Player-owned housing instance.
    """
    __tablename__ = "housing"

    id = Column(Integer, primary_key=True, autoincrement=True)
    character_id = Column(Integer, ForeignKey("characters.id"), nullable=False, index=True)
    zone_id = Column(String(64), nullable=False)
    name = Column(String(128), default="My House")
    level = Column(Integer, default=1)
    decorations = Column(JSON, default=list)
    # Format: [{"item_id": "...", "position_x": 0, "position_y": 0, "rotation": 0}]
    crafting_stations = Column(JSON, default=list)
    # Format: [{"type": "alchemy", "level": 1}, {"type": "blacksmithing", "level": 2}]
    portal_enabled = Column(Boolean, default=True)
    last_visited = Column(DateTime, nullable=True)

    character = relationship("Character", back_populates="housing", lazy="select")

    def to_dict(self):
        return {
            "id": self.id,
            "character_id": self.character_id,
            "zone_id": self.zone_id,
            "name": self.name,
            "level": self.level,
            "decorations": self.decorations,
            "crafting_stations": self.crafting_stations,
            "portal_enabled": self.portal_enabled,
            "last_visited": self.last_visited.isoformat() if self.last_visited else None,
        }

    def __repr__(self):
        return f"<Housing {self.name} Lv.{self.level}>"
