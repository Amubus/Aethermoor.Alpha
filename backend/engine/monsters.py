"""
Aethermoor - Monster Generation Engine

Generates monsters by theme with stat scaling, AI behaviors,
abilities, resistances, drop tables, elite modifiers, and boss phases.
Supports faction-based and terrain-based spawning from monster_system.json.

Monster Generation Pipeline:
1. Select monster template based on zone theme/faction/terrain
2. Scale stats to zone level
3. Apply elite/champion modifiers (if rolled)
4. Generate ability set
5. Build drop table
6. For bosses: generate phase system
"""

import random
import json
from pathlib import Path
from typing import Dict, List, Optional, Tuple, Any
from utils.helpers import weighted_random, clamp, generate_uuid
from config import get_config

MONSTER_SYSTEM_PATH = Path(__file__).parent.parent.parent / "world_data" / "monsters" / "monster_system.json"

def _load_monster_system() -> dict:
    """Load the expanded monster system from JSON."""
    try:
        if MONSTER_SYSTEM_PATH.exists():
            with open(MONSTER_SYSTEM_PATH, 'r') as f:
                return json.load(f)
    except Exception:
        pass
    return {}

MONSTER_SYSTEM = _load_monster_system()

# Monster themes and their associated monster types
MONSTER_THEMES = {
    "forest": {
        "monsters": ["wolf", "bear", "spider", "treant", "boar", "owl", "snake", "stag"],
        "elite_prefixes": ["Thornskin", "Ancient", "Alpha", "Venomous", "Ironbark"],
        "boss_names": ["Gnarlmaw the Ancient", "Venomheart", "The Great Stag"],
    },
    "swamp": {
        "monsters": ["crocodile", "giant_frog", "swamp_troll", "bog_witch", "mosquito_swarm", "mud_golem"],
        "elite_prefixes": ["Festering", "Plague", "Bog", "Rotting", "Diseased"],
        "boss_names": ["The Bog Mother", "Plague Lord Malachar", "Swampfather"],
    },
    "desert": {
        "monsters": ["scorpion", "sand_worm", "jackal", "mummy", "sand_elemental", "vulture"],
        "elite_prefixes": ["Sun-baked", "Sandstorm", "Dune", "Scorching", "Ancient"],
        "boss_names": ["Sirocco the Eternal", "The Sand King", "Djinn of the Wastes"],
    },
    "mountain": {
        "monsters": ["goatman", "stone_golem", "harpy", "yeti", "eagle", "dwarf_exile"],
        "elite_prefixes": ["Granite", "Avalanche", "Crag", "Frozen", "Peak"],
        "boss_names": ["Mountainheart", "The Avalanche", "Thane Stonefist"],
    },
    "undead": {
        "monsters": ["skeleton", "zombie", "ghost", "wraith", "bone_golem", "lich_apprentice"],
        "elite_prefixes": ["Eternal", "Death-touched", "Spectral", "Rotting", "Soulless"],
        "boss_names": ["The Lich King", "Death Marshal", "Soulrender"],
    },
    "demonic": {
        "monsters": ["imp", "demon_hound", "succubus", "hellfire_elemental", "pit_lord", "flayer"],
        "elite_prefixes": ["Infernal", "Abyssal", "Fel", "Burning", "Corrupted"],
        "boss_names": ["Archdemon Zorath", "The Pit Lord", "Hellfire Incarnate"],
    },
    "ocean": {
        "monsters": ["crab", "sea_serpent", "merfolk_warrior", "kraken_spawn", "siren", "shark"],
        "elite_prefixes": ["Tidal", "Abyssal", "Deep", "Storm", "Coral"],
        "boss_names": ["The Kraken", "Tidal Lord", "Siren Queen"],
    },
    "arcane": {
        "monsters": ["mana_wraith", "arcane_golem", "spell_slinger", "void_walker", "crystal_elemental"],
        "elite_prefixes": ["Arcane", "Crystal", "Mana-forged", "Ethereal", "Enchanted"],
        "boss_names": ["The Archmage", "Crystal Sovereign", "Mana Overlord"],
    },
    "void": {
        "monsters": ["void_crawler", "darkness_spawn", "null_elemental", "shadow_beast", "entropy_worm"],
        "elite_prefixes": ["Void-touched", "Null", "Entropic", "Dark", "Abyssal"],
        "boss_names": ["The Void Lord", "Entropy Incarnate", "Null King"],
    },
    "labyrinth": {
        "monsters": ["trap_spirit", "stone_guardian", "minotaur", "mimic", "labyrinth_spectre"],
        "elite_prefixes": ["Guardian", "Ancient", "Cursed", "Eternal", "Labyrinthine"],
        "boss_names": ["The Minotaur Lord", "Guardian Prime", "The Architect"],
    },
}

