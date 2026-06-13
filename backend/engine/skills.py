"""
Aethermoor - Skill System Engine

Skill tree definition, passive node connections, jewel socket system,
skill gem leveling, support gem linking, aura system, curse system,
movement skills, and minion skills.
"""

import random
from typing import Dict, List, Optional, Set, Tuple
from utils.helpers import clamp

# Skill tree structure (simplified graph)
SKILL_TREE_NODES = {
    "start_marauder": {"type": "start", "class": "marauder", "x": -30, "y": 0, "bonuses": [], "connections": ["str_1", "str_2", "life_1"]},
    "start_witch": {"type": "start", "class": "witch", "x": 30, "y": 0, "bonuses": [], "connections": ["int_1", "int_2", "mana_1"]},
    "start_dex": {"type": "start", "class": "dexterity", "x": 0, "y": 30, "bonuses": [], "connections": ["dex_1", "dex_2", "evasion_1"]},
    
    # Strength nodes
    "str_1": {"type": "normal", "x": -25, "y": 0, "bonuses": [{"stat": "strength", "value": 10}], "connections": ["str_2", "life_1", "melee_dmg_1"]},
    "str_2": {"type": "normal", "x": -20, "y": -5, "bonuses": [{"stat": "strength", "value": 12}], "connections": ["str_3", "armor_1"]},
    "str_3": {"type": "notable", "x": -15, "y": -10, "bonuses": [{"stat": "strength", "value": 20}, {"stat": "life_percent", "value": 8}], "connections": ["melee_dmg_2"]},
    
    # Intelligence nodes
    "int_1": {"type": "normal", "x": 25, "y": 0, "bonuses": [{"stat": "intelligence", "value": 10}], "connections": ["int_2", "mana_1", "spell_dmg_1"]},
    "int_2": {"type": "normal", "x": 20, "y": 5, "bonuses": [{"stat": "intelligence", "value": 12}], "connections": ["int_3", "es_1"]},
    "int_3": {"type": "notable", "x": 15, "y": 10, "bonuses": [{"stat": "intelligence", "value": 20}, {"stat": "mana_percent", "value": 8}], "connections": ["spell_dmg_2"]},
    
    # Dexterity nodes
    "dex_1": {"type": "normal", "x": 0, "y": 25, "bonuses": [{"stat": "dexterity", "value": 10}], "connections": ["dex_2", "evasion_1", "attack_speed_1"]},
    "dex_2": {"type": "normal", "x": 5, "y": 20, "bonuses": [{"stat": "dexterity", "value": 12}], "connections": ["dex_3", "crit_1"]},
    "dex_3": {"type": "notable", "x": 10, "y": 15, "bonuses": [{"stat": "dexterity", "value": 20}, {"stat": "evasion_rating", "value": 15}], "connections": ["attack_speed_2"]},
    
    # Life nodes
    "life_1": {"type": "normal", "x": -25, "y": 5, "bonuses": [{"stat": "life", "value": 20}], "connections": ["str_1", "life_2"]},
    "life_2": {"type": "notable", "x": -20, "y": 10, "bonuses": [{"stat": "life", "value": 40}, {"stat": "life_percent", "value": 5}], "connections": ["life_3"]},
    "life_3": {"type": "keystone", "x": -15, "y": 15, "bonuses": [{"stat": "life_percent", "value": 30}, {"stat": "mana", "value": -50}], "connections": []},
    
    # Mana nodes
    "mana_1": {"type": "normal", "x": 25, "y": -5, "bonuses": [{"stat": "mana", "value": 15}], "connections": ["int_1", "mana_2"]},
    "mana_2": {"type": "notable", "x": 20, "y": -10, "bonuses": [{"stat": "mana", "value": 30}, {"stat": "mana_regen", "value": 10}], "connections": ["mana_3"]},
    "mana_3": {"type": "keystone", "x": 15, "y": -15, "bonuses": [{"stat": "mana_percent", "value": 50}, {"stat": "damage_percent", "value": -25}], "connections": []},
    
    # Damage nodes
    "melee_dmg_1": {"type": "normal", "x": -20, "y": -5, "bonuses": [{"stat": "melee_physical_damage", "value": 10}], "connections": ["str_1", "melee_dmg_2"]},
    "melee_dmg_2": {"type": "notable", "x": -15, "y": -10, "bonuses": [{"stat": "melee_physical_damage", "value": 25}], "connections": ["str_3"]},
    "spell_dmg_1": {"type": "normal", "x": 20, "y": -5, "bonuses": [{"stat": "spell_damage", "value": 10}], "connections": ["int_1", "spell_dmg_2"]},
    "spell_dmg_2": {"type": "notable", "x": 15, "y": -10, "bonuses": [{"stat": "spell_damage", "value": 25}], "connections": ["int_3"]},
    
    # Defense nodes
    "armor_1": {"type": "normal", "x": -15, "y": 0, "bonuses": [{"stat": "armor", "value": 100}], "connections": ["str_2"]},
    "es_1": {"type": "normal", "x": 15, "y": 0, "bonuses": [{"stat": "energy_shield", "value": 30}], "connections": ["int_2"]},
    "evasion_1": {"type": "normal", "x": 0, "y": 20, "bonuses": [{"stat": "evasion_rating", "value": 50}], "connections": ["dex_1"]},
    
    # Offense nodes
    "attack_speed_1": {"type": "normal", "x": 0, "y": 15, "bonuses": [{"stat": "attack_speed", "value": 5}], "connections": ["dex_1", "attack_speed_2"]},
    "attack_speed_2": {"type": "notable", "x": 5, "y": 10, "bonuses": [{"stat": "attack_speed", "value": 12}], "connections": ["dex_3"]},
    "crit_1": {"type": "normal", "x": 10, "y": 20, "bonuses": [{"stat": "critical_strike_chance", "value": 10}], "connections": ["dex_2"]},
    
    # Jewel sockets
    "jewel_socket_1": {"type": "jewel_socket", "x": -10, "y": 5, "bonuses": [], "connections": ["life_2", "melee_dmg_2"]},
    "jewel_socket_2": {"type": "jewel_socket", "x": 10, "y": -5, "bonuses": [], "connections": ["mana_2", "spell_dmg_2"]},
    "jewel_socket_3": {"type": "jewel_socket", "x": 5, "y": 25, "bonuses": [], "connections": ["dex_3", "attack_speed_2"]},
}

