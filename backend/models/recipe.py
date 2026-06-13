"""
Aethermoor - Recipe Model

General recipe definitions for potions, food, crafting, etc.
"""

from datetime import datetime, timezone
from database import Base
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, JSON, Text, Index


class Recipe(Base):
    """
    Crafting recipe definition.
    Used for potions, food, alchemy, and general crafting.
    """
    __tablename__ = "recipes"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(128), nullable=False, index=True)
    recipe_type = Column(String(32), nullable=False, index=True)
    # Types: potion, food, crafting, enchantment, alchemy
    category = Column(String(32), nullable=True)
    ingredients = Column(JSON, default=list)
    # Format: [{"item_id": "...", "quantity": 1}, {"currency": "chaos_orb", "quantity": 2}]
    result = Column(JSON, nullable=False)
    # Format: {"item_id": "...", "quantity": 1, "properties": {}}
    required_proficiency = Column(String(32), nullable=True)
    required_proficiency_level = Column(Integer, default=0)
    craft_time = Column(Integer, default=5)  # seconds
    success_chance = Column(Float, default=1.0)  # 0.0-1.0
    description = Column(Text, nullable=True)
    is_discoverable = Column(Boolean, default=True)
    discovered_by_default = Column(Boolean, default=False)

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "recipe_type": self.recipe_type,
            "category": self.category,
            "ingredients": self.ingredients,
            "result": self.result,
            "required_proficiency": self.required_proficiency,
            "required_proficiency_level": self.required_proficiency_level,
            "craft_time": self.craft_time,
            "success_chance": self.success_chance,
            "description": self.description,
            "is_discoverable": self.is_discoverable,
        }

    def __repr__(self):
        return f"<Recipe {self.name} ({self.recipe_type})>"
