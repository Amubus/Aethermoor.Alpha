"""
Aethermoor - Cooking Routes

Prepare food and view recipes.
"""

from flask import Blueprint, request, jsonify, g
from utils.security import require_auth, rate_limit
from utils.error_handler import ValidationError, GameError

cooking_bp = Blueprint("cooking", __name__)


@cooking_bp.route("/api/cooking/prepare", methods=["POST"])
@require_auth
@rate_limit(key="combat", limit=20, window=60)
def prepare_food():
    """Cook a recipe."""
    from database import db
    from models.gathering import Proficiency
    from engine.cooking import resolve_recipe

    data = request.get_json()
    char_id = data.get("character_id")
    recipe_id = data.get("recipe_id")
    ingredients = data.get("ingredients", [])

    if not char_id or not recipe_id:
        raise ValidationError("character_id and recipe_id are required")

    with db.session_context() as session:
        prof = session.query(Proficiency).filter_by(
            character_id=char_id, proficiency_type="cooking"
        ).first()
        prof_level = prof.level if prof else 0

        success, result, message = resolve_recipe(recipe_id, ingredients, prof_level)

        if not success:
            raise GameError(message)

        if prof:
            prof.add_xp(session, 10)

        session.flush()

        return jsonify({
            "success": True,
            "message": message,
            "result": result,
        })


@cooking_bp.route("/api/cooking/recipes", methods=["GET"])
@require_auth
def get_recipes():
    """Get available cooking recipes."""
    from engine.cooking import COOKING_RECIPES

    proficiency_level = request.args.get("proficiency_level", 0, type=int)

    recipes = []
    for recipe_id, recipe in COOKING_RECIPES.items():
        recipes.append({
            "id": recipe_id,
            **{k: v for k, v in recipe.items() if k != "buff_effect"},
            "unlocked": proficiency_level >= recipe.get("required_proficiency", 0),
        })

    return jsonify({"success": True, "recipes": recipes})
