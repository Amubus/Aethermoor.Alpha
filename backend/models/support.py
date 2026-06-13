"""
Aethermoor - Support Models

SupportTicket: Player-submitted support tickets
SupportTicketReply: Replies to support tickets
"""

from datetime import datetime, timezone
from database import Base
from sqlalchemy import Column, Integer, String, Boolean, Text, DateTime, ForeignKey


class SupportTicket(Base):
    """
    Support ticket for player inquiries.
    Can be submitted by authenticated users or guests (via email).
    """
    __tablename__ = "support_tickets"

    id = Column(Integer, primary_key=True, autoincrement=True)
    ticket_number = Column(String(16), unique=True, nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    email = Column(String(255), nullable=False)
    subject = Column(String(255), nullable=False)
    category = Column(String(32), default="general")
    priority = Column(String(16), default="normal")
    description = Column(Text, nullable=False)
    status = Column(String(32), default="open")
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
            "ticket_number": self.ticket_number,
            "user_id": self.user_id,
            "email": self.email,
            "subject": self.subject,
            "category": self.category,
            "priority": self.priority,
            "description": self.description,
            "status": self.status,
            "assigned_admin_id": self.assigned_admin_id,
            "admin_notes": self.admin_notes,
            "resolution": self.resolution,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
            "closed_at": self.closed_at.isoformat() if self.closed_at else None,
        }

    def __repr__(self):
        return f"<SupportTicket {self.ticket_number}: {self.subject}>"


class SupportTicketReply(Base):
    """
    Replies to support tickets.
    Can be from the ticket creator or from staff.
    """
    __tablename__ = "support_ticket_replies"

    id = Column(Integer, primary_key=True, autoincrement=True)
    ticket_id = Column(Integer, ForeignKey("support_tickets.id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    message = Column(Text, nullable=False)
    is_staff_reply = Column(Boolean, default=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    def to_dict(self):
        return {
            "id": self.id,
            "ticket_id": self.ticket_id,
            "user_id": self.user_id,
            "message": self.message,
            "is_staff_reply": self.is_staff_reply,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }

    def __repr__(self):
        return f"<SupportTicketReply {self.id}>"