# AI behavior types
AI_BEHAVIORS = {
    "aggressive": {"aggro_range": 15, "deaggro_range": 25, "chase_duration": 10, "description": "Chases player aggressively"},
    "defensive": {"aggro_range": 8, "deaggro_range": 15, "chase_duration": 5, "description": "Stays near spawn point"},
    "pack": {"aggro_range": 12, "deaggro_range": 20, "chase_duration": 8, "description": "Calls nearby allies when engaged"},
    "ambush": {"aggro_range": 5, "deaggro_range": 10, "chase_duration": 6, "description": "Hides until player is very close"},
    "ranged": {"aggro_range": 20, "deaggro_range": 30, "chase_duration": 12, "description": "Keeps distance and attacks from range"},
    "summoner": {"aggro_range": 10, "deaggro_range": 18, "chase_duration": 8, "description": "Summons minions to fight"},
    "boss": {"aggro_range": 30, "deaggro_range": 50, "chase_duration": 999, "description": "Boss behavior with phases"},
}

# Elite/champion modifier pools
ELITE_MODIFIERS = {
    "arcane_enchanted": {"name": "Arcane Enchanted", "effect": "Shoots arcane projectiles", "damage_mult": 1.3, "hp_mult": 1.5},
    "fire_enchanted": {"name": "Fire Enchanted", "effect": "Leaves fire trail on death", "damage_mult": 1.2, "hp_mult": 1.4},
    "lightning_enchanted": {"name": "Lightning Enchanted", "effect": "Chain lightning on attack", "damage_mult": 1.3, "hp_mult": 1.4},
    "cold_enchanted": {"name": "Cold Enchanted", "effect": "Freezes on hit", "damage_mult": 1.2, "hp_mult": 1.4},
    "extra_strong": {"name": "Extra Strong", "effect": "Increased damage and knockback", "damage_mult": 1.5, "hp_mult": 1.3},
    "extra_fast": {"name": "Extra Fast", "effect": "Increased movement speed", "damage_mult": 1.1, "hp_mult": 1.2},
    "magic_resistant": {"name": "Magic Resistant", "effect": "Reduced spell damage taken", "damage_mult": 1.1, "hp_mult": 1.5},
    "stone_skin": {"name": "Stone Skin", "effect": "Massive armor bonus", "damage_mult": 1.0, "hp_mult": 1.6},
    "teleportation": {"name": "Teleportation", "effect": "Teleports when low health", "damage_mult": 1.2, "hp_mult": 1.3},
    "thorny": {"name": "Thorny", "effect": "Reflects melee damage", "damage_mult": 1.1, "hp_mult": 1.3},
    "vampiric": {"name": "Vampiric", "effect": "Leeches life on hit", "damage_mult": 1.2, "hp_mult": 1.3},
    "mana_burn": {"name": "Mana Burn", "effect": "Burns mana on hit", "damage_mult": 1.1, "hp_mult": 1.2},
}

