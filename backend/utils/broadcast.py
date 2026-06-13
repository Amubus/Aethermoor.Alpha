"""
Aethermoor - Broadcast Utility

Provides server-to-client WebSocket message broadcasting.
Used by game_server.py (Flask-SocketIO) to push messages to connected clients.

Usage:
    from utils.broadcast import broadcast_to_player, broadcast_damage, broadcast_xp_gain
    
    # Send damage to a specific player
    broadcast_damage(socketio, character_id, {
        'targetId': monster_id,
        'amount': damage,
        'type': 'physical',
        'x': monster_x,
        'y': monster_y,
        'remainingHP': new_hp
    })
"""

import logging

logger = logging.getLogger(__name__)

_active_connections = {}
_reverse_lookup = {}


def register_connection(character_id, sid):
    """Register a WebSocket connection for a character."""
    _active_connections[character_id] = sid
    _reverse_lookup[sid] = character_id
    logger.debug(f"Registered WebSocket for character {character_id}: {sid}")


def unregister_connection(character_id):
    """Unregister a WebSocket connection for a character."""
    if character_id in _active_connections:
        sid = _active_connections[character_id]
        if sid in _reverse_lookup:
            del _reverse_lookup[sid]
        del _active_connections[character_id]
        logger.debug(f"Unregistered WebSocket for character {character_id}")


def unregister_by_sid(sid):
    """Unregister a WebSocket connection by session ID."""
    if sid in _reverse_lookup:
        character_id = _reverse_lookup[sid]
        if character_id in _active_connections:
            del _active_connections[character_id]
        del _reverse_lookup[sid]
        logger.debug(f"Unregistered WebSocket for sid {sid}")


def get_sid(character_id):
    """Get the SocketIO session ID for a character."""
    return _active_connections.get(character_id)


def get_character_id_by_sid(sid):
    """Get the character ID associated with a session ID."""
    return _reverse_lookup.get(sid)


def broadcast_to_player(socketio, character_id, event, data):
    """Send a message to a specific player's WebSocket connection."""
    sid = get_sid(character_id)
    if sid:
        socketio.emit(event, data, room=sid)
        return True
    return False


def broadcast_damage(socketio, character_id, damage_data):
    """Broadcast damage event to a player."""
    return broadcast_to_player(socketio, character_id, 'damage', damage_data)


def broadcast_xp_gain(socketio, character_id, xp_data):
    """Broadcast XP gain event to a player."""
    return broadcast_to_player(socketio, character_id, 'xp_gain', xp_data)


def broadcast_level_up(socketio, character_id, level):
    """Broadcast level up event to a player."""
    return broadcast_to_player(socketio, character_id, 'level_up', {'level': level})


def broadcast_loot_drop(socketio, character_id, loot_data):
    """Broadcast loot drop event to a player."""
    return broadcast_to_player(socketio, character_id, 'loot_drop', loot_data)


def broadcast_chat(socketio, character_id, channel, sender, text):
    """Broadcast chat message to a player."""
    return broadcast_to_player(socketio, character_id, 'chat', {
        'channel': channel,
        'sender': sender,
        'text': text
    })


def broadcast_entity_update(socketio, character_id, entity_data):
    """Broadcast entity update (e.g., monster position change) to a player."""
    return broadcast_to_player(socketio, character_id, 'entity_update', entity_data)


def broadcast_player_stats(socketio, character_id, stats_data):
    """Broadcast player stats update to a player."""
    return broadcast_to_player(socketio, character_id, 'player_stats', stats_data)


def broadcast_inventory_update(socketio, character_id, items, gold):
    """Broadcast inventory update to a player."""
    return broadcast_to_player(socketio, character_id, 'inventory_update', {
        'items': items,
        'gold': gold
    })


def broadcast_skill_cooldown(socketio, character_id, skill_index, duration, max_duration):
    """Broadcast skill cooldown update to a player."""
    return broadcast_to_player(socketio, character_id, 'skill_cooldown', {
        'skill': skill_index,
        'duration': duration,
        'maxDuration': max_duration
    })


def broadcast_zone_change(socketio, character_id, zone_data):
    """Broadcast zone change to a player."""
    return broadcast_to_player(socketio, character_id, 'zone_change', zone_data)


def broadcast_quest_update(socketio, character_id, quest_data):
    """Broadcast quest update to a player."""
    return broadcast_to_player(socketio, character_id, 'quest_update', quest_data)


def broadcast_death(socketio, character_id, cause):
    """Broadcast player death to a player."""
    return broadcast_to_player(socketio, character_id, 'death', {'cause': cause})


def broadcast_monster_death(socketio, character_id, monster_id):
    """Broadcast monster death to a player."""
    return broadcast_to_player(socketio, character_id, 'monster_death', {'monsterId': monster_id})


def broadcast_minion_update(socketio, character_id, minion_data):
    """Broadcast minion update to a player."""
    return broadcast_to_player(socketio, character_id, 'minion_update', minion_data)


def broadcast_buff_add(socketio, character_id, buff_data):
    """Broadcast buff addition to a player."""
    return broadcast_to_player(socketio, character_id, 'buff_add', buff_data)


def broadcast_debuff_add(socketio, character_id, debuff_data):
    """Broadcast debuff addition to a player."""
    return broadcast_to_player(socketio, character_id, 'debuff_add', debuff_data)


def broadcast_npc_dialogue(socketio, character_id, npc, lines, options):
    """Broadcast NPC dialogue to a player."""
    return broadcast_to_player(socketio, character_id, 'npc_dialogue', {
        'npc': npc,
        'lines': lines,
        'options': options
    })


def broadcast_world_state(socketio, character_id, world_state):
    """Broadcast full world state to a player (for sync_request)."""
    return broadcast_to_player(socketio, character_id, 'world_state', world_state)


def broadcast_error(socketio, character_id, message, severity='error'):
    """Broadcast error message to a player."""
    return broadcast_to_player(socketio, character_id, 'error', {
        'message': message,
        'severity': severity
    })


def broadcast_cutscene(socketio, character_id, cutscene_data):
    """Broadcast cutscene to a player."""
    return broadcast_to_player(socketio, character_id, 'cutscene', cutscene_data)


def broadcast_to_all(socketio, message):
    """Broadcast a message to all connected players."""
    for character_id in list(_active_connections.keys()):
        broadcast_to_player(socketio, character_id, message.get('type', 'broadcast'), message.get('data', message))
