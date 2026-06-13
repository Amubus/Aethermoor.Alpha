"""
Aethermoor - Transaction Log Model

Tracks all game operations for crash recovery.
Each operation is logged before execution and marked committed/rolled_back
after completion. On server restart, pending operations are replayed.
"""

import json
from datetime import datetime, timezone
from database import Base
from sqlalchemy import Column, Integer, String, DateTime, JSON, Text, Index
from sqlalchemy.orm import relationship
import logging

logger = logging.getLogger("aethermoor.crash_recovery")


class TransactionLog(Base):
    """
    Transaction log entry for crash recovery.
    
    Every game operation that modifies state goes through this log:
    1. Create a pending entry BEFORE executing the operation
    2. Execute the operation
    3. Mark as committed on success, failed on error
    
    On server restart, all 'pending' entries are replayed.
    """
    __tablename__ = "transaction_logs"

    id = Column(Integer, primary_key=True, autoincrement=True)
    operation_type = Column(String(64), nullable=False, index=True)
    # Types: item_drop, trade, save, craft, minion_dismiss, minion_return,
    #        inventory_move, equipment_change, skill_learn, quest_complete,
    #        chat_message, mail_send, exchange_list, guild_action

    character_id = Column(Integer, nullable=True, index=True)
    data = Column(JSON, nullable=False)  # Operation-specific data
    status = Column(String(16), default="pending", index=True)
    # Statuses: pending, committed, rolled_back, failed

    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    completed_at = Column(DateTime, nullable=True)
    error_message = Column(Text, nullable=True)

    __table_args__ = (
        Index("idx_transaction_status_created", "status", "created_at"),
    )

    @classmethod
    def log_operation(cls, session, operation_type: str, character_id: int,
                      data: dict) -> "TransactionLog":
        """
        Create a new pending transaction log entry.
        Call this BEFORE executing the actual operation.
        """
        entry = cls(
            operation_type=operation_type,
            character_id=character_id,
            data=data,
            status="pending",
        )
        session.add(entry)
        session.flush()  # Get the ID without committing
        return entry

    @classmethod
    def find_pending_operations(cls, session, character_id: int = None,
                                 operation_type: str = None, limit: int = 1000):
        """
        Find all pending operations, optionally filtered.
        Used during crash recovery to replay incomplete operations.
        """
        query = session.query(cls).filter_by(status="pending")
        if character_id:
            query = query.filter_by(character_id=character_id)
        if operation_type:
            query = query.filter_by(operation_type=operation_type)
        return query.order_by(cls.created_at).limit(limit).all()

    def mark_committed(self, session):
        """Mark this operation as successfully completed."""
        self.status = "committed"
        self.completed_at = datetime.now(timezone.utc)
        session.flush()

    def mark_failed(self, session, error: str):
        """Mark this operation as failed with an error message."""
        self.status = "failed"
        self.error_message = error
        self.completed_at = datetime.now(timezone.utc)
        session.flush()

    def mark_rolled_back(self, session):
        """Mark this operation as rolled back (reversed)."""
        self.status = "rolled_back"
        self.completed_at = datetime.now(timezone.utc)
        session.flush()

    def to_dict(self):
        return {
            "id": self.id,
            "operation_type": self.operation_type,
            "character_id": self.character_id,
            "data": self.data,
            "status": self.status,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "completed_at": self.completed_at.isoformat() if self.completed_at else None,
            "error_message": self.error_message,
        }

    def __repr__(self):
        return f"<TransactionLog #{self.id} {self.operation_type} {self.status}>"
