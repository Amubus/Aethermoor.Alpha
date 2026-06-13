"""
Aethermoor - Monster Models

MonsterTemplate: Base monster definitions
MonsterSpawn: Active monster instances in the world
"""

from datetime import datetime, timezone
from database import Base
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, Text, JSON, ForeignKey, Index
from sqlalchemy.orm import relationship


class MonsterTemplate(Base):
    """
    Monster template definition.
    
    Templates define the base properties of monster types.
    Actual monster instances are created from templates during zone generation.
    """
    __tablename__ = "monster_templates"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(128), nullable=False)
    theme = Column(String(32), nullable=False, index=True)
    monster_class = Column(String(32), nullable=False)
    # Classes: normal, magic, rare, unique, boss
    
    # Base stats (at level 1)
    base_level = Column(Integer, default=1)
    level_range_min = Column(Integer, default=1)
    level_range_max = Column(Integer, default=10)
    base_hp = Column(Integer, default=50)
    base_damage = Column(Integer, default=10)
    base_armor = Column(Integer, default=0)
    base_evasion = Column(Integer, default=0)
    base_accuracy = Column(Integer, default=100)
    base_attack_speed = Column(Float, default=1.0)
    base_movement_speed = Column(Float, default=2.5)
    
    # AI and behavior
    ai_type = Column(String(32), default="aggressive")
    aggro_range = Column(Float, default=15.0)
    deaggro_range = Column(Float, default=25.0)
    
    # Abilities
    abilities = Column(JSON, default=list)
    resistances = Column(JSON, default=dict)
    weaknesses = Column(JSON, default=dict)
    
    # Drops
    drops = Column(JSON, default=list)
    unique_chance = Column(Float, default=0.001)
    rare_chance = Column(Float, default=0.02)
    magic_chance = Column(Float, default=0.10)
    
    # Visual/audio
    sprite_id = Column(String(64), nullable=True)
    size = Column(Float, default=1.0)
    sound_id = Column(String(64), nullable=True)
    corpse_type = Column(String(32), default="humanoid")
    is_raisable = Column(Boolean, default=False)
    
    description = Column(Text, nullable=True)

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "theme": self.theme,
            "monster_class": self.monster_class,
            "base_level": self.base_level,
            "level_range_min": self.level_range_min,
            "level_range_max": self.level_range_max,
            "base_hp": self.base_hp,
            "base_damage": self.base_damage,
            "base_armor": self.base_armor,
            "base_evasion": self.base_evasion,
            "base_accuracy": self.base_accuracy,
            "base_attack_speed": self.base_attack_speed,
            "base_movement_speed": self.base_movement_speed,
            "ai_type": self.ai_type,
            "aggro_range": self.aggro_range,
            "deaggro_range": self.deaggro_range,
            "abilities": self.abilities,
            "resistances": self.resistances,
            "weaknesses": self.weaknesses,
            "drops": self.drops,
            "sprite_id": self.sprite_id,
            "size": self.size,
            "corpse_type": self.corpse_type,
            "is_raisable": self.is_raisable,
            "description": self.description,
        }

    def __repr__(self):
        return f"<MonsterTemplate {self.name} ({self.theme})>"


class MonsterSpawn(Base):
    """
    Active monster instance in the world.
    
    Each spawn is a specific monster at a specific position
    in a specific zone instance.
    """
    __tablename__ = "monster_spawns"

    id = Column(Integer, primary_key=True, autoincrement=True)
    template_id = Column(Integer, ForeignKey("monster_templates.id"), nullable=False, index=True)
    zone_instance_id = Column(String(64), nullable=False, index=True)
    monster_level = Column(Integer, default=1)
    
    # Current state
    current_hp = Column(Integer, default=50)
    max_hp = Column(Integer, default=50)
    position_x = Column(Float, default=0.0)
    position_y = Column(Float, default=0.0)
    is_alive = Column(Boolean, default=True)
    is_elite = Column(Boolean, default=False)
    is_boss = Column(Boolean, default=False)
    
    # Elite modifiers (JSON array of modifier names)
    elite_modifiers = Column(JSON, default=list)
    
    # AI state
    aggro_target = Column(Integer, nullable=True)  # Character ID
    current_phase = Column(Integer, default=1)  # For boss phases
    
    # Timers
    spawned_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    last_combat_at = Column(DateTime, nullable=True)
    killed_at = Column(DateTime, nullable=True)

    template = relationship("MonsterTemplate", lazy="select")

    __table_args__ = (
        Index("idx_spawn_zone_alive", "zone_instance_id", "is_alive"),
    )

    def take_damage(self, session, damage: int) -> bool:
        """
        Apply damage to the monster.
        Returns True if the monster died.
        """
        self.current_hp = max(0, self.current_hp - damage)
        if self.current_hp <= 0:
            self.is_alive = False
            from utils.helpers import now_utc
            self.killed_at = now_utc()
        session.flush()
        return not self.is_alive

    def to_dict(self):
        return {
            "id": self.id,
            "template_id": self.template_id,
            "zone_instance_id": self.zone_instance_id,
            "monster_level": self.monster_level,
            "current_hp": self.current_hp,
            "max_hp": self.max_hp,
            "position_x": self.position_x,
            "position_y": self.position_y,
            "is_alive": self.is_alive,
            "is_elite": self.is_elite,
            "is_boss": self.is_boss,
            "elite_modifiers": self.elite_modifiers,
            "aggro_target": self.aggro_target,
            "current_phase": self.current_phase,
        }

    def __repr__(self):
        return f"<MonsterSpawn #{self.id} Lv.{self.monster_level} {'alive' if self.is_alive else 'dead'}>"
