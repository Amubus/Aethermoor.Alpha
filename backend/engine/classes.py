"""
Aethermoor - Character Class Definitions

Defines the 8 base classes and their ascendancy variants.
Each class has starting stats, stat weights, HP/Mana formulas,
starting equipment, skill tree themes, and dual-class compatibility.

Class Design Philosophy:
- 8 distinct base classes with unique playstyles
- Each class can ascend into 3 specializations
- Dual-classing allows hybrid builds
- Ascendancy classes unlock at level 50
"""

from typing import Dict, List, Optional, Tuple

# Base class definitions with all starting data
BASE_CLASSES = {
    "marauder": {
        "display_name": "Marauder",
        "description": "A brutal strength-based warrior who excels in melee combat and physical damage.",
        "primary_stat": "strength",
        "starting_stats": {
            "strength": 32,
            "dexterity": 14,
            "intelligence": 14,
        },
        "stat_weights": {
            "hp_per_strength": 10,
            "hp_per_dexterity": 4,
            "hp_per_intelligence": 2,
            "mana_per_strength": 2,
            "mana_per_dexterity": 4,
            "mana_per_intelligence": 10,
        },
        "hp_formula": {"base": 100, "per_level": 12, "per_str": 10},
        "mana_formula": {"base": 50, "per_level": 6, "per_int": 10},
        "starting_equipment": [
            {"slot": "weapon", "type": "axe", "rarity": "normal"},
            {"slot": "offhand", "type": "round_shield", "rarity": "normal"},
            {"slot": "body", "type": "plate_chest", "rarity": "normal"},
            {"slot": "boots", "type": "iron_boots", "rarity": "normal"},
        ],
        "skill_tree_theme": "strength",
        "skill_tree_focus": ["life", "melee_physical_damage", "armor", "warcries"],
    },
    "witch": {
        "display_name": "Witch",
        "description": "A powerful spellcaster who commands elemental and chaos magic.",
        "primary_stat": "intelligence",
        "starting_stats": {
            "strength": 14,
            "dexterity": 14,
            "intelligence": 32,
        },
        "stat_weights": {
            "hp_per_strength": 2,
            "hp_per_dexterity": 4,
            "hp_per_intelligence": 6,
            "mana_per_strength": 2,
            "mana_per_dexterity": 4,
            "mana_per_intelligence": 10,
        },
        "hp_formula": {"base": 70, "per_level": 8, "per_str": 2},
        "mana_formula": {"base": 80, "per_level": 10, "per_int": 10},
        "starting_equipment": [
            {"slot": "weapon", "type": "wand", "rarity": "normal"},
            {"slot": "offhand", "type": "focus", "rarity": "normal"},
            {"slot": "body", "type": "cloth_robe", "rarity": "normal"},
            {"slot": "boots", "type": "cloth_boots", "rarity": "normal"},
        ],
        "skill_tree_theme": "intelligence",
        "skill_tree_focus": ["spell_damage", "elemental_damage", "mana", "cast_speed"],
    },
    "occultist": {
        "display_name": "Occultist",
        "description": "A dark scholar who manipulates curses, chaos damage, and forbidden knowledge.",
        "primary_stat": "intelligence",
        "starting_stats": {
            "strength": 14,
            "dexterity": 16,
            "intelligence": 30,
        },
        "stat_weights": {
            "hp_per_strength": 2,
            "hp_per_dexterity": 4,
            "hp_per_intelligence": 8,
            "mana_per_strength": 2,
            "mana_per_dexterity": 4,
            "mana_per_intelligence": 10,
        },
        "hp_formula": {"base": 75, "per_level": 9, "per_str": 2},
        "mana_formula": {"base": 75, "per_level": 9, "per_int": 10},
        "starting_equipment": [
            {"slot": "weapon", "type": "dagger", "rarity": "normal"},
            {"slot": "offhand", "type": "tome", "rarity": "normal"},
            {"slot": "body", "type": "robe", "rarity": "normal"},
        ],
        "skill_tree_theme": "intelligence",
        "skill_tree_focus": ["chaos_damage", "curse_effect", "energy_shield", "damage_over_time"],
    },
    "healer": {
        "display_name": "Healer",
        "description": "A holy Templar who balances offense with powerful healing and support abilities.",
        "primary_stat": "strength",
        "secondary_stat": "intelligence",
        "starting_stats": {
            "strength": 24,
            "dexterity": 14,
            "intelligence": 24,
        },
        "stat_weights": {
            "hp_per_strength": 8,
            "hp_per_dexterity": 4,
            "hp_per_intelligence": 4,
            "mana_per_strength": 3,
            "mana_per_dexterity": 4,
            "mana_per_intelligence": 8,
        },
        "hp_formula": {"base": 90, "per_level": 10, "per_str": 8},
        "mana_formula": {"base": 65, "per_level": 8, "per_int": 8},
        "starting_equipment": [
            {"slot": "weapon", "type": "mace", "rarity": "normal"},
            {"slot": "offhand", "type": "kiteshield", "rarity": "normal"},
            {"slot": "body", "type": "chain_chest", "rarity": "normal"},
        ],
        "skill_tree_theme": "hybrid",
        "skill_tree_focus": ["holy_damage", "healing", "armor", "resistances", "aura"],
    },
    "fighter": {
        "display_name": "Fighter",
        "description": "A versatile Duelist who combines speed with precision strikes.",
        "primary_stat": "dexterity",
        "secondary_stat": "strength",
        "starting_stats": {
            "strength": 20,
            "dexterity": 28,
            "intelligence": 14,
        },
        "stat_weights": {
            "hp_per_strength": 6,
            "hp_per_dexterity": 6,
            "hp_per_intelligence": 2,
            "mana_per_strength": 2,
            "mana_per_dexterity": 5,
            "mana_per_intelligence": 8,
        },
        "hp_formula": {"base": 85, "per_level": 10, "per_str": 6},
        "mana_formula": {"base": 55, "per_level": 7, "per_int": 8},
        "starting_equipment": [
            {"slot": "weapon", "type": "rapier", "rarity": "normal"},
            {"slot": "offhand", "type": "buckler", "rarity": "normal"},
            {"slot": "body", "type": "leather_chest", "rarity": "normal"},
        ],
        "skill_tree_theme": "dexterity",
        "skill_tree_focus": ["attack_speed", "critical_strikes", "evasion", "bleed"],
    },
    "necromancer": {
        "display_name": "Necromancer",
        "description": "A dark summoner who commands undead minions and drains life from enemies.",
        "primary_stat": "intelligence",
        "secondary_stat": "strength",
        "starting_stats": {
            "strength": 18,
            "dexterity": 14,
            "intelligence": 28,
        },
        "stat_weights": {
            "hp_per_strength": 4,
            "hp_per_dexterity": 3,
            "hp_per_intelligence": 7,
            "mana_per_strength": 2,
            "mana_per_dexterity": 4,
            "mana_per_intelligence": 10,
        },
        "hp_formula": {"base": 80, "per_level": 9, "per_str": 4},
        "mana_formula": {"base": 70, "per_level": 9, "per_int": 10},
        "starting_equipment": [
            {"slot": "weapon", "type": "staff", "rarity": "normal"},
            {"slot": "body", "type": "robe", "rarity": "normal"},
        ],
        "skill_tree_theme": "intelligence",
        "skill_tree_focus": ["minion_damage", "minion_life", "life_leech", "dark_magic"],
    },
    "ranger": {
        "display_name": "Ranger",
        "description": "A wilderness expert skilled in bows, traps, and nature magic.",
        "primary_stat": "dexterity",
        "starting_stats": {
            "strength": 14,
            "dexterity": 32,
            "intelligence": 14,
        },
        "stat_weights": {
            "hp_per_strength": 2,
            "hp_per_dexterity": 8,
            "hp_per_intelligence": 2,
            "mana_per_strength": 2,
            "mana_per_dexterity": 6,
            "mana_per_intelligence": 8,
        },
        "hp_formula": {"base": 75, "per_level": 8, "per_dex": 8},
        "mana_formula": {"base": 55, "per_level": 7, "per_int": 8},
        "starting_equipment": [
            {"slot": "weapon", "type": "shortbow", "rarity": "normal"},
            {"slot": "body", "type": "leather_chest", "rarity": "normal"},
            {"slot": "boots", "type": "leather_boots", "rarity": "normal"},
        ],
        "skill_tree_theme": "dexterity",
        "skill_tree_focus": ["bow_damage", "projectile_speed", "evasion", "traps"],
    },
    "shadow": {
        "display_name": "Shadow",
        "description": "A stealthy assassin who strikes from the shadows with poison and critical blows.",
        "primary_stat": "dexterity",
        "secondary_stat": "intelligence",
        "starting_stats": {
            "strength": 14,
            "dexterity": 26,
            "intelligence": 22,
        },
        "stat_weights": {
            "hp_per_strength": 2,
            "hp_per_dexterity": 6,
            "hp_per_intelligence": 4,
            "mana_per_strength": 2,
            "mana_per_dexterity": 5,
            "mana_per_intelligence": 9,
        },
        "hp_formula": {"base": 70, "per_level": 8, "per_dex": 6},
        "mana_formula": {"base": 65, "per_level": 8, "per_int": 9},
        "starting_equipment": [
            {"slot": "weapon", "type": "dagger", "rarity": "normal"},
            {"slot": "offhand", "type": "dagger", "rarity": "normal"},
            {"slot": "body", "type": "leather_chest", "rarity": "normal"},
        ],
        "skill_tree_theme": "dexterity",
        "skill_tree_focus": ["critical_strikes", "poison", "stealth", "movement_speed"],
    },
}