# Boss phase definitions
BOSS_PHASES = {
    "enrage": {"trigger": "health_below_30", "effect": "Damage +50%, Speed +30%", "description": "Boss enrages at low health"},
    "summon": {"trigger": "health_below_50", "effect": "Summons 3 minions", "description": "Boss summons reinforcements"},
    "transform": {"trigger": "health_below_25", "effect": "New abilities, resistances change", "description": "Boss transforms into a more powerful form"},
    "flee_heal": {"trigger": "health_below_40", "effect": "Flees and heals 20%", "description": "Boss retreats to heal"},
    "shield": {"trigger": "health_below_60", "effect": "Gains damage-absorbing shield", "description": "Boss creates a protective barrier"},
    "split": {"trigger": "health_below_20", "effect": "Splits into 3 copies", "description": "Boss splits into multiple entities"},
}


def scale_monster_stats(base_stats: dict, level: int) -> dict:
    """
    Scale monster stats to the given level.
    Uses exponential scaling to keep monsters challenging.
    """
    scale = 1 + (level - 1) * 0.15 + (level ** 1.3) * 0.02
    
    return {
        "hp": int(base_stats.get("base_hp", 50) * scale),
        "damage": int(base_stats.get("base_damage", 10) * scale),
        "armor": int(base_stats.get("base_armor", 0) * scale * 0.8),
        "evasion": int(base_stats.get("base_evasion", 0) * scale * 0.8),
        "accuracy": int(base_stats.get("base_accuracy", 100) * (1 + level * 0.05)),
        "attack_speed": base_stats.get("base_attack_speed", 1.0) * (1 + level * 0.005),
        "movement_speed": base_stats.get("base_movement_speed", 2.0),
        "level": level,
    }


def generate_abilities(theme: str, level: int, is_boss: bool = False) -> List[dict]:
    """Generate abilities for a monster based on theme and level."""
    theme_data = MONSTER_THEMES.get(theme, MONSTER_THEMES["forest"])
    abilities = []
    
    # Base abilities by level
    if level >= 5:
        abilities.append({"name": "Heavy Strike", "type": "attack", "damage_mult": 1.5, "cooldown": 3})
    if level >= 10:
        abilities.append({"name": "War Cry", "type": "buff", "effect": "damage_increase", "value": 20, "cooldown": 10})
    if level >= 15:
        abilities.append({"name": "Ground Slam", "type": "aoe", "damage_mult": 2.0, "radius": 5, "cooldown": 5})
    if level >= 20:
        abilities.append({"name": "Charge", "type": "movement", "speed_mult": 3.0, "damage_mult": 1.5, "cooldown": 8})
    
    # Theme-specific abilities
    theme_abilities = {
        "forest": [{"name": "Entangle", "type": "cc", "duration": 2, "cooldown": 8}],
        "swamp": [{"name": "Poison Cloud", "type": "aoe_dot", "damage_per_sec": 10, "duration": 5, "cooldown": 10}],
        "desert": [{"name": "Sand Blast", "type": "ranged", "damage_mult": 1.3, "cooldown": 4}],
        "mountain": [{"name": "Rock Throw", "type": "ranged", "damage_mult": 1.5, "cooldown": 5}],
        "undead": [{"name": "Life Drain", "type": "leech", "damage_mult": 1.0, "leech_percent": 20, "cooldown": 6}],
        "demonic": [{"name": "Fire Breath", "type": "cone", "damage_mult": 2.0, "cooldown": 8}],
        "ocean": [{"name": "Tidal Wave", "type": "aoe", "damage_mult": 1.8, "radius": 8, "cooldown": 12}],
        "arcane": [{"name": "Arcane Blast", "type": "ranged", "damage_mult": 2.5, "cooldown": 6}],
        "void": [{"name": "Void Rift", "type": "aoe", "damage_mult": 2.0, "radius": 6, "cooldown": 10}],
        "labyrinth": [{"name": "Trap Deploy", "type": "trap", "damage_mult": 1.5, "cooldown": 15}],
    }
    
    if theme in theme_abilities:
        abilities.extend(theme_abilities[theme])
    
    # Boss gets all abilities
    if is_boss:
        abilities.append({"name": "Enrage", "type": "self_buff", "trigger": "health_below_30", "cooldown": 0})
        abilities.append({"name": "Summon Minions", "type": "summon", "trigger": "health_below_50", "cooldown": 0})
    
    return abilities