# Jewel types
JEWEL_TYPES = {
    "ruby": {"stat": "fire_damage", "value_range": (5, 15), "radius": 5},
    "sapphire": {"stat": "cold_damage", "value_range": (5, 15), "radius": 5},
    "emerald": {"stat": "lightning_damage", "value_range": (5, 15), "radius": 5},
    "diamond": {"stat": "critical_strike_chance", "value_range": (5, 12), "radius": 5},
    "prismatic": {"stat": "all_resistances", "value_range": (3, 8), "radius": 5},
    "timeless": {"stat": "random_keystone", "value_range": (1, 1), "radius": 8},
    "abyssal": {"stat": "flat_damage", "value_range": (3, 10), "radius": 3},
    "mutation": {"stat": "chaos_damage", "value_range": (5, 15), "radius": 5},
}

# Aura definitions
AURAS = {
    "haste": {"stat": "movement_speed", "value": 20, "mana_reserve": 15, "description": "Increased movement speed"},
    "anger": {"stat": "physical_damage", "value": 25, "mana_reserve": 15, "description": "Added fire damage to attacks"},
    "hatred": {"stat": "cold_damage", "value": 25, "mana_reserve": 15, "description": "Added cold damage to attacks"},
    "wrath": {"stat": "lightning_damage", "value": 25, "mana_reserve": 15, "description": "Added lightning damage to attacks"},
    "grace": {"stat": "evasion_rating", "value": 30, "mana_reserve": 15, "description": "Increased evasion rating"},
    "discipline": {"stat": "energy_shield", "value": 30, "mana_reserve": 15, "description": "Increased energy shield"},
    "determination": {"stat": "armor", "value": 30, "mana_reserve": 15, "description": "Increased armor"},
    "vitality": {"stat": "life_regen", "value": 15, "mana_reserve": 15, "description": "Increased life regeneration"},
    "clarity": {"stat": "mana_regen", "value": 15, "mana_reserve": 10, "description": "Increased mana regeneration"},
    "pride": {"stat": "damage_vs_enemies", "value": 20, "mana_reserve": 20, "description": "More damage against affected enemies"},
}

