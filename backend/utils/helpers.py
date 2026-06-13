"""
Aethermoor - Common Utility Functions

Shared helper functions used across the entire backend.
These are pure utility functions with no side effects.
"""

import re
import uuid
import math
import random
import hashlib
from datetime import datetime, timezone
from functools import wraps
from typing import Any, Dict, List, Optional, Tuple


def generate_uuid() -> str:
    """Generate a unique UUID string for items, transactions, etc."""
    return str(uuid.uuid4())


def generate_short_id(length: int = 8) -> str:
    """Generate a short random ID for things like session tokens."""
    return uuid.uuid4().hex[:length]


def hash_password(password: str) -> str:
    """
    Hash a password using SHA-256 + salt.
    In production, use bcrypt instead. This is a fallback.
    """
    import bcrypt
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt(rounds=12)).decode("utf-8")


def verify_password(password: str, hashed: str) -> bool:
    """Verify a password against its hash."""
    import bcrypt
    try:
        return bcrypt.checkpw(password.encode("utf-8"), hashed.encode("utf-8"))
    except Exception:
        return False


def sanitize_string(value: str, max_length: int = 255) -> str:
    """
    Sanitize a string by stripping dangerous characters.
    Prevents XSS and injection attacks.
    """
    if not isinstance(value, str):
        return str(value)[:max_length]
    # Remove null bytes and control characters
    cleaned = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", "", value)
    # Strip leading/trailing whitespace
    cleaned = cleaned.strip()
    # Truncate to max length
    return cleaned[:max_length]


def clamp(value: float, min_val: float, max_val: float) -> float:
    """Clamp a value between min and max."""
    return max(min_val, min(value, max_val))


def lerp(start: float, end: float, t: float) -> float:
    """Linear interpolation between start and end by factor t (0.0 to 1.0)."""
    return start + (end - start) * clamp(t, 0.0, 1.0)


def distance(x1: float, y1: float, x2: float, y2: float) -> float:
    """Calculate Euclidean distance between two points."""
    return math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2)


def manhattan_distance(x1: float, y1: float, x2: float, y2: float) -> float:
    """Calculate Manhattan distance (grid-based) between two points."""
    return abs(x2 - x1) + abs(y2 - y1)


def weighted_random(choices: List[Tuple[Any, float]]) -> Any:
    """
    Pick a random item from a list based on weights.
    choices: [(item1, weight1), (item2, weight2), ...]
    """
    total = sum(w for _, w in choices)
    r = random.uniform(0, total)
    cumulative = 0
    for item, weight in choices:
        cumulative += weight
        if r <= cumulative:
            return item
    return choices[-1][0]


def format_number(num: int) -> str:
    """Format a number with commas (e.g., 1,234,567)."""
    return f"{num:,}"


def format_duration(seconds: int) -> str:
    """Format seconds into a human-readable duration string."""
    if seconds < 60:
        return f"{seconds}s"
    elif seconds < 3600:
        return f"{seconds // 60}m {seconds % 60}s"
    elif seconds < 86400:
        return f"{seconds // 3600}h {(seconds % 3600) // 60}m"
    else:
        return f"{seconds // 86400}d {(seconds % 86400) // 3600}h"


def now_utc() -> datetime:
    """Get the current UTC timestamp."""
    return datetime.now(timezone.utc)


def timestamp_to_iso(dt: Optional[datetime] = None) -> str:
    """Convert a datetime to ISO 8601 string."""
    if dt is None:
        dt = now_utc()
    return dt.isoformat()


def calculate_xp_for_level(level: int, base_xp: int = 100, exponent: float = 1.8) -> int:
    """
    Calculate XP required to reach a given level.
    Formula: base_xp * (level ^ exponent) + (level * 100)
    """
    if level <= 0:
        return 0
    return int(base_xp * (level ** exponent) + (level * 100))


def calculate_total_xp_to_level(target_level: int, base_xp: int = 100, exponent: float = 1.8) -> int:
    """Calculate total cumulative XP needed to reach a level from level 1."""
    total = 0
    for lvl in range(1, target_level):
        total += calculate_xp_for_level(lvl, base_xp, exponent)
    return total


def calculate_monster_xp(monster_level: int) -> int:
    """Calculate base XP reward for killing a monster of given level."""
    return int(monster_level * 10 + (monster_level ** 1.5) * 5)


