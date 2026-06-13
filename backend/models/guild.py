"""
Aethermoor - Guild Models

Guild: Guild definition with settings and perks
GuildMember: Membership records
"""

from datetime import datetime, timezone
from database import Base
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, Text, JSON, ForeignKey, Index
from sqlalchemy.orm import relationship
from config import get_config


class Guild(Base):
    """
    Guild (clan) definition.
    """
    __tablename__ = "guilds"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(64), unique=True, nullable=False, index=True)
    tag = Column(String(8), unique=True, nullable=False)
    leader_id = Column(Integer, ForeignKey("characters.id"), nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    level = Column(Integer, default=1)
    xp = Column(Integer, default=0)
    member_count = Column(Integer, default=1)
    max_members = Column(Integer, default=get_config().GUILD_MAX_MEMBERS)
    guild_hall_zone = Column(String(64), nullable=True)
    perks = Column(JSON, default=list)
    # Perks: stash_bonus, xp_bonus, loot_bonus, waypoint_access
    description = Column(Text, nullable=True)

    members = relationship("GuildMember", back_populates="guild", lazy="select")

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "tag": self.tag,
            "leader_id": self.leader_id,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "level": self.level,
            "xp": self.xp,
            "member_count": self.member_count,
            "max_members": self.max_members,
            "guild_hall_zone": self.guild_hall_zone,
            "perks": self.perks,
            "description": self.description,
        }

    def __repr__(self):
        return f"<Guild {self.name} [{self.tag}]>"


class GuildMember(Base):
    """
    Guild membership record.
    """
    __tablename__ = "guild_members"

    id = Column(Integer, primary_key=True, autoincrement=True)
    guild_id = Column(Integer, ForeignKey("guilds.id"), nullable=False, index=True)
    character_id = Column(Integer, ForeignKey("characters.id"), nullable=False, index=True)
    rank = Column(String(32), default="member", index=True)
    # Ranks: leader, officer, veteran, member, initiate
    joined_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    contribution_points = Column(Integer, default=0)

    guild = relationship("Guild", back_populates="members", lazy="select")

    __table_args__ = (
        Index("idx_guild_member_char", "guild_id", "character_id", unique=True),
    )

    def to_dict(self):
        return {
            "id": self.id,
            "guild_id": self.guild_id,
            "character_id": self.character_id,
            "rank": self.rank,
            "joined_at": self.joined_at.isoformat() if self.joined_at else None,
            "contribution_points": self.contribution_points,
        }

    def __repr__(self):
        return f"<GuildMember char={self.character_id} rank={self.rank}>"
