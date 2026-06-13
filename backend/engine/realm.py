"""
Aethermoor - Realm Persistence Engine

Handles saving and loading the game world's state across server restarts.
- World seeds and terrain generation
- Zone layouts and persistent data
- Realm documents for each world
- Player world state (discovered zones, waypoints, etc.)

Philosophy:
- Realm data is regenerated from seeds on server start
- Zone layouts are deterministic based on seed + zone_id
- Only dynamic state (discoveries, modifications) is persisted
"""

import json
import hashlib
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List, Optional, Any, Set
from dataclasses import dataclass, field, asdict
from config import get_config

REALM_DATA_DIR = Path(__file__).parent.parent.parent / "world_data" / "realms"
REALM_DOCUMENT_PATH = REALM_DATA_DIR / "realm.json"
ZONE_CACHE_DIR = REALM_DATA_DIR / "zones"


@dataclass
class ZoneDiscovery:
    """Track player's zone discovery state."""
    zone_id: str
    first_visited: str
    visits: int = 0
    discovered_secrets: List[str] = field(default_factory=list)
    completed: bool = False


@dataclass
class WaypointState:
    """Track waypoint unlock state."""
    waypoint_id: str
    unlocked: bool
    unlocked_at: Optional[str] = None
    unlocked_by: Optional[str] = None


@dataclass
class ZonePersistentState:
    """Persistent state for a specific zone."""
    zone_id: str
    seed: int
    discovered_players: List[int] = field(default_factory=list)
    unlocked_waypoints: List[str] = field(default_factory=list)
    dynamic_pois: List[Dict] = field(default_factory=list)
    modified_tiles: Dict[str, str] = field(default_factory=dict)
    spawns: List[Dict] = field(default_factory=list)
    last_spawn_reset: Optional[str] = None


@dataclass
class RealmDocument:
    """Main realm document tracking world state."""
    realm_id: str
    realm_name: str
    created_at: str
    last_modified: str
    world_seed: int
    version: str = "1.0"
    
    zones: Dict[str, ZonePersistentState] = field(default_factory=dict)
    player_discoveries: Dict[int, Dict[str, ZoneDiscovery]] = field(default_factory=dict)
    player_waypoints: Dict[int, List[WaypointState]] = field(default_factory=dict)
    
    active_events: List[str] = field(default_factory=list)
    global_modifiers: List[Dict] = field(default_factory=list)
    
    statistics: Dict[str, Any] = field(default_factory=dict)
    
    def to_dict(self) -> dict:
        """Convert to dictionary for JSON serialization."""
        data = {
            "realm_id": self.realm_id,
            "realm_name": self.realm_name,
            "created_at": self.created_at,
            "last_modified": self.last_modified,
            "world_seed": self.world_seed,
            "version": self.version,
            "zones": {},
            "player_discoveries": {},
            "player_waypoints": {},
            "active_events": self.active_events,
            "global_modifiers": self.global_modifiers,
            "statistics": self.statistics,
        }
        
        for zone_id, zone_state in self.zones.items():
            data["zones"][zone_id] = {
                "zone_id": zone_state.zone_id,
                "seed": zone_state.seed,
                "discovered_players": zone_state.discovered_players,
                "unlocked_waypoints": zone_state.unlocked_waypoints,
                "dynamic_pois": zone_state.dynamic_pois,
                "modified_tiles": zone_state.modified_tiles,
                "spawns": zone_state.spawns,
                "last_spawn_reset": zone_state.last_spawn_reset,
            }
        
        for player_id, discoveries in self.player_discoveries.items():
            data["player_discoveries"][str(player_id)] = {}
            for zone_id, discovery in discoveries.items():
                data["player_discoveries"][str(player_id)][zone_id] = asdict(discovery)
        
        for player_id, waypoints in self.player_waypoints.items():
            data["player_waypoints"][str(player_id)] = [
                asdict(wp) for wp in waypoints
            ]
        
        return data
    
    @classmethod
    def from_dict(cls, data: dict) -> "RealmDocument":
        """Create from dictionary."""
        zones = {}
        for zone_id, zone_data in data.get("zones", {}).items():
            zones[zone_id] = ZonePersistentState(
                zone_id=zone_data["zone_id"],
                seed=zone_data["seed"],
                discovered_players=zone_data.get("discovered_players", []),
                unlocked_waypoints=zone_data.get("unlocked_waypoints", []),
                dynamic_pois=zone_data.get("dynamic_pois", []),
                modified_tiles=zone_data.get("modified_tiles", {}),
                spawns=zone_data.get("spawns", []),
                last_spawn_reset=zone_data.get("last_spawn_reset"),
            )
        
        player_discoveries = {}
        for player_id_str, discoveries in data.get("player_discoveries", {}).items():
            player_id = int(player_id_str)
            player_discoveries[player_id] = {}
            for zone_id, disc_data in discoveries.items():
                player_discoveries[player_id][zone_id] = ZoneDiscovery(**disc_data)
        
        player_waypoints = {}
        for player_id_str, waypoints in data.get("player_waypoints", {}).items():
            player_id = int(player_id_str)
            player_waypoints[player_id] = [WaypointState(**wp) for wp in waypoints]
        
        return cls(
            realm_id=data["realm_id"],
            realm_name=data["realm_name"],
            created_at=data["created_at"],
            last_modified=data["last_modified"],
            world_seed=data["world_seed"],
            version=data.get("version", "1.0"),
            active_events=data.get("active_events", []),
            global_modifiers=data.get("global_modifiers", []),
            statistics=data.get("statistics", {}),
            zones=zones,
            player_discoveries=player_discoveries,
            player_waypoints=player_waypoints,
        )