# Ascendancy class definitions (unlocked at level 50)
ASCENDANCY_CLASSES = {
    "marauder": [
        {
            "name": "Juggernaut",
            "description": "An unstoppable force of armor and determination.",
            "bonuses": ["+30% armor", "+10% max life", "Fortify on melee hit"],
        },
        {
            "name": "Berserker",
            "description": "A rage-fueled warrior who trades safety for devastating damage.",
            "bonuses": ["+40% melee damage while raging", "+15% attack speed", "Life leech"],
        },
        {
            "name": "Chieftain",
            "description": "A tribal leader who channels fire and totem power.",
            "bonuses": ["+20% fire damage", "Totem placement speed +30%", "Physical damage reduction"],
        },
    ],
    "witch": [
        {
            "name": "Inquisitor",
            "description": "A righteous spellcaster who pierces resistances.",
            "bonuses": ["Ignore 25% elemental resistances", "+20% cast speed", "Consecrated ground"],
        },
        {
            "name": "Elementalist",
            "description": "A master of the elements who commands nature's fury.",
            "bonuses": ["+30% elemental damage", "Shocks always chill", "Ailment immunity"],
        },
        {
            "name": "Necromancer",
            "description": "A death mage who raises armies of the undead.",
            "bonuses": ["+3 to all minion skill gems", "Minions gain +20% damage", "Unholy Might aura"],
        },
    ],
    "occultist": [
        {
            "name": "Void Walker",
            "description": "A traveler between dimensions who bends reality.",
            "bonuses": ["+30% chaos damage", "Phase through enemies", "Void resistance"],
        },
        {
            "name": "Curse Weaver",
            "description": "A master of afflictions who stacks curses.",
            "bonuses": ["+2 to curses", "Curse effect +40%", "Curses linger on death"],
        },
        {
            "name": "Soul Binder",
            "description": "One who traps souls and channels their power.",
            "bonuses": ["Life leech from chaos damage", "+15% max energy shield", "Soul harvest"],
        },
    ],
    "healer": [
        {
            "name": "Templar",
            "description": "A holy warrior of unwavering faith.",
            "bonuses": ["+25% holy damage", "Heal on kill", "Divine shield"],
        },
        {
            "name": "Crusader",
            "description": "A frontline champion who protects allies.",
            "bonuses": ["+20% armor", "Aura effect +30%", "Taunt on block"],
        },
        {
            "name": "Oracle",
            "description": "A seer who manipulates fate itself.",
            "bonuses": ["+20% buff effect", "Predictive healing", "Fate weave"],
        },
    ],
    "fighter": [
        {
            "name": "Duelist",
            "description": "A master of one-on-one combat.",
            "bonuses": ["+30% damage vs unique enemies", "+15% critical multiplier", "Riposte"],
        },
        {
            "name": "Gladiator",
            "description": "An arena champion who excels in all weapon types.",
            "bonuses": ["+20% attack speed", "Bleed on hit", "Adrenaline rush"],
        },
        {
            "name": "Slayer",
            "description": "A relentless killer who never stops.",
            "bonuses": ["Overleech", "+15% damage vs low life enemies", "Endless fury"],
        },
    ],
    "necromancer": [
        {
            "name": "Death Knight",
            "description": "An undead warrior who commands the dead.",
            "bonuses": ["+40% minion life", "Minions resurrect on kill", "Death aura"],
        },
        {
            "name": "Bone Sage",
            "description": "A scholar of bone magic and necrotic arts.",
            "bonuses": ["+30% bone damage", "Bone armor", "Corpse explosion"],
        },
        {
            "name": "Plague Bearer",
            "description": "A carrier of pestilence who spreads disease.",
            "bonuses": ["+35% chaos damage over time", "Plague spread", "Disease immunity"],
        },
    ],
    "ranger": [
        {
            "name": "Deadeye",
            "description": "An unmatched marksman with supernatural accuracy.",
            "bonuses": ["+30% projectile damage", "Chain +2", "Wind runner"],
        },
        {
            "name": "Pathfinder",
            "description": "A survivalist who thrives in any environment.",
            "bonuses": ["+20% flask effect", "Immunity to terrain penalties", "Trailblazer"],
        },
        {
            "name": "Warden",
            "description": "A protector of the wild who commands nature.",
            "bonuses": ["+25% trap damage", "Nature's ward", "Beast mastery"],
        },
    ],
    "shadow": [
        {
            "name": "Assassin",
            "description": "A silent killer who strikes with deadly precision.",
            "bonuses": ["+40% critical strike chance", "Assassinate on full life", "Shadow step"],
        },
        {
            "name": "Trickster",
            "description": "A cunning fighter who uses deception.",
            "bonuses": ["+20% evasion", "Phase run", "Misdirection"],
        },
        {
            "name": "Saboteur",
            "description": "An explosives expert who destroys from afar.",
            "bonuses": ["+30% trap/mine damage", "Blind on hit", "Demolitionist"],
        },
    ],
}

