"""
Aethermoor - Character Model

Core character data including stats, position, zone, class,
level, XP, death handling, and save state.
"""

from datetime import datetime, timezone, timedelta
from database import Base
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, Text, JSON, ForeignKey
from sqlalchemy.orm import relationship
from utils.helpers import calculate_xp_for_level, calculate_total_xp_to_level, clamp
from config import get_config


class Character(Base):
    """
    Player character model.
    
    Contains all persistent character data including stats, position,
    class, level, and death state. Characters belong to a User account.
    """
    __tablename__ = "characters"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    name = Column(String(64), unique=True, nullable=False, index=True)
    
    # Class
    class_primary = Column(String(32), nullable=False)
    class_secondary = Column(String(32), nullable=True)
    ascendancy_class = Column(String(64), nullable=True)
    
    # Level & XP
    level = Column(Integer, default=1)
    xp = Column(Integer, default=0)
    xp_banked = Column(Integer, default=0)  # Banked XP for minion leveling
    skill_points = Column(Integer, default=0)
    ascendancy_points = Column(Integer, default=0)
    stat_points = Column(Integer, default=0)
    
    # Stats
    hp = Column(Integer, default=100)
    max_hp = Column(Integer, default=100)
    mana = Column(Integer, default=50)
    max_mana = Column(Integer, default=50)
    strength = Column(Integer, default=10)
    dexterity = Column(Integer, default=10)
    intelligence = Column(Integer, default=10)
    
    # Position
    position_x = Column(Float, default=0.0)
    position_y = Column(Float, default=0.0)
    current_zone = Column(String(64), default="tutorial")
    zone_seed = Column(Integer, nullable=True)
    
    # Spawn/Respawn Point
    spawn_zone = Column(String(64), default="coastal_village")
    spawn_x = Column(Float, default=50.0)
    spawn_y = Column(Float, default=50.0)
    spawn_waypoint_id = Column(Integer, nullable=True)  # Links to CharacterWaypoint if applicable
    
    # Metadata
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    last_played = Column(DateTime, nullable=True)
    deaths = Column(Integer, default=0)
    is_hardcore = Column(Boolean, default=False)
    is_alive = Column(Boolean, default=True)
    playtime_minutes = Column(Integer, default=0)
    last_save = Column(DateTime, nullable=True)

    # Relationships
    user = relationship("User", back_populates="characters", lazy="select")
    inventory_items = relationship("Inventory", back_populates="character", foreign_keys="[Inventory.character_id]", lazy="select")
    equipment = relationship("Equipment", back_populates="character", lazy="select")
    proficiencies = relationship("Proficiency", back_populates="character", lazy="select")
    exploration_records = relationship("CharacterExploration", back_populates="character", lazy="select")
    waypoints = relationship("CharacterWaypoint", back_populates="character", lazy="select")
    passive_allocations = relationship("CharacterPassiveAllocation", back_populates="character", lazy="select")
    skill_gems = relationship("CharacterSkillGem", back_populates="character", lazy="select")
    pets = relationship("Pet", back_populates="character", lazy="select")
    housing = relationship("Housing", back_populates="character", lazy="select")

    def calculate_max_hp(self) -> int:
        """Calculate max HP from stats and class."""
        from engine.classes import calculate_hp
        return calculate_hp(self.level, self.strength, self.class_primary)

    def calculate_max_mana(self) -> int:
        """Calculate max Mana from stats and class."""
        from engine.classes import calculate_mana
        return calculate_mana(self.level, self.intelligence, self.class_primary)

    def recalculate_stats(self, session):
        """Recalculate all derived stats from base stats and level."""
        new_max_hp = self.calculate_max_hp()
        new_max_mana = self.calculate_max_mana()
        
        # Preserve current HP/Mana ratio when max changes
        if self.max_hp > 0:
            hp_ratio = self.hp / self.max_hp
            self.hp = min(new_max_hp, int(new_max_hp * hp_ratio))
        else:
            self.hp = new_max_hp
        
        if self.max_mana > 0:
            mana_ratio = self.mana / self.max_mana
            self.mana = min(new_max_mana, int(new_max_mana * mana_ratio))
        else:
            self.mana = new_max_mana
        
        self.max_hp = new_max_hp
        self.max_mana = new_max_mana
        session.flush()

    def add_xp(self, session, xp_amount: int) -> dict:
        """
        Add XP to the character and handle level ups.
        
        Returns dict with level_up info if applicable.
        """
        config = get_config()
        result = {"level_up": False, "new_level": self.level, "xp_gained": xp_amount}
        
        self.xp += xp_amount
        
        # Check for level up
        while self.level < config.LEVEL_CAP:
            xp_needed = calculate_xp_for_level(self.level, config.XP_BASE, config.XP_EXPONENT)
            if self.xp >= xp_needed:
                self.xp -= xp_needed
                self.level += 1
                self.skill_points += 1
                self.stat_points += 3
                result["level_up"] = True
                result["new_level"] = self.level
                self.recalculate_stats(session)
                # Full heal on level up
                self.hp = self.max_hp
                self.mana = self.max_mana
            else:
                break
        
        session.flush()
        return result

    def handle_death(self, session) -> dict:
        """
        Handle character death.
        
        In normal mode: lose XP, respawn at last waypoint.
        In hardcore mode: character is permanently deleted.
        
        Returns death result info.
        """
        config = get_config()
        self.deaths += 1
        
        if self.is_hardcore:
            self.is_alive = False
            session.flush()
            return {"is_alive": False, "message": "Your hardcore character has died permanently."}
        
        # XP loss
        xp_loss = int(self.xp * config.DEATH_XP_LOSS_PERCENT)
        self.xp = max(0, self.xp - xp_loss)
        
        self.is_alive = False
        session.flush()
        
        return {
            "is_alive": False,
            "xp_lost": xp_loss,
            "message": f"You have died. Lost {xp_loss} XP.",
        }

    def respawn(self, session, waypoint_x: float = None, waypoint_y: float = None,
                zone: str = None):
        """
        Respawn the character at their saved spawn point, or at a specific location.
        If no coordinates provided, uses the character's saved spawn point.
        """
        self.is_alive = True
        self.hp = self.max_hp
        self.mana = self.max_mana
        
        if zone is not None:
            self.current_zone = zone
        if waypoint_x is not None:
            self.position_x = waypoint_x
        if waypoint_y is not None:
            self.position_y = waypoint_y
        
        # If no specific location provided, use saved spawn point
        if waypoint_x is None and waypoint_y is None and zone is None:
            self.position_x = self.spawn_x
            self.position_y = self.spawn_y
            self.current_zone = self.spawn_zone
        
        session.flush()

    def set_spawn_point(self, session, zone: str, x: float, y: float, waypoint_id: int = None):
        """
        Set the character's spawn point.
        Can be set to any waypoint the character has unlocked, or to the town.
        """
        self.spawn_zone = zone
        self.spawn_x = x
        self.spawn_y = y
        self.spawn_waypoint_id = waypoint_id
        session.flush()
        return {
            "spawn_zone": self.spawn_zone,
            "spawn_x": self.spawn_x,
            "spawn_y": self.spawn_y,
            "spawn_waypoint_id": self.spawn_waypoint_id,
        }

    def to_dict(self, include_sensitive: bool = False) -> dict:
        """Convert character to dictionary for API responses."""
        data = {
            "id": self.id,
            "user_id": self.user_id,
            "name": self.name,
            "classPrimary": self.class_primary,
            "classSecondary": self.class_secondary,
            "ascendancy_class": self.ascendancy_class,
            "ascendancy_points": self.ascendancy_points,
            "level": self.level,
            "xp": self.xp,
            "xp_to_next": calculate_xp_for_level(self.level),
            "hp": self.hp,
            "max_hp": self.max_hp,
            "mana": self.mana,
            "max_mana": self.max_mana,
            "strength": self.strength,
            "dexterity": self.dexterity,
            "intelligence": self.intelligence,
            "position_x": self.position_x,
            "position_y": self.position_y,
            "current_zone": self.current_zone,
            "deaths": self.deaths,
            "is_hardcore": self.is_hardcore,
            "is_alive": self.is_alive,
            "playtime_minutes": self.playtime_minutes,
            "spawn_zone": self.spawn_zone,
            "spawn_x": self.spawn_x,
            "spawn_y": self.spawn_y,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "last_played": self.last_played.isoformat() if self.last_played else None,
        }
        if include_sensitive:
            data["xp_banked"] = self.xp_banked
            data["skill_points"] = self.skill_points
            data["skillPoints"] = self.skill_points
            data["stat_points"] = self.stat_points
            data["statPoints"] = self.stat_points
        return data

    def __repr__(self):
        return f"<Character {self.name} Lv.{self.level} {self.class_primary}>"
