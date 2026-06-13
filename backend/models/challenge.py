"""
Aethermoor - Challenge Models

Challenge: Global challenge definitions
ChallengeProgress: Character's progress on challenges
"""

from datetime import datetime, timezone
from database import Base
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, JSON, Text, ForeignKey, Index
from sqlalchemy.orm import relationship


class Challenge(Base):
    """
    Global challenge definition.
    """
    __tablename__ = "challenges"

    id = Column(Integer, primary_key=True, autoincrement=True)
    type = Column(String(32), nullable=False, index=True)
    # Types: kill, explore, craft, gather, trade, league, seasonal
    title = Column(String(128), nullable=False)
    description = Column(Text, nullable=True)
    objectives = Column(JSON, default=list)
    # Format: [{"type": "kill_monsters", "target": 1000, "monster_type": "any"}]
    rewards = Column(JSON, default=list)
    # Format: [{"type": "item", "item_id": "..."}, {"type": "title", "title": "Champion"}]
    start_time = Column(DateTime, nullable=True)
    end_time = Column(DateTime, nullable=True)
    is_active = Column(Boolean, default=True)

    def to_dict(self):
        return {
            "id": self.id,
            "type": self.type,
            "title": self.title,
            "description": self.description,
            "objectives": self.objectives,
            "rewards": self.rewards,
            "start_time": self.start_time.isoformat() if self.start_time else None,
            "end_time": self.end_time.isoformat() if self.end_time else None,
            "is_active": self.is_active,
        }

    def __repr__(self):
        return f"<Challenge {self.title}>"


class ChallengeProgress(Base):
    """
    Character's progress on a specific challenge.
    """
    __tablename__ = "challenge_progress"

    id = Column(Integer, primary_key=True, autoincrement=True)
    character_id = Column(Integer, ForeignKey("characters.id"), nullable=False, index=True)
    challenge_id = Column(Integer, ForeignKey("challenges.id"), nullable=False, index=True)
    progress = Column(JSON, default=list)
    # Format: [{"objective_index": 0, "current": 500, "target": 1000}]
    is_completed = Column(Boolean, default=False)
    completed_at = Column(DateTime, nullable=True)
    reward_claimed = Column(Boolean, default=False)
    started_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    __table_args__ = (
        Index("idx_challenge_progress_char", "character_id", "challenge_id", unique=True),
    )

    def to_dict(self):
        return {
            "id": self.id,
            "character_id": self.character_id,
            "challenge_id": self.challenge_id,
            "progress": self.progress,
            "is_completed": self.is_completed,
            "completed_at": self.completed_at.isoformat() if self.completed_at else None,
            "reward_claimed": self.reward_claimed,
            "started_at": self.started_at.isoformat() if self.started_at else None,
        }

    def __repr__(self):
        return f"<ChallengeProgress char={self.character_id} challenge={self.challenge_id}>"
