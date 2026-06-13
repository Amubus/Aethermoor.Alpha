"""
Aethermoor - Fishing Models

FishingSpot: Fishable locations
FishCatch: Records of caught fish
CookingRecipe: Recipes for cooking fish and other ingredients
"""

from datetime import datetime, timezone
from database import Base
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, JSON, ForeignKey, Index, Text


class FishingSpot(Base):
    """
    A fishable location in the world.
    """
    __tablename__ = "fishing_spots"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(128), nullable=False)
    zone_id = Column(String(64), nullable=False, index=True)
    position_x = Column(Float, default=0.0)
    position_y = Column(Float, default=0.0)
    fish_types = Column(JSON, default=list)
    # Format: [{"type": "salmon", "rarity": "common", "min_level": 1}]
    required_proficiency = Column(Integer, default=0)
    is_active = Column(Boolean, default=True)
    sprite_id = Column(String(64), nullable=True)

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "zone_id": self.zone_id,
            "position_x": self.position_x,
            "position_y": self.position_y,
            "fish_types": self.fish_types,
            "required_proficiency": self.required_proficiency,
            "is_active": self.is_active,
            "sprite_id": self.sprite_id,
        }

    def __repr__(self):
        return f"<FishingSpot {self.name}>"


class FishCatch(Base):
    """
    Record of a caught fish.
    """
    __tablename__ = "fish_catches"

    id = Column(Integer, primary_key=True, autoincrement=True)
    character_id = Column(Integer, ForeignKey("characters.id"), nullable=False, index=True)
    fish_type = Column(String(64), nullable=False)
    fish_name = Column(String(128), nullable=False)
    weight = Column(Float, nullable=True)
    length = Column(Float, nullable=True)
    rarity = Column(String(16), default="common")
    caught_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    fishing_spot_id = Column(Integer, nullable=True)

    def to_dict(self):
        return {
            "id": self.id,
            "character_id": self.character_id,
            "fish_type": self.fish_type,
            "fish_name": self.fish_name,
            "weight": self.weight,
            "length": self.length,
            "rarity": self.rarity,
            "caught_at": self.caught_at.isoformat() if self.caught_at else None,
            "fishing_spot_id": self.fishing_spot_id,
        }

    def __repr__(self):
        return f"<FishCatch {self.fish_name} ({self.rarity})>"


class CookingRecipe(Base):
    """
    Cooking recipe definition.
    """
    __tablename__ = "cooking_recipes"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(128), nullable=False)
    category = Column(String(32), default="food")
    # Categories: food, potion, buff, special
    ingredients = Column(JSON, default=list)
    # Format: [{"item_type": "fish", "item_subtype": "salmon", "quantity": 1}]
    result_item = Column(String(64), nullable=False)
    result_quantity = Column(Integer, default=1)
    required_proficiency = Column(Integer, default=0)
    required_station = Column(String(32), default="cooking_fire")
    cook_time = Column(Integer, default=5)  # seconds
    buff_effect = Column(JSON, default=list)
    # Format: [{"stat": "strength", "value": 10, "duration": 300}]
    description = Column(Text, nullable=True)

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "category": self.category,
            "ingredients": self.ingredients,
            "result_item": self.result_item,
            "result_quantity": self.result_quantity,
            "required_proficiency": self.required_proficiency,
            "required_station": self.required_station,
            "cook_time": self.cook_time,
            "buff_effect": self.buff_effect,
            "description": self.description,
        }

    def __repr__(self):
        return f"<CookingRecipe {self.name}>"
