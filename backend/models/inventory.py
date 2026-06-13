"""
Aethermoor - Inventory & Equipment Models

Inventory: Character's backpack/stash item slots
Equipment: Currently equipped items by slot
StashTab: Additional storage tabs
"""

from datetime import datetime, timezone
from database import Base
from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey, Index
from sqlalchemy.orm import relationship
from config import get_config


class Inventory(Base):
    """
    Inventory slot for a character.
    
    Each row represents one item in one slot of the character's
    inventory, stash, or equipment. The slot_type determines
    where the item is stored.
    """
    __tablename__ = "inventory"

    id = Column(Integer, primary_key=True, autoincrement=True)
    character_id = Column(Integer, ForeignKey("characters.id"), nullable=False, index=True)
    item_id = Column(Integer, ForeignKey("items.id"), nullable=False, index=True)
    slot_type = Column(String(16), nullable=False, index=True)
    # Types: inventory, stash, equipped, jewel_socket
    slot_index = Column(Integer, default=0)  # Position within the slot type
    tab_index = Column(Integer, default=0)  # Stash tab index (for stash items)
    quantity = Column(Integer, default=1)  # For stackable items
    equipped_to = Column(Integer, nullable=True)  # Character ID if equipped
    item_type = Column(String(32), nullable=True)  # Denormalized: weapon, armor, jewel, flask, etc.
    meta_data = Column(String(128), nullable=True)  # Jewel socket node_id, quest data, etc.

    character = relationship("Character", back_populates="inventory_items", foreign_keys=[character_id], lazy="select")
    item = relationship("Item", back_populates="inventory_entries", lazy="select")

    __table_args__ = (
        Index("idx_inventory_char_slot", "character_id", "slot_type", "slot_index"),
    )

    def to_dict(self):
        return {
            "id": self.id,
            "character_id": self.character_id,
            "item_id": self.item_id,
            "slot_type": self.slot_type,
            "slot_index": self.slot_index,
            "tab_index": self.tab_index,
            "quantity": self.quantity,
            "equipped_to": self.equipped_to,
            "item_type": self.item_type,
            "meta_data": self.meta_data,
        }

    def __repr__(self):
        return f"<Inventory {self.slot_type}[{self.slot_index}] item={self.item_id}>"


class Equipment(Base):
    """
    Currently equipped items for a character.
    
    Tracks which item is in which equipment slot.
    This is a convenience table for quick equipment lookups.
    """
    __tablename__ = "equipment"

    id = Column(Integer, primary_key=True, autoincrement=True)
    character_id = Column(Integer, ForeignKey("characters.id"), nullable=False, index=True)
    slot_name = Column(String(32), nullable=False, index=True)
    # Slots: main_hand, off_hand, helmet, body, gloves, boots, amulet, ring_1, ring_2, belt
    item_id = Column(Integer, ForeignKey("items.id"), nullable=False)

    character = relationship("Character", back_populates="equipment", lazy="select")

    __table_args__ = (
        Index("idx_equipment_char_slot", "character_id", "slot_name", unique=True),
    )

    def to_dict(self):
        return {
            "id": self.id,
            "character_id": self.character_id,
            "slot_name": self.slot_name,
            "item_id": self.item_id,
        }

    def __repr__(self):
        return f"<Equipment {self.slot_name} item={self.item_id}>"


class StashTab(Base):
    """
    Stash tab for account-wide storage.
    
    Stash tabs are shared across all characters on an account.
    Players can unlock additional tabs.
    """
    __tablename__ = "stash_tabs"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    tab_index = Column(Integer, nullable=False)
    name = Column(String(64), default="Stash Tab")
    tab_type = Column(String(16), default="normal")
    # Types: normal, currency, map, essence, divination
    is_public = Column(Boolean, default=False)
    public_note = Column(String(256), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    __table_args__ = (
        Index("idx_stash_user_index", "user_id", "tab_index", unique=True),
    )

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "tab_index": self.tab_index,
            "name": self.name,
            "tab_type": self.tab_type,
            "is_public": self.is_public,
            "public_note": self.public_note,
        }

    def __repr__(self):
        return f"<StashTab {self.name}>"
