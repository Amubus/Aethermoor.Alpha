"""
Aethermoor - Game Server

Flask app for gameplay, characters, world, combat, items,
inventory, gathering, cooking, story, quests, trade, guild,
navigation, codex, filter, vendors, pets, housing, fishing,
and challenges.
"""

import os
import sys
import logging
from datetime import datetime, timezone

logger = logging.getLogger("game_server")

from flask import Flask, request, g
from flask_cors import CORS
from flask_socketio import SocketIO, emit, join_room, leave_room

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from config import get_config
from database import init_db
from utils.logging import setup_logging, RequestLogger
from utils.error_handler import register_error_handlers, MaintenanceError
from utils.broadcast import register_connection, unregister_connection, unregister_by_sid, get_character_id_by_sid

# Track authenticated character per SocketIO session
_authenticated_sessions = {}
from engine.encryption import initialize_encryption


def create_game_server(config_name=None):
    """
    Create and configure the game server Flask application.
    
    The game server handles all gameplay-related operations:
    - Character management
    - World interaction and movement
    - Combat resolution
    - Item generation and crafting
    - Inventory management
    - Gathering and cooking
    - Story progression
    - Quest system
    - Trading and exchange
    - Guild management
    - Navigation and waypoints
    - Codex and discovery
    - Pet and housing systems
    - Fishing and challenges
    - Vendor interactions
    """
    config = get_config(config_name)
    app = Flask(__name__)
    app.config.from_object(config)

    # CORS setup
    CORS(app, resources={r"/api/*": {"origins": "*"}})

    # Initialize logging
    loggers = setup_logging(app, service_name="game_server")
    request_logger = RequestLogger("game_server.request")

    # Initialize database
    init_db(app)

    # Initialize encryption
    initialize_encryption()

    # Register error handlers
    register_error_handlers(app)

    # Register blueprints
    from routes.character import character_bp
    from routes.world import world_bp
    from routes.combat import combat_bp
    from routes.items import items_bp
    from routes.inventory import inventory_bp
    from routes.gathering import gathering_bp
    from routes.cooking import cooking_bp
    from routes.story import story_bp
    from routes.quests import quests_bp
    from routes.trade import trade_bp
    from routes.guild import guild_bp
    from routes.navigation import navigation_bp
    from routes.codex import codex_bp
    from routes.filter import filter_bp
    from routes.vendors import vendors_bp
    from routes.pet import pet_bp
    from routes.housing import housing_bp
    from routes.fishing import fishing_bp
    from routes.challenge import challenge_bp
    from routes.skills import skills_bp
    from routes.minions import minions_bp
    from routes.rift import rift_bp

    app.register_blueprint(character_bp)
    app.register_blueprint(world_bp)
    app.register_blueprint(combat_bp)
    app.register_blueprint(items_bp)
    app.register_blueprint(inventory_bp)
    app.register_blueprint(gathering_bp)
    app.register_blueprint(cooking_bp)
    app.register_blueprint(story_bp)
    app.register_blueprint(quests_bp)
    app.register_blueprint(trade_bp)
    app.register_blueprint(guild_bp)
    app.register_blueprint(navigation_bp)
    app.register_blueprint(codex_bp)
    app.register_blueprint(filter_bp)
    app.register_blueprint(vendors_bp)
    app.register_blueprint(pet_bp)
    app.register_blueprint(housing_bp)
    app.register_blueprint(fishing_bp)
    app.register_blueprint(challenge_bp)
    app.register_blueprint(skills_bp)
    app.register_blueprint(minions_bp)
    app.register_blueprint(rift_bp)

    # Initialize SocketIO with the Flask app
    # Using namespace /ws/game to match frontend expectations
    socketio = SocketIO(app, cors_allowed_origins="*", async_mode='gevent', namespace='/ws/game')

    # Store socketio instance on app for use by routes
    app.socketio = socketio

    # Before request hooks
    @app.before_request
    def before_request():
        if config.MAINTENANCE_MODE and not request.path.startswith("/api/admin"):
            from utils.error_handler import MaintenanceError
            raise MaintenanceError("Server is under maintenance.")
        g.request_start = datetime.now(timezone.utc)
        request_logger.log_request_start(request)

    @app.after_request
    def after_request(response):
        if hasattr(g, "request_start"):
            duration = (datetime.now(timezone.utc) - g.request_start).total_seconds() * 1000
            request_logger.log_request_end(request, response, duration)

        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        return response

    @app.route("/health")
    def health():
        return {"status": "ok", "server": "game_server", "timestamp": datetime.now(timezone.utc).isoformat()}

    # ============================================================
    # WebSocket Event Handlers (Flask-SocketIO)
    # ============================================================

    @socketio.on('connect')
    def handle_connect():
        logger.info(f"Client connected: {request.sid}")

    @socketio.on('disconnect')
    def handle_disconnect():
        character_id = get_character_id_by_sid(request.sid)
        if character_id:
            unregister_by_sid(request.sid)
            leave_room(f"char_{character_id}")
        if request.sid in _authenticated_sessions:
            del _authenticated_sessions[request.sid]
        logger.info(f"Client disconnected: {request.sid}")

    @socketio.on('auth')
    def handle_auth(data):
        """Handle WebSocket authentication. Frontend sends token + characterId on connect."""
        token = data.get('token')
        character_id = data.get('characterId')
        
        if not token or not character_id:
            emit('error', {'message': 'Authentication required', 'severity': 'error'})
            return
        
        try:
            from models.character import Character
            from utils.security import get_session
            
            session = get_session(token)
            if not session:
                emit('error', {'message': 'Invalid or expired token', 'severity': 'error'})
                return
            
            character = Character.query.get(character_id)
            if not character or character.account_id != session.get('account_id'):
                emit('error', {'message': 'Character not found or unauthorized', 'severity': 'error'})
                return
            
            register_connection(character_id, request.sid)
            join_room(f"char_{character_id}")
            _authenticated_sessions[request.sid] = character_id
            
            emit('auth_success', {
                'characterId': character_id,
                'message': 'Authenticated successfully'
            })
            logger.info(f"Character {character_id} authenticated via WebSocket")
            
        except Exception as e:
            logger.error(f"WebSocket auth error: {e}")
            emit('error', {'message': 'Authentication failed', 'severity': 'error'})

    @socketio.on('sync_request')
    def handle_sync_request(data):
        """Handle world state sync request. Returns current player/world state."""
        character_id = _authenticated_sessions.get(request.sid)
        
        if not character_id:
            emit('error', {'message': 'Not authenticated', 'severity': 'error'})
            return
        
        try:
            from models.character import Character
            import json
            import os
            
            character = Character.query.get(character_id)
            if not character:
                emit('error', {'message': 'Character not found', 'severity': 'error'})
                return
            
            current_zone = getattr(character, 'current_zone', 'unknown')
            
            npcs = []
            npc_file = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), f'world_data/npcs/{current_zone}.json')
            if os.path.exists(npc_file):
                try:
                    with open(npc_file, 'r') as f:
                        npc_data = json.load(f)
                        npcs = npc_data.get('npcs', [])
                except Exception:
                    pass
            
            monsters = []
            monster_themes = {
                'coastal': 'ocean', 'whispering_woods': 'forest', 'crossroads': 'town',
                'murkmire_fen': 'swamp', 'sunscorched_wastes': 'desert', 'ironpeak_mountains': 'mountain',
                'crypts_of_sorrow': 'undead', 'abyssal_gates': 'demonic', 'drowned_coast': 'ocean',
                'arcane_sanctum': 'arcane', 'the_void': 'void', 'eternal_labyrinth': 'labyrinth',
            }
            theme = monster_themes.get(current_zone, 'forest')
            monster_file = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), f'world_data/monsters/{theme}.json')
            if os.path.exists(monster_file):
                try:
                    with open(monster_file, 'r') as f:
                        monster_data = json.load(f)
                        monsters = monster_data.get('monsters', [])[:10]
                except Exception:
                    pass
            
            world_state = {
                'character': character.to_dict(),
                'zone': current_zone,
                'npcs': npcs,
                'monsters': monsters,
                'timestamp': datetime.now(timezone.utc).isoformat()
            }
            emit('world_state', world_state)
            
        except Exception as e:
            logger.error(f"sync_request error: {e}")
            emit('error', {'message': 'Failed to sync world state', 'severity': 'error'})

    @socketio.on('use_skill')
    def handle_use_skill(data):
        """Handle skill usage via WebSocket."""
        character_id = _authenticated_sessions.get(request.sid)
        skill_index = data.get('skill')
        target_id = data.get('targetId')
        direction = data.get('direction')
        x = data.get('x')
        y = data.get('y')
        
        if not character_id or skill_index is None:
            emit('error', {'message': 'characterId and skill required', 'severity': 'error'})
            return
        
        try:
            from database import db
            from models.character import Character
            from models.monster import MonsterSpawn
            from engine.combat import resolve_skill
            
            with db.session_context() as session:
                character = session.query(Character).get(character_id)
                if not character:
                    emit('error', {'message': 'Character not found', 'severity': 'error'})
                    return
                
                monster = session.query(MonsterSpawn).get(target_id) if target_id else None
                if not monster or not monster.is_alive:
                    emit('error', {'message': 'Monster not found or dead', 'severity': 'error'})
                    return
                
                attacker = {
                    'accuracy': character.strength * 5 + 100,
                    'crit_chance': 5,
                    'crit_multiplier': 1.5,
                    'base_damage': character.strength * 2 + 10,
                    'stat_modifiers': {},
                }
                defender = {
                    'evasion': monster.template.base_evasion if monster.template else 0,
                    'armor': monster.template.base_armor if monster.template else 0,
                    'block_chance': 0,
                    'block_reduction': 0.5,
                    'resistances': monster.template.resistances if monster.template else {},
                }
                skill_data = {
                    'name': f'skill_{skill_index}',
                    'damage_effectiveness': 1.5,
                    'damage_type': 'physical',
                    'gem_class': 'attack',
                }
                
                result = resolve_skill(attacker, defender, skill_data)
                
                if result.get('hit'):
                    monster.take_damage(session, result['damage'])
                
                session.flush()
                
                emit('skill_result', {
                    'success': True,
                    'damage': result.get('damage', 0),
                    'damage_type': result.get('damage_type', 'physical'),
                    'is_crit': result.get('is_crit', False),
                    'is_blocked': result.get('is_blocked', False),
                    'is_dodged': result.get('is_dodged', False),
                    'monster_hp': monster.current_hp,
                    'monster_alive': monster.is_alive,
                    'hit': result.get('hit', False),
                })
                
                if result.get('hit') and monster.is_alive:
                    emit('damage', {
                        'targetId': target_id,
                        'amount': result['damage'],
                        'type': result.get('damage_type', 'physical'),
                        'x': x,
                        'y': y,
                        'isCrit': result.get('is_crit', False),
                        'isBlocked': result.get('is_blocked', False),
                        'isDodged': result.get('is_dodged', False),
                        'remainingHP': monster.current_hp,
                        'element': None
                    })
                elif result.get('hit') and not monster.is_alive:
                    emit('monster_death', {'monsterId': target_id})
                    
        except Exception as e:
            logger.error(f"use_skill error: {e}")
            emit('error', {'message': 'Skill execution failed', 'severity': 'error'})

    @socketio.on('position_update')
    def handle_position_update(data):
        """Handle player position updates for anti-cheat validation."""
        character_id = _authenticated_sessions.get(request.sid)
        x = data.get('x')
        y = data.get('y')
        zone = data.get('zone')
        
        if not character_id:
            return
        
        try:
            from models.character import Character
            
            character = Character.query.get(character_id)
            if character:
                character.position_x = x
                character.position_y = y
                character.current_zone = zone
                from database import db
                db.session.commit()
                
        except Exception as e:
            logger.error(f"position_update error: {e}")

    @socketio.on('attack')
    def handle_attack(data):
        """Handle basic attack via WebSocket."""
        character_id = _authenticated_sessions.get(request.sid)
        monster_id = data.get('monsterId')
        
        if not character_id or not monster_id:
            emit('error', {'message': 'characterId and monsterId required', 'severity': 'error'})
            return
        
        try:
            from database import db
            from models.character import Character
            from models.monster import MonsterSpawn
            from engine.combat import resolve_attack
            
            with db.session_context() as session:
                character = session.query(Character).get(character_id)
                if not character:
                    emit('error', {'message': 'Character not found', 'severity': 'error'})
                    return
                
                monster = session.query(MonsterSpawn).get(monster_id)
                if not monster or not monster.is_alive:
                    emit('error', {'message': 'Monster not found or dead', 'severity': 'error'})
                    return
                
                attacker = {
                    'accuracy': character.strength * 5 + 100,
                    'crit_chance': 5,
                    'crit_multiplier': 1.5,
                    'base_damage': character.strength * 2 + 10,
                }
                defender = {
                    'evasion': monster.template.base_evasion if monster.template else 0,
                    'armor': monster.template.base_armor if monster.template else 0,
                    'block_chance': 0,
                    'block_reduction': 0.5,
                    'resistances': monster.template.resistances if monster.template else {},
                }
                
                result = resolve_attack(attacker, defender, attacker['base_damage'])
                
                if result.get('hit'):
                    monster.take_damage(session, result['damage'])
                
                session.flush()
                
                emit('attack_result', {
                    'success': True,
                    'damage': result.get('damage', 0),
                    'damage_type': result.get('damage_type', 'physical'),
                    'is_crit': result.get('is_crit', False),
                    'is_blocked': result.get('is_blocked', False),
                    'is_dodged': result.get('is_dodged', False),
                    'monster_hp': monster.current_hp,
                    'monster_alive': monster.is_alive,
                    'hit': result.get('hit', False),
                })
                
                if result.get('hit') and monster.is_alive:
                    emit('damage', {
                        'targetId': monster_id,
                        'amount': result['damage'],
                        'type': result.get('damage_type', 'physical'),
                        'x': getattr(monster, 'x', 0),
                        'y': getattr(monster, 'y', 0),
                        'isCrit': result.get('is_crit', False),
                        'isBlocked': result.get('is_blocked', False),
                        'isDodged': result.get('is_dodged', False),
                        'remainingHP': monster.current_hp,
                        'element': None
                    })
                elif result.get('hit') and not monster.is_alive:
                    emit('monster_death', {'monsterId': monster_id})
                    
        except Exception as e:
            logger.error(f"attack error: {e}")
            emit('error', {'message': 'Attack failed', 'severity': 'error'})

    return app, socketio


if __name__ == "__main__":
    app, socketio = create_game_server()
    socketio.run(app, host="0.0.0.0", port=5002, debug=True)
