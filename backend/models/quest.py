"""
Aethermoor - Quest Models

Quest: Quest definitions with objectives and rewards
CharacterQuest: Character's quest progress
"""

from datetime import datetime, timezone, timedelta
from database import Base
from sqlalchemy import Column, Integer, String, Boolean, DateTime, JSON, Text, ForeignKey, Index
from sqlalchemy.orm import relationship


class Quest(Base):
    """
    Quest definition.
    """
    __tablename__ = "quests"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(128), nullable=False)
    type = Column(String(32), default="main", index=True)
    # Types: main, side, repeatable, daily, weekly, league, hidden
    chain_id = Column(String(64), nullable=True, index=True)
    chain_part = Column(Integer, default=1)
    chain_total = Column(Integer, default=1)
    requirements = Column(JSON, default=list)
    # Format: [{"type": "level", "value": 10}, {"type": "quest_completed", "quest_id": 5}]
    giver_npc_id = Column(Integer, ForeignKey("npcs.id"), nullable=True)
    objectives = Column(JSON, default=list)
    # Format: [{"type": "kill", "target": "wolf", "count": 10, "current": 0}, {"type": "collect", "item": "herb", "count": 5}]
    guide = Column(JSON, default=list)
    # Hints shown to the player
    rewards = Column(JSON, default=list)
    # Format: [{"type": "xp", "value": 500}, {"type": "item", "item_id": "..."}, {"type": "gold", "value": 100}]
    next_quest_id = Column(Integer, nullable=True)
    is_repeatable = Column(Boolean, default=False)
    repeat_cooldown = Column(Integer, default=0)  # seconds, 0 = not repeatable
    description = Column(Text, nullable=True)

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "type": self.type,
            "chain_id": self.chain_id,
            "chain_part": self.chain_part,
            "chain_total": self.chain_total,
            "requirements": self.requirements,
            "giver_npc_id": self.giver_npc_id,
            "objectives": self.objectives,
            "guide": self.guide,
            "rewards": self.rewards,
            "next_quest_id": self.next_quest_id,
            "is_repeatable": self.is_repeatable,
            "repeat_cooldown": self.repeat_cooldown,
            "description": self.description,
        }

    def __repr__(self):
        return f"<Quest {self.name} ({self.type})>"


class CharacterQuest(Base):
    """
    Character's progress on a quest.
    """
    __tablename__ = "character_quests"

    id = Column(Integer, primary_key=True, autoincrement=True)
    character_id = Column(Integer, ForeignKey("characters.id"), nullable=False, index=True)
    quest_id = Column(Integer, ForeignKey("quests.id"), nullable=False, index=True)
    status = Column(String(16), default="active", index=True)
    # Status: active, completed, failed, abandoned
    objectives = Column(JSON, default=list)
    # Current progress per objective: [{"index": 0, "current": 5, "target": 10}]
    started_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    completed_at = Column(DateTime, nullable=True)
    last_updated = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    __table_args__ = (
        Index("idx_char_quest_char_quest", "character_id", "quest_id", unique=True),
    )

    def update_objective(self, session, objective_index: int, progress: int):
        """Update progress on a specific objective."""
        for obj in self.objectives:
            if obj.get("index") == objective_index:
                obj["current"] = min(obj.get("target", 1), obj.get("current", 0) + progress)
                break
        self.last_updated = datetime.now(timezone.utc)
        session.flush()

    def is_complete(self) -> bool:
        """Check if all objectives are complete."""
        return all(obj.get("current", 0) >= obj.get("target", 1) for obj in self.objectives)

    def to_dict(self):
        return {
            "id": self.id,
            "character_id": self.character_id,
            "quest_id": self.quest_id,
            "status": self.status,
            "objectives": self.objectives,
            "started_at": self.started_at.isoformat() if self.started_at else None,
            "completed_at": self.completed_at.isoformat() if self.completed_at else None,
            "last_updated": self.last_updated.isoformat() if self.last_updated else None,
        }

    def __repr__(self):
        return f"<CharacterQuest char={self.character_id} quest={self.quest_id} {self.status}>"
