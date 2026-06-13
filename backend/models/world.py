"""
Aethermoor - World & Zone Models

ZoneConfig: Configuration for each zone in the game world
CharacterExploration: Track which zones a character has discovered
CharacterWaypoint: Saved waypoints for fast travel
"""

import json
from datetime import datetime, timezone
from database import Base
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, JSON, Text, ForeignKey
from sqlalchemy.orm import relationship


class ZoneConfig(Base):
    """
    Configuration for a game zone.
    
    Each zone defines its theme, level range, monster settings,
    loot multipliers, connections to other zones, and aesthetic properties.
    Zones are the fundamental unit of world organization.
    """
    __tablename__ = "zone_configs"

    id = Column(Integer, primary_key=True, autoincrement=True)
    zone_id = Column(String(64), unique=True, nullable=False, index=True)
    zone_name = Column(String(128), nullable=False)
    theme = Column(String(64), nullable=False)
    # Themes: forest, swamp, desert, mountain, undead, demonic, ocean, arcane, void, labyrinth

    # Level range for this zone
    level_min = Column(Integer, default=1)
    level_max = Column(Integer, default=10)

    # Zone flags
    is_safe_zone = Column(Boolean, default=False)
    is_tutorial = Column(Boolean, default=False)
    is_instanced = Column(Boolean, default=False)
    
    # Spawn point for this zone (where players respawn)
    spawn_x = Column(Float, default=50.0)
    spawn_y = Column(Float, default=50.0)

    # Monster settings
    monster_density = Column(Float, default=1.0)
    monster_respawn_time = Column(Integer, default=30)  # seconds
    monster_respawn_variance = Column(Integer, default=10)  # seconds +/-
    elite_spawn_chance = Column(Float, default=0.05)  # 5%
    elite_respawn_time = Column(Integer, default=120)
    boss_respawn_time = Column(Integer, default=3600)  # 1 hour

    # Resource respawn
    chest_respawn_time = Column(Integer, default=300)
    herb_respawn_time = Column(Integer, default=180)
    mineral_respawn_time = Column(Integer, default=240)

    # Loot multipliers (zone-specific overrides)
    loot_quantity_multiplier = Column(Float, default=1.0)
    loot_quality_shift = Column(Integer, default=0)  # Shift rarity by this many tiers
    currency_drop_multiplier = Column(Float, default=1.0)
    xp_multiplier = Column(Float, default=1.0)

    # Zone connections (adjacent zones)
    connections = Column(JSON, default=list)
    # Format: [{"zone_id": "forest_2", "direction": "north", "position_x": 0, "position_y": -50}]

    # World events eligible in this zone
    world_event_eligible = Column(JSON, default=list)
    # Format: ["harvest", "blood_moon", "beyond", "legion"]

    # Aesthetic
    sprite_theme = Column(String(64), nullable=True)
    music_track = Column(String(128), nullable=True)
    ambient_sounds = Column(JSON, default=list)
    description = Column(Text, nullable=True)

    # Relationships
    exploration_records = relationship("CharacterExploration", back_populates="zone", lazy="select")
    waypoints = relationship("CharacterWaypoint", back_populates="zone", lazy="select")

    def to_dict(self):
        return {
            "zone_id": self.zone_id,
            "zone_name": self.zone_name,
            "theme": self.theme,
            "level_min": self.level_min,
            "level_max": self.level_max,
            "is_safe_zone": self.is_safe_zone,
            "is_tutorial": self.is_tutorial,
            "is_instanced": self.is_instanced,
            "spawn_x": self.spawn_x,
            "spawn_y": self.spawn_y,
            "monster_density": self.monster_density,
            "monster_respawn_time": self.monster_respawn_time,
            "elite_spawn_chance": self.elite_spawn_chance,
            "loot_quantity_multiplier": self.loot_quantity_multiplier,
            "loot_quality_shift": self.loot_quality_shift,
            "currency_drop_multiplier": self.currency_drop_multiplier,
            "xp_multiplier": self.xp_multiplier,
            "connections": self.connections,
            "world_event_eligible": self.world_event_eligible,
            "sprite_theme": self.sprite_theme,
            "music_track": self.music_track,
            "ambient_sounds": self.ambient_sounds,
            "description": self.description,
        }

    def __repr__(self):
        return f"<ZoneConfig {self.zone_id}: {self.zone_name}>"


class CharacterExploration(Base):
    """
    Tracks which zones a character has discovered and explored.
    Used for map revelation and waypoint unlocking.
    """
    __tablename__ = "character_exploration"

    id = Column(Integer, primary_key=True, autoincrement=True)
    character_id = Column(Integer, ForeignKey("characters.id"), nullable=False, index=True)
    zone_id = Column(Integer, ForeignKey("zone_configs.id"), nullable=False, index=True)
    discovered_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    last_visited = Column(DateTime, nullable=True)
    visit_count = Column(Integer, default=0)
    exploration_percent = Column(Float, default=0.0)  # 0-100% of zone explored
    is_waypoint_unlocked = Column(Boolean, default=False)

    # Relationships
    character = relationship("Character", back_populates="exploration_records", lazy="select")
    zone = relationship("ZoneConfig", back_populates="exploration_records", lazy="select")

    def to_dict(self):
        return {
            "id": self.id,
            "character_id": self.character_id,
            "zone_id": self.zone_id,
            "discovered_at": self.discovered_at.isoformat() if self.discovered_at else None,
            "last_visited": self.last_visited.isoformat() if self.last_visited else None,
            "visit_count": self.visit_count,
            "exploration_percent": self.exploration_percent,
            "is_waypoint_unlocked": self.is_waypoint_unlocked,
        }

    def __repr__(self):
        return f"<CharacterExploration char={self.character_id} zone={self.zone_id}>"


class CharacterWaypoint(Base):
    """
    Saved waypoints for fast travel.
    Players unlock waypoints by discovering them in the world.
    """
    __tablename__ = "character_waypoints"

    id = Column(Integer, primary_key=True, autoincrement=True)
    character_id = Column(Integer, ForeignKey("characters.id"), nullable=False, index=True)
    zone_id = Column(Integer, ForeignKey("zone_configs.id"), nullable=False, index=True)
    waypoint_name = Column(String(128), nullable=False)
    position_x = Column(Float, default=0.0)
    position_y = Column(Float, default=0.0)
    unlocked_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    is_active = Column(Boolean, default=True)

    # Relationships
    character = relationship("Character", back_populates="waypoints", lazy="select")
    zone = relationship("ZoneConfig", back_populates="waypoints", lazy="select")

    def to_dict(self):
        return {
            "id": self.id,
            "character_id": self.character_id,
            "zone_id": self.zone_id,
            "waypoint_name": self.waypoint_name,
            "position_x": self.position_x,
            "position_y": self.position_y,
            "unlocked_at": self.unlocked_at.isoformat() if self.unlocked_at else None,
            "is_active": self.is_active,
        }

    def __repr__(self):
        return f"<CharacterWaypoint {self.waypoint_name}>"