# Dual-class compatibility matrix
# True means these two classes can be dual-classed
DUAL_CLASS_COMPATIBILITY = {
    ("marauder", "fighter"): True,
    ("marauder", "healer"): True,
    ("marauder", "necromancer"): True,
    ("marauder", "witch"): False,
    ("marauder", "ranger"): False,
    ("marauder", "shadow"): False,
    ("marauder", "occultist"): False,
    ("witch", "occultist"): True,
    ("witch", "necromancer"): True,
    ("witch", "healer"): True,
    ("witch", "fighter"): False,
    ("witch", "ranger"): False,
    ("witch", "shadow"): True,
    ("occultist", "necromancer"): True,
    ("occultist", "shadow"): True,
    ("occultist", "healer"): False,
    ("occultist", "fighter"): False,
    ("occultist", "ranger"): False,
    ("healer", "fighter"): True,
    ("healer", "ranger"): False,
    ("healer", "shadow"): False,
    ("fighter", "ranger"): True,
    ("fighter", "shadow"): True,
    ("ranger", "shadow"): True,
}


def get_class_data(class_name: str) -> Optional[dict]:
    """Get the full data for a base class."""
    return BASE_CLASSES.get(class_name.lower())


def get_ascendancy_data(class_name: str) -> List[dict]:
    """Get all ascendancy options for a class."""
    return ASCENDANCY_CLASSES.get(class_name.lower(), [])


