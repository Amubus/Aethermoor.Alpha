"""
Aethermoor - Respawn Tracker Model

Tracks entity respawn timers across all zones.
Used by the respawn engine to know when monsters, chests,
herbs, and minerals should reappear.
"""

from datetime import datetime, timezone
from database import Base
from sqlalchemy import Column, Integer, String, Float, DateTime, Index


class RespawnTracker(Base):
    """
    Tracks when entities should respawn in the world.
    
    Each entry represents a specific entity instance at a specific position.
    The respawn engine checks these entries periodically and respawns
    entities when their timer expires.
    """
    __tablename__ = "respawn_trackers"

    id = Column(Integer, primary_key=True, autoincrement=True)
    zone_instance_id = Column(String(64), nullable=False, index=True)
    entity_type = Column(String(32), nullable=False, index=True)
    # Types: monster, chest, herb, mineral, elite, boss, gathering_node
    entity_id = Column(String(64), nullable=False, index=True)
    position_x = Column(Float, default=0.0)
    position_y = Column(Float, default=0.0)
    respawn_at = Column(DateTime, nullable=False, index=True)
    status = Column(String(16), default="alive", index=True)
    # Statuses: alive, dead, respawning, hidden

    __table_args__ = (
        Index("idx_respawn_zone_status", "zone_instance_id", "status"),
        Index("idx_respawn_time", "respawn_at"),
    )

    @classmethod
    def schedule_respawn(cls, session, zone_instance_id: str, entity_type: str,
                         entity_id: str, position_x: float, position_y: float,
                         respawn_seconds: int) -> "RespawnTracker":
        """
        Schedule an entity to respawn after the given delay.
        """
        from utils.helpers import now_utc
        from datetime import timedelta
        
        entry = cls(
            zone_instance_id=zone_instance_id,
            entity_type=entity_type,
            entity_id=entity_id,
            position_x=position_x,
            position_y=position_y,
            respawn_at=now_utc() + timedelta(seconds=respawn_seconds),
            status="dead",
        )
        session.add(entry)
        session.flush()
        return entry

    @classmethod
    def get_due_respawns(cls, session, zone_instance_id: str = None):
        """
        Get all entities that are due to respawn now.
        """
        from utils.helpers import now_utc
        
        query = session.query(cls).filter(
            cls.status == "dead",
            cls.respawn_at <= now_utc(),
        )
        if zone_instance_id:
            query = query.filter_by(zone_instance_id=zone_instance_id)
        return query.all()

    def mark_respawned(self, session):
        """Mark this entity as having respawned."""
        self.status = "alive"
        session.flush()

    def to_dict(self):
        return {
            "id": self.id,
            "zone_instance_id": self.zone_instance_id,
            "entity_type": self.entity_type,
            "entity_id": self.entity_id,
            "position_x": self.position_x,
            "position_y": self.position_y,
            "respawn_at": self.respawn_at.isoformat() if self.respawn_at else None,
            "status": self.status,
        }

    def __repr__(self):
        return f"<RespawnTracker {self.entity_type}:{self.entity_id} {self.status}>"
