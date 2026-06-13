"""
Aethermoor - Gathering Models

GatheringNode: Resource nodes in the world (herbs, minerals, etc.)
Proficiency: Character proficiency levels for gathering professions
"""

from datetime import datetime, timezone
from database import Base
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey, Index
from sqlalchemy.orm import relationship


class GatheringNode(Base):
    """
    A gathering node in the world (herb, mineral deposit, etc.).
    
    Nodes are placed during zone generation and respawn based on
    the zone's configuration. Each node has a type, rarity, and
    proficiency requirement.
    """
    __tablename__ = "gathering_nodes"

    id = Column(Integer, primary_key=True, autoincrement=True)
    zone_id = Column(String(64), nullable=False, index=True)
    node_type = Column(String(32), nullable=False, index=True)
    # Types: herb, mineral, wood, fungus, crystal, shell
    node_subtype = Column(String(64), nullable=False)
    # Subtypes: specific herb/mineral names (e.g., "silverleaf", "iron_ore")
    position_x = Column(Float, default=0.0)
    position_y = Column(Float, default=0.0)
    rarity = Column(String(16), default="common", index=True)
    # Rarity: common, uncommon, rare, epic, legendary
    min_proficiency = Column(Integer, default=0)
    respawn_time = Column(Integer, default=180)  # seconds
    respawn_variance = Column(Integer, default=30)  # +/- seconds
    yield_min = Column(Integer, default=1)
    yield_max = Column(Integer, default=3)
    is_depleted = Column(Boolean, default=False)
    depleted_at = Column(DateTime, nullable=True)
    respawn_at = Column(DateTime, nullable=True)
    sprite_id = Column(String(64), nullable=True)

    __table_args__ = (
        Index("idx_gathering_zone_depleted", "zone_id", "is_depleted"),
    )

    def deplete(self, session):
        """Mark this node as depleted and schedule respawn."""
        from datetime import timedelta
        from utils.helpers import now_utc
        import random
        
        self.is_depleted = True
        self.depleted_at = now_utc()
        variance = random.randint(-self.respawn_variance, self.respawn_variance)
        self.respawn_at = now_utc() + timedelta(seconds=max(30, self.respawn_time + variance))
        session.flush()

    def respawn(self, session):
        """Mark this node as available again."""
        self.is_depleted = False
        self.depleted_at = None
        self.respawn_at = None
        session.flush()

    def to_dict(self):
        return {
            "id": self.id,
            "zone_id": self.zone_id,
            "node_type": self.node_type,
            "node_subtype": self.node_subtype,
            "position_x": self.position_x,
            "position_y": self.position_y,
            "rarity": self.rarity,
            "min_proficiency": self.min_proficiency,
            "is_depleted": self.is_depleted,
            "respawn_at": self.respawn_at.isoformat() if self.respawn_at else None,
            "sprite_id": self.sprite_id,
        }

    def __repr__(self):
        return f"<GatheringNode {self.node_subtype} at ({self.position_x}, {self.position_y})>"


class Proficiency(Base):
    """
    Character proficiency level for a gathering/crafting profession.
    
    Each character has separate proficiency levels for each type.
    Proficiency increases through use and unlocks better resources.
    """
    __tablename__ = "proficiencies"

    id = Column(Integer, primary_key=True, autoincrement=True)
    character_id = Column(Integer, ForeignKey("characters.id"), nullable=False, index=True)
    proficiency_type = Column(String(32), nullable=False, index=True)
    # Types: herbalism, mining, blacksmithing, enchanting, cooking, fishing, alchemy, jewelcrafting
    level = Column(Integer, default=1)
    xp = Column(Integer, default=0)
    total_actions = Column(Integer, default=0)
    rare_finds = Column(Integer, default=0)

    character = relationship("Character", back_populates="proficiencies", lazy="select")

    __table_args__ = (
        Index("idx_proficiency_char_type", "character_id", "proficiency_type", unique=True),
    )

    def add_xp(self, session, xp_amount: int, is_rare: bool = False):
        """
        Add XP to this proficiency and level up if threshold reached.
        XP to next level = current_level * 100
        """
        self.xp += xp_amount
        self.total_actions += 1
        if is_rare:
            self.rare_finds += 1
        
        # Level up check
        xp_needed = self.level * 100
        while self.xp >= xp_needed and self.level < 100:
            self.xp -= xp_needed
            self.level += 1
            xp_needed = self.level * 100
        
        session.flush()

    def xp_to_next_level(self) -> int:
        """Calculate XP needed for the next level."""
        return self.level * 100

    def to_dict(self):
        return {
            "id": self.id,
            "character_id": self.character_id,
            "proficiency_type": self.proficiency_type,
            "level": self.level,
            "xp": self.xp,
            "xp_to_next": self.xp_to_next_level(),
            "total_actions": self.total_actions,
            "rare_finds": self.rare_finds,
        }

    def __repr__(self):
        return f"<Proficiency {self.proficiency_type} Lv.{self.level}>"