def are_classes_compatible(class_a: str, class_b: str) -> bool:
    """Check if two classes can be dual-classed."""
    a, b = class_a.lower(), class_b.lower()
    if a == b:
        return True  # Single class is always valid
    pair = tuple(sorted([a, b]))
    return DUAL_CLASS_COMPATIBILITY.get(pair, False)


def calculate_hp(level: int, strength: int, class_name: str) -> int:
    """Calculate max HP based on level, strength, and class."""
    class_data = get_class_data(class_name)
    if not class_data:
        return 100 + (level * 10) + (strength * 5)
    
    formula = class_data["hp_formula"]
    hp = formula["base"]
    hp += level * formula["per_level"]
    hp += strength * formula.get("per_str", 5)
    return int(hp)


def calculate_mana(level: int, intelligence: int, class_name: str) -> int:
    """Calculate max Mana based on level, intelligence, and class."""
    class_data = get_class_data(class_name)
    if not class_data:
        return 50 + (level * 5) + (intelligence * 5)
    
    formula = class_data["mana_formula"]
    mana = formula["base"]
    mana += level * formula["per_level"]
    mana += intelligence * formula.get("per_int", 5)
    return int(mana)


def get_all_class_names() -> List[str]:
    """Get a list of all available class names."""
    return list(BASE_CLASSES.keys())