# Curse definitions
CURSES = {
    "vulnerability": {"effect": "physical_damage_taken", "value": 20, "duration": 8, "description": "Enemies take more physical damage"},
    "flammability": {"effect": "fire_damage_taken", "value": 25, "duration": 8, "description": "Enemies take more fire damage"},
    "frostbite": {"effect": "cold_damage_taken", "value": 25, "duration": 8, "description": "Enemies take more cold damage"},
    "conductivity": {"effect": "lightning_damage_taken", "value": 25, "duration": 8, "description": "Enemies take more lightning damage"},
    "despair": {"effect": "chaos_damage_taken", "value": 20, "duration": 8, "description": "Enemies take more chaos damage"},
    "temporal_chains": {"effect": "action_speed", "value": -20, "duration": 8, "description": "Enemies are slowed"},
    "enfeeble": {"effect": "enemy_damage", "value": -25, "duration": 8, "description": "Enemies deal less damage"},
}

# Movement skills
MOVEMENT_SKILLS = {
    "leap_slam": {"type": "movement", "distance": 10, "cooldown": 3, "mana_cost": 20, "description": "Leap to target location"},
    "whirling_blades": {"type": "movement_attack", "distance": 8, "cooldown": 2, "mana_cost": 15, "description": "Spin through enemies to target location"},
    "flame_dash": {"type": "movement", "distance": 12, "cooldown": 4, "mana_cost": 25, "description": "Dash through flames, leaving a fire trail"},
    "shield_charge": {"type": "movement_attack", "distance": 15, "cooldown": 3, "mana_cost": 20, "description": "Charge forward with shield"},
    "blink": {"type": "movement", "distance": 8, "cooldown": 5, "mana_cost": 30, "description": "Instantly teleport to target location"},
}


def calculate_passive_bonuses(allocated_nodes: List[str]) -> Dict[str, float]:
    """Calculate total stat bonuses from allocated passive nodes."""
    bonuses = {}
    for node_id in allocated_nodes:
        node = SKILL_TREE_NODES.get(node_id)
        if not node:
            continue
        for bonus in node.get("bonuses", []):
            stat = bonus["stat"]
            value = bonus["value"]
            bonuses[stat] = bonuses.get(stat, 0) + value
    return bonuses


def can_allocate_node(allocated_nodes: Set[str], target_node: str, available_points: int) -> Tuple[bool, str]:
    """Check if a node can be allocated."""
    if available_points <= 0:
        return False, "No passive points available"
    
    if target_node in allocated_nodes:
        return False, "Node already allocated"
    
    node = SKILL_TREE_NODES.get(target_node)
    if not node:
        return False, "Node does not exist"
    
    # Check if connected to an allocated node (or is a start node)
    if node["type"] == "start":
        return True, "Valid"
    
    connections = node.get("connections", [])
    # Check reverse connections too
    connected = False
    for conn_node in allocated_nodes:
        conn_data = SKILL_TREE_NODES.get(conn_node, {})
        if target_node in conn_data.get("connections", []):
            connected = True
            break
        if conn_node in connections:
            connected = True
            break
    
    if not connected:
        return False, "Node is not connected to allocated nodes"
    
    return True, "Valid"


def calculate_jewel_bonus(jewel: dict, socket_position: Tuple[float, float]) -> Dict[str, float]:
    """Calculate bonuses from a jewel based on type and position."""
    jewel_type = jewel.get("type", "ruby")
    jewel_def = JEWEL_TYPES.get(jewel_type, {})
    
    stat = jewel_def.get("stat", "strength")
    value_range = jewel_def.get("value_range", (1, 5))
    value = random.randint(value_range[0], value_range[1])
    
    return {stat: value}


def get_aura_mana_cost(aura_name: str) -> int:
    """Get the mana reservation cost for an aura."""
    aura = AURAS.get(aura_name)
    if not aura:
        return 0
    return aura.get("mana_reserve", 0)


def can_cast_curse(active_curses: int, max_curses: int = 1) -> bool:
    """Check if a new curse can be cast."""
    return active_curses < max_curses
