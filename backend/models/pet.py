"""
Aethermoor - Pet Model
"""

from datetime import datetime, timezone
from database import Base
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, JSON, ForeignKey, Index
from sqlalchemy.orm import relationship


class Pet(Base):
    """
    Companion pet for a character.
    Pets can fight, gather, or provide cosmetic value.
    """
    __tablename__ = "pets"

    id = Column(Integer, primary_key=True, autoincrement=True)
    character_id = Column(Integer, ForeignKey("characters.id"), nullable=False, index=True)
    name = Column(String(64), nullable=False)
    pet_type = Column(String(32), nullable=False, index=True)
    # Types: combat, utility, cosmetic, gathering
    level = Column(Integer, default=1)
    xp = Column(Integer, default=0)
    loyalty = Column(Integer, default=50)  # 0-100
    stats = Column(JSON, default=dict)
    equipment = Column(JSON, default=list)
    skills = Column(JSON, default=list)
    is_active = Column(Boolean, default=False)
    follow_distance = Column(Float, default=3.0)
    behavior_mode = Column(String(16), default="follow")
    # Modes: follow, aggressive, defensive, passive, gather
    sprite_id = Column(String(64), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    character = relationship("Character", back_populates="pets", lazy="select")

    def to_dict(self):
        return {
            "id": self.id,
            "character_id": self.character_id,
            "name": self.name,
            "pet_type": self.pet_type,
            "level": self.level,
            "xp": self.xp,
            "loyalty": self.loyalty,
            "stats": self.stats,
            "equipment": self.equipment,
            "skills": self.skills,
            "is_active": self.is_active,
            "follow_distance": self.follow_distance,
            "behavior_mode": self.behavior_mode,
            "sprite_id": self.sprite_id,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }

    def __repr__(self):
        return f"<Pet {self.name} Lv.{self.level} {self.pet_type}>"