# Legacy/display name aliases for backward compatibility
# Maps old or display names to correct internal keys
CLASS_NAME_ALIASES = {
    # Old display names -> internal keys
    "warrior": "marauder",
    "mage": "witch",
    "rogue": "shadow",
    "paladin": "healer",
    "druid": "fighter",
    "engineer": "fighter",
    # Title case variants
    "Warrior": "marauder",
    "Mage": "witch",
    "Rogue": "shadow",
    "Paladin": "healer",
    "Druid": "fighter",
    "Engineer": "fighter",
    # Witch class variations
    "warlock": "witch",
    "Wizard": "witch",
    "warlock": "witch",
    # Necromancer (correct)
    "Necromancer": "necromancer",
    "necromancer": "necromancer",
    # Ranger (correct)
    "Ranger": "ranger",
    "ranger": "ranger",
    # Marauder (correct)
    "Marauder": "marauder",
    "marauder": "marauder",
    # Fighter (correct)
    "Fighter": "fighter",
    "fighter": "fighter",
    # Shadow (correct)
    "Shadow": "shadow",
    "shadow": "shadow",
    # Occultist (correct)
    "Occultist": "occultist",
    "occultist": "occultist",
    # Healer (correct)
    "Healer": "healer",
    "healer": "healer",
}


def normalize_class_name(class_name: str) -> str:
    """
    Normalize a class name to its internal key.
    Handles legacy/display names that differ from internal keys.
    
    Examples:
        "warrior" -> "marauder"
        "mage" -> "witch"
        "rogue" -> "shadow"
        "marauder" -> "marauder" (unchanged)
    """
    if not class_name:
        return ""
    
    normalized = class_name.strip().lower()
    
    # If it's already a valid internal key, return it
    if normalized in BASE_CLASSES:
        return normalized
    
    # Otherwise, look up the alias
    return CLASS_NAME_ALIASES.get(normalized, normalized)
