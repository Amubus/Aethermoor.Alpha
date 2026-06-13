"""
Aethermoor - Codex Entry Model

Tracks discoveries made by characters.
"""

from datetime import datetime, timezone
from database import Base
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, JSON, Text, ForeignKey, Index


class CodexEntry(Base):
    """
    A codex entry discovered by a character.
    The codex tracks monsters, items, zones, lore, and recipes discovered.
    """
    __tablename__ = "codex_entries"

    id = Column(Integer, primary_key=True, autoincrement=True)
    entry_type = Column(String(32), nullable=False, index=True)
    # Types: monster, item, zone, lore, recipe, npc, boss
    entry_id = Column(String(64), nullable=False, index=True)
    character_id = Column(Integer, ForeignKey("characters.id"), nullable=False, index=True)
    discovery_level = Column(Integer, default=1)
    # Levels: 1=seen, 2=killed/used, 3=mastered
    discovered_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    last_updated = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    notes = Column(JSON, default=list)
    # Player-added notes

    __table_args__ = (
        Index("idx_codex_char_type_entry", "character_id", "entry_type", "entry_id", unique=True),
    )

    def to_dict(self):
        return {
            "id": self.id,
            "entry_type": self.entry_type,
            "entry_id": self.entry_id,
            "character_id": self.character_id,
            "discovery_level": self.discovery_level,
            "discovered_at": self.discovered_at.isoformat() if self.discovered_at else None,
            "last_updated": self.last_updated.isoformat() if self.last_updated else None,
            "notes": self.notes,
        }

    def __repr__(self):
        return f"<CodexEntry {self.entry_type}:{self.entry_id} Lv.{self.discovery_level}>"
