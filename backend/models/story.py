"""
Aethermoor - Story Models

StoryProgress: Character's story/act progression
Cutscene: Cutscene definitions and completion tracking
"""

from datetime import datetime, timezone
from database import Base
from sqlalchemy import Column, Integer, String, Boolean, DateTime, JSON, Text, ForeignKey, Index


class StoryProgress(Base):
    """
    Tracks a character's progression through the story/acts.
    """
    __tablename__ = "story_progress"

    id = Column(Integer, primary_key=True, autoincrement=True)
    character_id = Column(Integer, ForeignKey("characters.id"), nullable=False, index=True)
    current_act = Column(Integer, default=1)
    current_step = Column(String(64), default="intro")
    completed_acts = Column(JSON, default=list)
    completed_steps = Column(JSON, default=list)
    story_flags = Column(JSON, default=dict)
    # Format: {"met_blacksmith": True, "found_artifact": False}
    last_updated = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    def advance_step(self, session, step: str):
        """Advance to the next story step."""
        if self.current_step:
            self.completed_steps.append(self.current_step)
        self.current_step = step
        self.last_updated = datetime.now(timezone.utc)
        session.flush()

    def advance_act(self, session, act_number: int):
        """Advance to a new act."""
        if self.current_act:
            self.completed_acts.append(self.current_act)
        self.current_act = act_number
        self.current_step = "intro"
        self.last_updated = datetime.now(timezone.utc)
        session.flush()

    def set_flag(self, session, flag: str, value: bool = True):
        """Set a story flag."""
        self.story_flags[flag] = value
        self.last_updated = datetime.now(timezone.utc)
        session.flush()

    def get_flag(self, flag: str, default: bool = False) -> bool:
        """Get a story flag value."""
        return self.story_flags.get(flag, default)

    def to_dict(self):
        return {
            "id": self.id,
            "character_id": self.character_id,
            "current_act": self.current_act,
            "current_step": self.current_step,
            "completed_acts": self.completed_acts,
            "completed_steps": self.completed_steps,
            "story_flags": self.story_flags,
            "last_updated": self.last_updated.isoformat() if self.last_updated else None,
        }

    def __repr__(self):
        return f"<StoryProgress Act {self.current_act} Step {self.current_step}>"


class Cutscene(Base):
    """
    Cutscene definition.
    """
    __tablename__ = "cutscenes"

    id = Column(Integer, primary_key=True, autoincrement=True)
    cutscene_id = Column(String(64), unique=True, nullable=False, index=True)
    name = Column(String(128), nullable=False)
    act = Column(Integer, default=1)
    trigger_type = Column(String(32), default="story")
    # Types: story, zone_enter, boss_defeat, item_pickup, dialogue
    trigger_conditions = Column(JSON, default=list)
    # Format: [{"type": "quest_completed", "quest_id": 5}]
    content = Column(JSON, default=list)
    # Format: [{"type": "dialogue", "speaker": "NPC", "text": "..."}, {"type": "camera", "target": "boss"}]
    is_skippable = Column(Boolean, default=True)
    required_for_progression = Column(Boolean, default=False)
    description = Column(Text, nullable=True)

    def to_dict(self):
        return {
            "id": self.id,
            "cutscene_id": self.cutscene_id,
            "name": self.name,
            "act": self.act,
            "trigger_type": self.trigger_type,
            "trigger_conditions": self.trigger_conditions,
            "content": self.content,
            "is_skippable": self.is_skippable,
            "required_for_progression": self.required_for_progression,
            "description": self.description,
        }

    def __repr__(self):
        return f"<Cutscene {self.name}>"
