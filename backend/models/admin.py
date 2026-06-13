"""
Aethermoor - Admin Models

AdminSettings: Server-wide configuration overrides
AdminAuditLog: Track all admin actions for accountability
BugReport: Player-submitted bug reports with admin workflow
"""

from datetime import datetime, timezone
from database import Base
from sqlalchemy import Column, Integer, String, Boolean, Text, DateTime, JSON, ForeignKey
from sqlalchemy.orm import relationship


class AdminSettings(Base):
    """
    Server-wide settings that can be modified by admins at runtime.
    These override the default config.py values.
    """
    __tablename__ = "admin_settings"

    id = Column(Integer, primary_key=True, autoincrement=True)
    setting_key = Column(String(64), unique=True, nullable=False, index=True)
    setting_value = Column(Text, nullable=False)
    setting_type = Column(String(32), default="string")  # string, int, float, bool, json
    description = Column(Text, nullable=True)
    last_modified_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    last_modified_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    def get_typed_value(self):
        """Return the setting value converted to its proper type."""
        if self.setting_type == "int":
            return int(self.setting_value)
        elif self.setting_type == "float":
            return float(self.setting_value)
        elif self.setting_type == "bool":
            return self.setting_value.lower() in ("true", "1", "yes")
        elif self.setting_type == "json":
            import json
            return json.loads(self.setting_value)
        return self.setting_value

    def __repr__(self):
        return f"<AdminSettings {self.setting_key}={self.setting_value}>"


class AdminAuditLog(Base):
    """
    Audit trail for all admin actions.
    Every admin action is logged here for accountability and debugging.
    """
    __tablename__ = "admin_audit_log"

    id = Column(Integer, primary_key=True, autoincrement=True)
    admin_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    action = Column(String(64), nullable=False, index=True)  # ban, unban, spawn, modify, etc.
    target_type = Column(String(32), nullable=True)  # user, character, item, setting
    target_id = Column(String(64), nullable=True)
    details = Column(JSON, nullable=True)
    ip_address = Column(String(45), nullable=True)
    timestamp = Column(DateTime, default=lambda: datetime.now(timezone.utc), index=True)

    def to_dict(self):
        return {
            "id": self.id,
            "admin_id": self.admin_id,
            "action": self.action,
            "target_type": self.target_type,
            "target_id": self.target_id,
            "details": self.details,
            "ip_address": self.ip_address,
            "timestamp": self.timestamp.isoformat() if self.timestamp else None,
        }

    def __repr__(self):
        return f"<AdminAuditLog {self.action} by {self.admin_id}>"


class BugReport(Base):
    """
    Player-submitted bug reports with full admin workflow.
    Tracks from submission through resolution.
    """
    __tablename__ = "bug_reports"

    id = Column(Integer, primary_key=True, autoincrement=True)
    reporter_id = Column(Integer, ForeignKey("users.id"), nullable=True, index=True)
    character_id = Column(Integer, ForeignKey("characters.id"), nullable=True)
    category = Column(String(32), nullable=False)  # combat, item, quest, world, ui, performance
    severity = Column(String(16), nullable=False)  # low, medium, high, critical
    title = Column(String(256), nullable=False)
    description = Column(Text, nullable=False)
    steps_to_reproduce = Column(Text, nullable=True)
    expected_behavior = Column(Text, nullable=True)
    actual_behavior = Column(Text, nullable=True)
    location_zone = Column(String(64), nullable=True)
    screenshot_data = Column(Text, nullable=True)  # Base64 encoded or URL
    client_logs = Column(Text, nullable=True)
    status = Column(String(16), default="open", index=True)  # open, investigating, fixed, wontfix, duplicate
    assigned_admin_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    admin_notes = Column(Text, nullable=True)
    resolution = Column(Text, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc),
                         onupdate=lambda: datetime.now(timezone.utc))
    closed_at = Column(DateTime, nullable=True)

    def to_dict(self):
        return {
            "id": self.id,
            "reporter_id": self.reporter_id,
            "character_id": self.character_id,
            "category": self.category,
            "severity": self.severity,
            "title": self.title,
            "description": self.description,
            "steps_to_reproduce": self.steps_to_reproduce,
            "expected_behavior": self.expected_behavior,
            "actual_behavior": self.actual_behavior,
            "location_zone": self.location_zone,
            "status": self.status,
            "assigned_admin_id": self.assigned_admin_id,
            "admin_notes": self.admin_notes,
            "resolution": self.resolution,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
            "closed_at": self.closed_at.isoformat() if self.closed_at else None,
        }

    def __repr__(self):
        return f"<BugReport #{self.id} {self.title}>"
