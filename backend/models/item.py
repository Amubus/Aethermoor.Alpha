"""
Aethermoor - Item Models

ItemTemplate: Base item definitions (weapons, armor, etc.)
Item: Actual item instances with UUIDs, mods, sockets, etc.
"""

import uuid
from datetime import datetime, timezone
from database import Base
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, Text, JSON, ForeignKey
from sqlalchemy.orm import relationship


class ItemTemplate(Base):
    """
    Base item template definitions.
    Templates define the base properties of item types
    (weapons, armor, accessories) without specific mods.
    """
    __tablename__ = "item_templates"

    id = Column(Integer, primary_key=True, autoincrement=True)
    template_id = Column(String(64), unique=True, nullable=False, index=True)
    name = Column(String(128), nullable=False)
    item_type = Column(String(32), nullable=False, index=True)
    # Types: weapon, body, gloves, boots, helmet, offhand, amulet, ring, belt
    base_type = Column(String(64), nullable=False)
    # Base types: longsword, plate_chest, iron_boots, etc.
    slot = Column(String(32), nullable=True)  # Equipment slot name
    base_damage_min = Column(Integer, default=0)
    base_damage_max = Column(Integer, default=0)
    base_armor = Column(Integer, default=0)
    base_evasion = Column(Integer, default=0)
    base_energy_shield = Column(Integer, default=0)
    base_block_chance = Column(Float, default=0.0)
    required_level = Column(Integer, default=1)
    required_str = Column(Integer, default=0)
    required_dex = Column(Integer, default=0)
    required_int = Column(Integer, default=0)
    max_sockets = Column(Integer, default=0)
    description = Column(Text, nullable=True)
    sprite_id = Column(String(64), nullable=True)
    is_unique_only = Column(Boolean, default=False)

    def to_dict(self):
        return {
            "template_id": self.template_id,
            "name": self.name,
            "item_type": self.item_type,
            "base_type": self.base_type,
            "slot": self.slot,
            "base_damage_min": self.base_damage_min,
            "base_damage_max": self.base_damage_max,
            "base_armor": self.base_armor,
            "base_evasion": self.base_evasion,
            "base_energy_shield": self.base_energy_shield,
            "base_block_chance": self.base_block_chance,
            "required_level": self.required_level,
            "required_str": self.required_str,
            "required_dex": self.required_dex,
            "required_int": self.required_int,
            "max_sockets": self.max_sockets,
            "description": self.description,
            "sprite_id": self.sprite_id,
        }

    def __repr__(self):
        return f"<ItemTemplate {self.template_id}>"


class Item(Base):
    """
    Actual item instance with UUID, owner, mods, sockets, etc.
    
    Each item is a unique instance generated from a template.
    Items track their full mod list, socket configuration,
    corruption state, and trade lock status.
    """
    __tablename__ = "items"

    id = Column(Integer, primary_key=True, autoincrement=True)
    uuid = Column(String(36), unique=True, nullable=False, index=True)
    template_id = Column(String(64), nullable=False, index=True)
    owner_id = Column(Integer, ForeignKey("characters.id"), nullable=True, index=True)
    
    # Rarity and level
    rarity = Column(String(16), default="normal", index=True)
    item_level = Column(Integer, default=1)
    name = Column(String(128), nullable=False)
    
    # Mods
    implicit_mods = Column(JSON, default=list)
    explicit_mods = Column(JSON, default=list)
    crafted_mods = Column(JSON, default=list)
    enchant_mods = Column(JSON, default=list)
    
    # Sockets and links
    sockets = Column(JSON, default=list)  # [0, 1, 2] where 0=red, 1=green, 2=blue
    linked_groups = Column(JSON, default=list)  # [(0, 1), (2, 3)]
    jewels = Column(JSON, default=list)  # Items socketed in jewel sockets
    
    # Quality and corruption
    quality = Column(Integer, default=0)
    corrupted = Column(Boolean, default=False)
    locked_mod_category = Column(String(32), nullable=True)  # For crafting lock
    
    # Metadata
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    created_by = Column(String(64), nullable=True)  # Source: drop, craft, vendor, quest
    trade_locked = Column(Boolean, default=False)
    identification_status = Column(String(16), default="identified")
    
    # Durability
    durability = Column(Integer, default=100)
    max_durability = Column(Integer, default=100)

    # Relationships
    owner = relationship("Character", foreign_keys=[owner_id], lazy="select")
    inventory_entries = relationship("Inventory", back_populates="item", lazy="select")

    def to_dict(self):
        return {
            "id": self.id,
            "uuid": self.uuid,
            "template_id": self.template_id,
            "owner_id": self.owner_id,
            "rarity": self.rarity,
            "item_level": self.item_level,
            "name": self.name,
            "implicit_mods": self.implicit_mods,
            "explicit_mods": self.explicit_mods,
            "crafted_mods": self.crafted_mods,
            "enchant_mods": self.enchant_mods,
            "sockets": self.sockets,
            "linked_groups": self.linked_groups,
            "jewels": self.jewels,
            "quality": self.quality,
            "corrupted": self.corrupted,
            "locked_mod_category": self.locked_mod_category,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "created_by": self.created_by,
            "trade_locked": self.trade_locked,
            "identification_status": self.identification_status,
            "durability": self.durability,
            "max_durability": self.max_durability,
        }

    def __repr__(self):
        return f"<Item {self.name} [{self.rarity}]>"