class RealmEngine:
    """
    Manages realm persistence across server restarts.
    
    The realm system ensures that:
    1. World layouts are deterministic based on seeds
    2. Player discoveries and progress are persisted
    3. Zone state (spawns, modifications) survives restarts
    4. Multiple realms can exist (for future multi-world support)
    """
    
    def __init__(self, realm_id: str = "aethermoor"):
        self.realm_id = realm_id
        self.realm_doc: Optional[RealmDocument] = None
        self._ensure_directories()
        self._load_realm()
    
    def _ensure_directories(self):
        """Ensure realm directories exist."""
        REALM_DATA_DIR.mkdir(parents=True, exist_ok=True)
        ZONE_CACHE_DIR.mkdir(parents=True, exist_ok=True)
    
    def _load_realm(self):
        """Load realm document from disk."""
        if REALM_DOCUMENT_PATH.exists():
            try:
                with open(REALM_DOCUMENT_PATH, 'r') as f:
                    data = json.load(f)
                if data.get("realm_id") == self.realm_id:
                    self.realm_doc = RealmDocument.from_dict(data)
                    return
            except Exception:
                pass
        
        self._create_new_realm()
    
    def _create_new_realm(self):
        """Create a new realm document."""
        config = get_config()
        now = datetime.now(timezone.utc).isoformat()
        
        world_seed = int(hashlib.sha256(
            f"{self.realm_id}:{now}".encode()
        ).hexdigest(), 16) % (2 ** 32)
        
        self.realm_doc = RealmDocument(
            realm_id=self.realm_id,
            realm_name=getattr(config, 'REALM_NAME', 'Aethermoor'),
            created_at=now,
            last_modified=now,
            world_seed=world_seed,
            version="1.0",
        )
        
        self._save_realm()
    
    def _save_realm(self):
        """Save realm document to disk."""
        if self.realm_doc:
            self.realm_doc.last_modified = datetime.now(timezone.utc).isoformat()
            
            with open(REALM_DOCUMENT_PATH, 'w') as f:
                json.dump(self.realm_doc.to_dict(), f, indent=2)
    
    def save(self):
        """Public method to save realm."""
        self._save_realm()
    
    def get_world_seed(self) -> int:
        """Get the world's master seed."""
        return self.realm_doc.world_seed if self.realm_doc else 0
    
    def get_zone_seed(self, zone_id: str) -> int:
        """Get deterministic seed for a zone."""
        if self.realm_doc and zone_id in self.realm_doc.zones:
            return self.realm_doc.zones[zone_id].seed
        
        base_seed = self.get_world_seed()
        zone_seed = int(hashlib.sha256(
            f"{base_seed}:{zone_id}".encode()
        ).hexdigest(), 16) % (2 ** 32)
        
        if self.realm_doc:
            if zone_id not in self.realm_doc.zones:
                self.realm_doc.zones[zone_id] = ZonePersistentState(
                    zone_id=zone_id,
                    seed=zone_seed,
                )
            self._save_realm()
        
        return zone_seed
    
    def register_zone_discovery(self, player_id: int, zone_id: str):
        """Register a player's zone discovery."""
        if not self.realm_doc:
            return
        
        if player_id not in self.realm_doc.player_discoveries:
            self.realm_doc.player_discoveries[player_id] = {}
        
        now = datetime.now(timezone.utc).isoformat()
        
        if zone_id not in self.realm_doc.player_discoveries[player_id]:
            self.realm_doc.player_discoveries[player_id][zone_id] = ZoneDiscovery(
                zone_id=zone_id,
                first_visited=now,
                visits=0,
            )
            
            if zone_id in self.realm_doc.zones:
                zone = self.realm_doc.zones[zone_id]
                if player_id not in zone.discovered_players:
                    zone.discovered_players.append(player_id)
        
        self.realm_doc.player_discoveries[player_id][zone_id].visits += 1
        self._save_realm()
    
    def get_player_discoveries(self, player_id: int) -> Dict[str, ZoneDiscovery]:
        """Get all zone discoveries for a player."""
        if not self.realm_doc:
            return {}
        return self.realm_doc.player_discoveries.get(player_id, {})
    
    def is_zone_discovered(self, player_id: int, zone_id: str) -> bool:
        """Check if a player has discovered a zone."""
        discoveries = self.get_player_discoveries(player_id)
        return zone_id in discoveries
    
    def unlock_waypoint(self, player_id: int, waypoint_id: str):
        """Unlock a waypoint for a player."""
        if not self.realm_doc:
            return
        
        if player_id not in self.realm_doc.player_waypoints:
            self.realm_doc.player_waypoints[player_id] = []
        
        waypoints = self.realm_doc.player_waypoints[player_id]
        existing = next((wp for wp in waypoints if wp.waypoint_id == waypoint_id), None)
        
        if existing:
            if not existing.unlocked:
                existing.unlocked = True
                existing.unlocked_at = datetime.now(timezone.utc).isoformat()
        else:
            waypoints.append(WaypointState(
                waypoint_id=waypoint_id,
                unlocked=True,
                unlocked_at=datetime.now(timezone.utc).isoformat(),
            ))
        
        for zone_id, zone in self.realm_doc.zones.items():
            if waypoint_id not in zone.unlocked_waypoints:
                zone.unlocked_waypoints.append(waypoint_id)
        
        self._save_realm()
    
    def get_player_waypoints(self, player_id: int) -> List[WaypointState]:
        """Get all waypoints for a player."""
        if not self.realm_doc:
            return []
        return self.realm_doc.player_waypoints.get(player_id, [])
    
    def is_waypoint_unlocked(self, player_id: int, waypoint_id: str) -> bool:
        """Check if a waypoint is unlocked for a player."""
        waypoints = self.get_player_waypoints(player_id)
        wp = next((w for w in waypoints if w.waypoint_id == waypoint_id), None)
        return wp.unlocked if wp else False
    
    def update_zone_state(self, zone_id: str, **kwargs):
        """Update persistent state for a zone."""
        if not self.realm_doc:
            return
        
        if zone_id not in self.realm_doc.zones:
            zone_seed = self.get_zone_seed(zone_id)
            self.realm_doc.zones[zone_id] = ZonePersistentState(
                zone_id=zone_id,
                seed=zone_seed,
            )
        
        zone = self.realm_doc.zones[zone_id]
        
        if "dynamic_pois" in kwargs:
            zone.dynamic_pois = kwargs["dynamic_pois"]
        if "modified_tiles" in kwargs:
            zone.modified_tiles.update(kwargs["modified_tiles"])
        if "spawns" in kwargs:
            zone.spawns = kwargs["spawns"]
        
        self._save_realm()
    
    def get_zone_state(self, zone_id: str) -> Optional[ZonePersistentState]:
        """Get persistent state for a zone."""
        if not self.realm_doc:
            return None
        return self.realm_doc.zones.get(zone_id)
    
    def add_global_event(self, event_id: str):
        """Add a global game event."""
        if not self.realm_doc:
            return
        
        if event_id not in self.realm_doc.active_events:
            self.realm_doc.active_events.append(event_id)
            self._save_realm()
    
    def remove_global_event(self, event_id: str):
        """Remove a global game event."""
        if not self.realm_doc:
            return
        
        if event_id in self.realm_doc.active_events:
            self.realm_doc.active_events.remove(event_id)
            self._save_realm()
    
    def get_active_events(self) -> List[str]:
        """Get list of active global events."""
        if not self.realm_doc:
            return []
        return self.realm_doc.active_events
    
    def add_global_modifier(self, modifier: Dict):
        """Add a global world modifier."""
        if not self.realm_doc:
            return
        
        self.realm_doc.global_modifiers.append(modifier)
        self._save_realm()
    
    def get_global_modifiers(self) -> List[Dict]:
        """Get global world modifiers."""
        if not self.realm_doc:
            return []
        return self.realm_doc.global_modifiers
    
    def update_statistics(self, stat_key: str, value: Any):
        """Update realm statistics."""
        if not self.realm_doc:
            return
        
        if "statistics" not in self.realm_doc.__dict__:
            self.realm_doc.statistics = {}
        
        self.realm_doc.statistics[stat_key] = value
        self._save_realm()
    
    def increment_statistic(self, stat_key: str, amount: int = 1):
        """Increment a numeric statistic."""
        if not self.realm_doc:
            return
        
        if "statistics" not in self.realm_doc.__dict__:
            self.realm_doc.statistics = {}
        
        current = self.realm_doc.statistics.get(stat_key, 0)
        self.realm_doc.statistics[stat_key] = current + amount
        self._save_realm()
    
    def get_statistic(self, stat_key: str) -> Any:
        """Get a realm statistic."""
        if not self.realm_doc:
            return None
        return self.realm_doc.statistics.get(stat_key)
    
    def get_realm_info(self) -> Dict:
        """Get basic realm information."""
        if not self.realm_doc:
            return {}
        
        return {
            "realm_id": self.realm_doc.realm_id,
            "realm_name": self.realm_doc.realm_name,
            "world_seed": self.realm_doc.world_seed,
            "created_at": self.realm_doc.created_at,
            "last_modified": self.realm_doc.last_modified,
            "version": self.realm_doc.version,
            "zone_count": len(self.realm_doc.zones),
            "active_player_count": len(self.realm_doc.player_discoveries),
            "active_events": self.realm_doc.active_events,
        }
    
    def regenerate_zone_layout(self, zone_id: str) -> Dict:
        """Regenerate zone layout from saved seed."""
        from .procedural import ProceduralGenerator
        
        zone_seed = self.get_zone_seed(zone_id)
        gen = ProceduralGenerator(zone_seed)
        
        zone_state = self.get_zone_state(zone_id)
        if zone_state:
            spawns = zone_state.spawns
        else:
            spawns = []
        
        layout = gen.generate_zone_layout()
        layout["zone_id"] = zone_id
        layout["zone_seed"] = zone_seed
        layout["spawns"] = spawns
        
        return layout
    
    def reset_zone_spawns(self, zone_id: str):
        """Reset spawns for a zone."""
        self.update_zone_state(zone_id, spawns=[])
    
    def reset_all_spawns(self):
        """Reset spawns for all zones."""
        if not self.realm_doc:
            return
        
        now = datetime.now(timezone.utc).isoformat()
        
        for zone_id, zone in self.realm_doc.zones.items():
            zone.spawns = []
            zone.last_spawn_reset = now
        
        self._save_realm()
    
    def export_realm_data(self) -> Dict:
        """Export all realm data for backup."""
        if self.realm_doc:
            return self.realm_doc.to_dict()
        return {}
    
    def import_realm_data(self, data: Dict):
        """Import realm data from backup."""
        try:
            self.realm_doc = RealmDocument.from_dict(data)
            self._save_realm()
            return True
        except Exception:
            return False


_realm_instance: Optional[RealmEngine] = None


def get_realm_engine(realm_id: str = "aethermoor") -> RealmEngine:
    """Get or create the singleton realm engine instance."""
    global _realm_instance
    if _realm_instance is None or _realm_instance.realm_id != realm_id:
        _realm_instance = RealmEngine(realm_id)
    return _realm_instance


def init_realm(realm_id: str = "aethermoor") -> RealmEngine:
    """Initialize a new realm engine instance."""
    global _realm_instance
    _realm_instance = RealmEngine(realm_id)
    return _realm_instance