def generate_resistances(theme: str, level: int) -> Dict[str, int]:
    """Generate resistance values based on monster theme."""
    base_resistances = {
        "slash": 0, "pierce": 0, "blunt": 0,
        "fire": 0, "cold": 0, "lightning": 0,
        "chaos": 0, "holy": 0, "dark": 0, "arcane": 0, "void": 0,
    }
    
    # Theme-based resistance bonuses
    theme_resistances = {
        "forest": {"pierce": 10, "chaos": 5},
        "swamp": {"chaos": 20, "poison": 30},
        "desert": {"fire": 20, "cold": -10},
        "mountain": {"blunt": 15, "cold": 10},
        "undead": {"dark": 20, "holy": -20, "chaos": 10},
        "demonic": {"fire": 25, "holy": -15, "chaos": 15},
        "ocean": {"cold": 15, "lightning": -10},
        "arcane": {"arcane": 20, "lightning": 10},
        "void": {"void": 25, "arcane": -10},
        "labyrinth": {"slash": 10, "pierce": 10, "blunt": 10},
    }
    
    if theme in theme_resistances:
        for dtype, value in theme_resistances[theme].items():
            if dtype in base_resistances:
                base_resistances[dtype] += value
    
    # Scale resistances with level
    for dtype in base_resistances:
        base_resistances[dtype] = clamp(base_resistances[dtype] + level // 10, -50, 75)
    
    return base_resistances


def generate_weaknesses(theme: str) -> Dict[str, int]:
    """Generate weakness values (negative = takes more damage)."""
    theme_weaknesses = {
        "forest": {"fire": -15},
        "swamp": {"fire": -20, "lightning": -10},
        "desert": {"cold": -20},
        "mountain": {"lightning": -15},
        "undead": {"holy": -25, "fire": -10},
        "demonic": {"holy": -20, "cold": -10},
        "ocean": {"lightning": -20},
        "arcane": {"void": -15},
        "void": {"arcane": -15, "holy": -10},
        "labyrinth": {},
    }
    return theme_weaknesses.get(theme, {})


def generate_drop_table(theme: str, level: int, is_boss: bool = False, is_elite: bool = False) -> List[dict]:
    """
    Generate a drop table for a monster.
    Returns list of {item_type, chance, min_level, max_level, quantity} entries.
    """
    drops = []
    
    # Gold always drops
    gold_min = level * 5
    gold_max = level * 15
    if is_elite:
        gold_min *= 2
        gold_max *= 2
    if is_boss:
        gold_min *= 5
        gold_max *= 5
    
    drops.append({
        "type": "gold",
        "chance": 1.0,
        "min_amount": gold_min,
        "max_amount": gold_max,
    })
    
    # Equipment drops
    equip_chance = 0.3 if is_boss else 0.15 if is_elite else 0.08
    drops.append({
        "type": "equipment",
        "chance": equip_chance,
        "min_level": max(1, level - 5),
        "max_level": level + 3,
    })
    
    # Currency drops
    currency_chance = 0.05 if is_boss else 0.02 if is_elite else 0.01
    drops.append({
        "type": "currency",
        "chance": currency_chance,
        "min_level": level,
        "max_level": level,
    })
    
    # Consumable drops
    drops.append({
        "type": "consumable",
        "chance": 0.15 if is_elite else 0.08,
        "min_level": level,
        "max_level": level,
    })
    
    return drops


def generate_elite_modifiers(count: int = 2) -> List[dict]:
    """Generate random elite modifier combinations."""
    available = list(ELITE_MODIFIERS.values())
    selected = random.sample(available, min(count, len(available)))
    return selected


def generate_boss_phases(boss_name: str, level: int) -> List[dict]:
    """Generate phase system for a boss monster."""
    num_phases = random.randint(2, 4)
    available_phases = list(BOSS_PHASES.items())
    random.shuffle(available_phases)
    
    phases = []
    for i in range(min(num_phases, len(available_phases))):
        phase_key, phase_data = available_phases[i]
        phases.append({
            "phase_number": i + 1,
            "name": f"Phase {i + 1}: {phase_data['description']}",
            "trigger": phase_data["trigger"],
            "effect": phase_data["effect"],
            "damage_mult": 1.0 + (i * 0.15),
            "speed_mult": 1.0 + (i * 0.1),
        })
    
    return phases


def generate_monster(theme: str, level: int, is_elite: bool = False,
                     is_boss: bool = False, ai_type: str = None) -> dict:
    """
    Generate a complete monster entity.
    
    Args:
        theme: Monster theme (forest, swamp, etc.)
        level: Monster level
        is_elite: Whether this is an elite/champion monster
        is_boss: Whether this is a boss monster
        ai_type: Override AI behavior type
    
    Returns:
        Complete monster data dict
    """
    theme_data = MONSTER_THEMES.get(theme, MONSTER_THEMES["forest"])
    
    # Select monster type
    monster_type = random.choice(theme_data["monsters"])
    
    # Base stats
    base_stats = {
        "base_hp": 50 + level * 15,
        "base_damage": 8 + level * 3,
        "base_armor": level * 2,
        "base_evasion": level * 3,
        "base_accuracy": 100 + level * 5,
        "base_attack_speed": 1.0,
        "base_movement_speed": 2.5,
    }
    
    stats = scale_monster_stats(base_stats, level)
    
    # Elite/boss scaling
    if is_elite:
        elite_mods = generate_elite_modifiers(2)
        for mod in elite_mods:
            stats["hp"] = int(stats["hp"] * mod["hp_mult"])
            stats["damage"] = int(stats["damage"] * mod["damage_mult"])
        name = f"{random.choice(theme_data['elite_prefixes'])} {monster_type.replace('_', ' ').title()}"
    elif is_boss:
        stats["hp"] = int(stats["hp"] * 10)
        stats["damage"] = int(stats["damage"] * 2)
        stats["armor"] = int(stats["armor"] * 3)
        name = random.choice(theme_data["boss_names"])
    else:
        name = monster_type.replace("_", " ").title()
    
    # AI behavior
    if ai_type and ai_type in AI_BEHAVIORS:
        ai = AI_BEHAVIORS[ai_type]
    elif is_boss:
        ai = AI_BEHAVIORS["boss"]
    else:
        ai = random.choice(list(AI_BEHAVIORS.values()))
    
    # Abilities
    abilities = generate_abilities(theme, level, is_boss)
    
    # Resistances and weaknesses
    resistances = generate_resistances(theme, level)
    weaknesses = generate_weaknesses(theme)
    
    # Drop table
    drops = generate_drop_table(theme, level, is_boss, is_elite)
    
    monster = {
        "id": generate_uuid(),
        "name": name,
        "theme": theme,
        "monster_type": monster_type,
        "level": level,
        "stats": stats,
        "ai_type": ai_type or random.choice(list(AI_BEHAVIORS.keys())),
        "ai_behavior": ai,
        "abilities": abilities,
        "resistances": resistances,
        "weaknesses": weaknesses,
        "drops": drops,
        "is_elite": is_elite,
        "is_boss": is_boss,
        "elite_modifiers": generate_elite_modifiers(2) if is_elite else [],
        "boss_phases": generate_boss_phases(name, level) if is_boss else [],
        "current_hp": stats["hp"],
        "max_hp": stats["hp"],
        "position_x": 0.0,
        "position_y": 0.0,
        "is_alive": True,
        "aggro_target": None,
    }
    
    return monster


def get_monster_type_data(monster_type: str) -> Optional[dict]:
    """Get data for a specific monster type from the expanded system."""
    templates = MONSTER_SYSTEM.get("monster_templates", {}).get("types", {})
    return templates.get(monster_type)


def get_faction_data(faction_id: str) -> Optional[dict]:
    """Get faction data from the expanded monster system."""
    factions = MONSTER_SYSTEM.get("monster_types", {}).get("factions", {})
    for faction_key, faction_data in factions.items():
        if faction_key.lower() == faction_id.lower():
            return faction_data
    return None


def get_terrain_data(terrain_id: str) -> Optional[dict]:
    """Get terrain data from the expanded monster system."""
    terrains = MONSTER_SYSTEM.get("monster_types", {}).get("terrains", {})
    for terrain_key, terrain_data in terrains.items():
        if terrain_key.lower() == terrain_id.lower():
            return terrain_data
    return None


def select_monster_by_faction(faction_id: str, level: int) -> Optional[dict]:
    """Select a monster based on faction affiliation."""
    faction_data = get_faction_data(faction_id)
    if not faction_data:
        return None
    
    god_data = faction_data.get("god", {})
    monster_types = god_data.get("monster_types", [])
    if not monster_types:
        return None
    
    monster_type = random.choice(monster_types)
    theme = faction_id.lower()
    
    return generate_monster(theme, level)


def select_monster_by_terrain(terrain_id: str, level: int) -> Optional[dict]:
    """Select a monster based on terrain type."""
    terrain_data = get_terrain_data(terrain_id)
    if not terrain_data:
        return None
    
    monster_types = terrain_data.get("monster_types", [])
    if not monster_types:
        return None
    
    monster_type = random.choice(monster_types)
    theme = terrain_id.lower()
    
    return generate_monster(theme, level)


def generate_spawn_for_zone(zone_theme: str, zone_level: int, 
                           count: int = 10,
                           faction_id: str = None,
                           terrain_id: str = None) -> List[dict]:
    """
    Generate a spawn group for a zone with appropriate monsters.
    
    Args:
        zone_theme: The theme of the zone
        zone_level: Level of the zone
        count: Number of monsters to generate
        faction_id: Optional faction ID for faction-based spawning
        terrain_id: Optional terrain ID for terrain-based spawning
    
    Returns:
        List of generated monster dicts
    """
    monsters = []
    
    elite_chance = 0.1
    boss_chance = 0.02
    
    for i in range(count):
        is_boss = random.random() < boss_chance
        is_elite = not is_boss and random.random() < elite_chance
        
        level_variance = random.randint(-2, 2)
        monster_level = max(1, zone_level + level_variance)
        
        if faction_id and random.random() < 0.4:
            monster = select_monster_by_faction(faction_id, monster_level)
        elif terrain_id and random.random() < 0.4:
            monster = select_monster_by_terrain(terrain_id, monster_level)
        else:
            monster = generate_monster(zone_theme, monster_level, is_elite, is_boss)
        
        if monster:
            monsters.append(monster)
    
    return monsters


def get_affix_data(affix_id: str) -> Optional[dict]:
    """Get elite affix data from the monster system."""
    affixes = MONSTER_SYSTEM.get("monster_templates", {}).get("elite_affixes", {})
    return affixes.get(affix_id)


def apply_elite_affixes(monster: dict, tier: str = "elite") -> dict:
    """Apply elite affixes to a monster based on tier rating."""
    tier_ratings = MONSTER_SYSTEM.get("monster_templates", {}).get("tier_ratings", {})
    tier_data = tier_ratings.get(tier, tier_ratings.get("elite", {}))
    
    affix_pool = MONSTER_SYSTEM.get("monster_templates", {}).get("elite_affixes", {})
    
    num_affixes = tier_data.get("num_affixes", 2)
    available_affixes = list(affix_pool.keys())
    
    selected_affixes = random.sample(
        available_affixes, 
        min(num_affixes, len(available_affixes))
    )
    
    for affix_id in selected_affixes:
        affix_data = affix_pool[affix_id]
        
        if "damage_mult" in affix_data:
            monster["stats"]["damage"] = int(
                monster["stats"]["damage"] * affix_data["damage_mult"]
            )
        if "hp_mult" in affix_data:
            monster["stats"]["hp"] = int(
                monster["stats"]["hp"] * affix_data["hp_mult"]
            )
        if "armor_mult" in affix_data:
            monster["stats"]["armor"] = int(
                monster["stats"]["armor"] * affix_data["armor_mult"]
            )
        
        monster["elite_modifiers"].append(affix_data)
    
    monster["current_hp"] = monster["stats"]["hp"]
    monster["max_hp"] = monster["stats"]["hp"]
    
    return monster


def generate_named_monster(base_type: str, level: int, name: str,
                          is_boss: bool = False) -> dict:
    """Generate a specifically named monster (for quest/boss encounters)."""
    theme = "forest"
    for theme_key, theme_data in MONSTER_THEMES.items():
        if base_type in theme_data.get("monsters", []):
            theme = theme_key
            break
    
    monster = generate_monster(theme, level, is_boss=is_boss)
    monster["name"] = name
    monster["is_boss"] = is_boss
    
    if is_boss:
        monster["stats"]["hp"] = int(monster["stats"]["hp"] * 10)
        monster["stats"]["damage"] = int(monster["stats"]["damage"] * 2.5)
        monster["current_hp"] = monster["stats"]["hp"]
        monster["max_hp"] = monster["stats"]["hp"]
        monster["boss_phases"] = generate_boss_phases(name, level)
    
    return monster


def get_movement_type_data(movement_type: str) -> Optional[dict]:
    """Get movement type data (ground, flying, underground, etc.)."""
    movement_types = MONSTER_SYSTEM.get("movement_types", {})
    return movement_types.get(movement_type)


def apply_movement_modifiers(monster: dict, movement_type: str) -> dict:
    """Apply movement type modifiers to a monster."""
    move_data = get_movement_type_data(movement_type)
    if not move_data:
        return monster
    
    if "speed_modifier" in move_data:
        monster["stats"]["movement_speed"] = int(
            monster["stats"]["movement_speed"] * move_data["speed_modifier"]
        )
    
    monster["movement_type"] = movement_type
    monster["movement_data"] = move_data
    
    return monster


def generate_zone_spawn_rules(zone_id: str, zone_level: int,
                              zone_theme: str = None,
                              faction_id: str = None,
                              terrain_id: str = None) -> dict:
    """
    Generate spawn rules for a zone based on its configuration.
    
    Returns:
        Dict with spawn configuration including spawn rates, monster types, etc.
    """
    rules = {
        "zone_id": zone_id,
        "zone_level": zone_level,
        "spawns": [],
        "elite_chance": 0.1,
        "boss_chance": 0.02,
        "spawn_interval": 300,
        "max_active": 20,
        "patrol_radius": 10,
    }
    
    if faction_id:
        faction_data = get_faction_data(faction_id)
        if faction_data:
            rules["faction_id"] = faction_id
            rules["faction_name"] = faction_data.get("name", faction_id)
            rules["elite_chance"] = faction_data.get("elite_chance", 0.15)
            rules["boss_chance"] = faction_data.get("boss_chance", 0.03)
    
    if terrain_id:
        terrain_data = get_terrain_data(terrain_id)
        if terrain_data:
            rules["terrain_id"] = terrain_id
            rules["terrain_name"] = terrain_data.get("name", terrain_id)
    
    return rules


def calculate_monster_difficulty(monster: dict, player_level: int) -> str:
    """
    Calculate the difficulty rating of a monster relative to player level.
    
    Returns: "trivial", "easy", "normal", "hard", "deadly"
    """
    monster_level = monster.get("level", 1)
    level_diff = monster_level - player_level
    
    if monster.get("is_boss"):
        return "deadly"
    
    if level_diff <= -5:
        return "trivial"
    elif level_diff <= -2:
        return "easy"
    elif level_diff <= 2:
        return "normal"
    elif level_diff <= 5:
        return "hard"
    else:
        return "deadly"
