"""
Aethermoor - Skill Models

SkillGem: Skill gem definitions with leveling
PassiveTreeNode: Passive skill tree nodes
CharacterPassiveAllocation: Character's passive tree choices
CharacterSkillGem: Character's learned skill gems
"""

from datetime import datetime, timezone
from database import Base
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, Text, JSON, ForeignKey, Index
from sqlalchemy.orm import relationship


class SkillGem(Base):
    """
    Skill gem definition.
    
    Skill gems grant active or passive abilities when socketed.
    They level up through use and can have quality.
    """
    __tablename__ = "skill_gems"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(128), nullable=False, index=True)
    gem_type = Column(String(16), nullable=False)
    # Types: active, support, aura, curse, movement, minion, trigger
    gem_class = Column(String(32), nullable=True)
    # Classes: attack, spell, curse, aura, movement, minion, warcry, golem, totem, trap, mine
    level = Column(Integer, default=1)
    max_level = Column(Integer, default=20)
    xp = Column(Integer, default=0)
    quality = Column(Integer, default=0)
    required_level = Column(Integer, default=1)
    required_str = Column(Integer, default=0)
    required_dex = Column(Integer, default=0)
    required_int = Column(Integer, default=0)
    mana_cost = Column(Integer, default=0)
    cooldown = Column(Float, default=0.0)  # seconds
    cast_time = Column(Float, default=0.0)  # seconds
    damage_effectiveness = Column(Float, default=1.0)
    description = Column(Text, nullable=True)
    sprite_id = Column(String(64), nullable=True)
    is_vaal = Column(Boolean, default=False)
    is_exclusive = Column(Boolean, default=False)
    exclusive_class = Column(String(32), nullable=True)
    tags = Column(JSON, default=list)

    def xp_to_next_level(self) -> int:
        """Calculate XP needed for next gem level."""
        return self.level * 200 + (self.level ** 2) * 50

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "gem_type": self.gem_type,
            "gem_class": self.gem_class,
            "level": self.level,
            "max_level": self.max_level,
            "xp": self.xp,
            "xp_to_next": self.xp_to_next_level(),
            "quality": self.quality,
            "required_level": self.required_level,
            "required_str": self.required_str,
            "required_dex": self.required_dex,
            "required_int": self.required_int,
            "mana_cost": self.mana_cost,
            "cooldown": self.cooldown,
            "cast_time": self.cast_time,
            "damage_effectiveness": self.damage_effectiveness,
            "description": self.description,
            "is_vaal": self.is_vaal,
            "is_exclusive": self.is_exclusive,
            "tags": self.tags,
        }

    def __repr__(self):
        return f"<SkillGem {self.name} Lv.{self.level}>"


class PassiveTreeNode(Base):
    """
    Passive skill tree node definition.
    
    Each node grants stat bonuses or special effects.
    Nodes are connected to form the passive skill tree graph.
    """
    __tablename__ = "passive_tree_nodes"

    id = Column(Integer, primary_key=True, autoincrement=True)
    node_id = Column(String(32), unique=True, nullable=False, index=True)
    name = Column(String(128), nullable=True)
    node_type = Column(String(16), default="normal", index=True)
    # Types: normal, notable, keystone, jewel_socket, ascendancy
    position_x = Column(Float, default=0.0)
    position_y = Column(Float, default=0.0)
    stat_bonuses = Column(JSON, default=list)
    # Format: [{"stat": "strength", "value": 10}, {"stat": "life_percent", "value": 5}]
    is_keystone = Column(Boolean, default=False)
    is_notable = Column(Boolean, default=False)
    is_jewel_socket = Column(Boolean, default=False)
    ascendancy_class = Column(String(32), nullable=True)
    connections = Column(JSON, default=list)  # List of connected node_ids
    icon = Column(String(64), nullable=True)
    description = Column(Text, nullable=True)

    def to_dict(self):
        return {
            "node_id": self.node_id,
            "name": self.name,
            "node_type": self.node_type,
            "position_x": self.position_x,
            "position_y": self.position_y,
            "stat_bonuses": self.stat_bonuses,
            "is_keystone": self.is_keystone,
            "is_notable": self.is_notable,
            "is_jewel_socket": self.is_jewel_socket,
            "ascendancy_class": self.ascendancy_class,
            "connections": self.connections,
            "icon": self.icon,
            "description": self.description,
        }

    def __repr__(self):
        return f"<PassiveTreeNode {self.node_id}>"


class CharacterPassiveAllocation(Base):
    """
    Tracks which passive nodes a character has allocated.
    """
    __tablename__ = "character_passive_allocations"

    id = Column(Integer, primary_key=True, autoincrement=True)
    character_id = Column(Integer, ForeignKey("characters.id"), nullable=False, index=True)
    node_id = Column(String(32), nullable=False, index=True)
    allocated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    is_ascendancy = Column(Boolean, default=False)

    character = relationship("Character", back_populates="passive_allocations", lazy="select")

    __table_args__ = (
        Index("idx_passive_char_node", "character_id", "node_id", unique=True),
    )

    def to_dict(self):
        return {
            "id": self.id,
            "character_id": self.character_id,
            "node_id": self.node_id,
            "allocated_at": self.allocated_at.isoformat() if self.allocated_at else None,
            "is_ascendancy": self.is_ascendancy,
        }

    def __repr__(self):
        return f"<CharacterPassiveAllocation char={self.character_id} node={self.node_id}>"


class CharacterSkillGem(Base):
    """
    A skill gem owned by a character.
    Tracks gem level, XP, quality, and socket assignment.
    """
    __tablename__ = "character_skill_gems"

    id = Column(Integer, primary_key=True, autoincrement=True)
    character_id = Column(Integer, ForeignKey("characters.id"), nullable=False, index=True)
    gem_template_id = Column(Integer, ForeignKey("skill_gems.id"), nullable=False, index=True)
    level = Column(Integer, default=1)
    xp = Column(Integer, default=0)
    quality = Column(Integer, default=0)
    socketed_in_item = Column(Integer, ForeignKey("items.id"), nullable=True)
    socket_index = Column(Integer, default=0)
    is_enabled = Column(Boolean, default=True)
    acquired_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    character = relationship("Character", back_populates="skill_gems", lazy="select")

    __table_args__ = (
        Index("idx_char_gem_char_template", "character_id", "gem_template_id", unique=True),
    )

    def to_dict(self):
        return {
            "id": self.id,
            "character_id": self.character_id,
            "gem_template_id": self.gem_template_id,
            "level": self.level,
            "xp": self.xp,
            "quality": self.quality,
            "socketed_in_item": self.socketed_in_item,
            "socket_index": self.socket_index,
            "is_enabled": self.is_enabled,
        }

    def __repr__(self):
        return f"<CharacterSkillGem gem={self.gem_template_id} Lv.{self.level}>"