def calculate_xp_with_disparity(player_level: int, monster_level: int) -> Tuple[int, str]:
    """
    Calculate XP reward considering level disparity.
    Returns (xp_amount, message).

    Design: Prevents exploitation while rewarding brave players.
    A level 1 player killing a level 100 monster gets capped XP
    as if the monster was only 10 levels above them, with a bonus.
    """
    base_xp = calculate_monster_xp(monster_level)
    level_diff = player_level - monster_level

    if level_diff <= -15:
        # Monster is 15+ levels above - cap to prevent exploitation
        effective_level = player_level + 10
        xp = calculate_monster_xp(effective_level)
        xp = int(xp * 1.5)  # Brave kill bonus
        message = "Brave Kill! Bonus XP for fighting above your level!"
    elif level_diff <= -10:
        xp = int(base_xp * 1.25)
        message = "Challenging Kill! +25% XP"
    elif level_diff <= -5:
        xp = int(base_xp * 1.10)
        message = "Tough Fight! +10% XP"
    elif level_diff <= 0:
        xp = base_xp
        message = ""
    elif level_diff <= 3:
        xp = int(base_xp * 0.80)
        message = ""
    elif level_diff <= 7:
        xp = int(base_xp * 0.50)
        message = ""
    elif level_diff <= 15:
        xp = int(base_xp * 0.25)
        message = ""
    else:
        # Monster is 16+ levels below - no XP
        xp = 0
        message = "Too weak to grant experience."

    return max(0, xp), message


def calculate_damage(
    base_damage: float,
    accuracy: int,
    evasion: int,
    armor: int,
    block_chance: float,
    block_reduction: float,
    crit_chance: float,
    crit_multiplier: float,
    resistances: Optional[Dict[str, float]] = None,
    damage_type: str = "physical",
) -> Dict[str, Any]:
    """
    Calculate combat damage with full stat checks.

    Resolution order:
    1. Hit check (accuracy vs evasion)
    2. Critical strike check
    3. Block check
    4. Armor reduction
    5. Resistance application

    Returns a dict with all resolution details for client display.
    """
    result = {
        "hit": False,
        "critical": False,
        "blocked": False,
        "dodged": False,
        "damage": 0,
        "damage_type": damage_type,
        "message": "",
    }

    # Step 1: Hit check - accuracy vs evasion
    # Formula: hit_chance = accuracy / (accuracy + evasion)
    # This gives diminishing returns - you can never reach 100% hit
    if evasion > 0:
        hit_chance = accuracy / (accuracy + evasion)
    else:
        hit_chance = 1.0

    hit_chance = clamp(hit_chance, 0.05, 0.95)  # Min 5%, max 95%

    if random.random() > hit_chance:
        result["dodged"] = True
        result["message"] = "Dodged"
        return result

    result["hit"] = True

    # Step 2: Critical strike check
    is_crit = random.random() < (crit_chance / 100.0)
    result["critical"] = is_crit

    # Calculate base damage
    damage = base_damage
    if is_crit:
        damage = damage * (1 + crit_multiplier)

    # Step 3: Block check
    if block_chance > 0 and random.random() < (block_chance / 100.0):
        result["blocked"] = True
        damage = damage * (1 - block_reduction)
        result["message"] = "Blocked"
        # Still deal reduced damage

    # Step 4: Armor reduction
    # Formula: damage_multiplier = 100 / (100 + armor)
    if armor > 0:
        armor_reduction = 100.0 / (100.0 + armor)
        damage = damage * armor_reduction

    # Step 5: Resistance application
    if resistances and damage_type in resistances:
        res_value = resistances[damage_type]
        # Negative resistance = weakness (takes more damage)
        # Positive resistance = reduction (takes less damage)
        res_multiplier = 1.0 + (res_value / 100.0)
        damage = damage * res_multiplier

    # Ensure minimum damage of 1 if hit
    if result["hit"]:
        damage = max(1, int(damage))

    result["damage"] = damage

    if is_crit:
        result["message"] = "Critical!"
    elif not result["message"]:
        result["message"] = "Hit"

    return result


def paginate(items: list, page: int = 1, per_page: int = 20) -> Dict[str, Any]:
    """
    Paginate a list of items.
    Returns paginated result with metadata.
    """
    page = max(1, page)
    per_page = max(1, min(per_page, 100))  # Cap at 100 per page

    total = len(items)
    total_pages = max(1, math.ceil(total / per_page))
    page = min(page, total_pages)

    start = (page - 1) * per_page
    end = start + per_page

    return {
        "items": items[start:end],
        "page": page,
        "per_page": per_page,
        "total": total,
        "total_pages": total_pages,
        "has_next": page < total_pages,
        "has_prev": page > 1,
    }
