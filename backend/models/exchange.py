"""
Aethermoor - Exchange Listing Model

Player-to-player item listings on the exchange.
"""

from datetime import datetime, timezone
from database import Base
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, Text, ForeignKey, Index


class ExchangeListing(Base):
    """
    An item listed on the player exchange.
    """
    __tablename__ = "exchange_listings"

    id = Column(Integer, primary_key=True, autoincrement=True)
    seller_id = Column(Integer, ForeignKey("characters.id"), nullable=False, index=True)
    item_id = Column(Integer, ForeignKey("items.id"), nullable=False, index=True)
    price = Column(Integer, nullable=False)
    currency_type = Column(String(32), default="gold")
    status = Column(String(16), default="active", index=True)
    # Status: active, sold, cancelled, expired
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    expires_at = Column(DateTime, nullable=True)
    sold_at = Column(DateTime, nullable=True)
    buyer_id = Column(Integer, ForeignKey("characters.id"), nullable=True)

    __table_args__ = (
        Index("idx_exchange_status_price", "status", "price"),
        Index("idx_exchange_seller", "seller_id", "status"),
    )

    def to_dict(self):
        return {
            "id": self.id,
            "seller_id": self.seller_id,
            "item_id": self.item_id,
            "price": self.price,
            "currency_type": self.currency_type,
            "status": self.status,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "expires_at": self.expires_at.isoformat() if self.expires_at else None,
            "sold_at": self.sold_at.isoformat() if self.sold_at else None,
            "buyer_id": self.buyer_id,
        }

    def __repr__(self):
        return f"<ExchangeListing #{self.id} {self.price} {self.currency_type}>"
