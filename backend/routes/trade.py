"""
Aethermoor - Trade Routes

Exchange listings, buying, selling, and direct trades.
"""

from flask import Blueprint, request, jsonify, g
from utils.security import require_auth, rate_limit
from utils.error_handler import ValidationError, NotFoundError, GameError
from utils.helpers import paginate

trade_bp = Blueprint("trade", __name__)


@trade_bp.route("/api/exchange/list", methods=["GET"])
def list_exchange():
    """List exchange listings."""
    from database import db
    from models.exchange import ExchangeListing

    page = request.args.get("page", 1, type=int)
    per_page = request.args.get("per_page", 20, type=int)

    with db.session_context() as session:
        listings = session.query(ExchangeListing).filter_by(status="active").all()
        paginated = paginate(listings, page, per_page)

        return jsonify({
            "success": True,
            "listings": [l.to_dict() for l in paginated["items"]],
            "pagination": {k: v for k, v in paginated.items() if k != "items"},
        })


@trade_bp.route("/api/exchange/list", methods=["POST"])
@require_auth
@rate_limit(key="combat", limit=10, window=60)
def create_listing():
    """Create an exchange listing."""
    from database import db
    from models.exchange import ExchangeListing
    from models.user import User

    data = request.get_json()
    seller_id = data.get("seller_id")
    item_id = data.get("item_id")
    price = data.get("price")
    currency_type = data.get("currency_type", "gold")

    if not seller_id or not item_id or not price:
        raise ValidationError("seller_id, item_id, and price are required")

    with db.session_context() as session:
        # Check exchange slot limit
        user = session.query(User).join(
            "characters"
        ).filter_by(id=seller_id).first()

        active_listings = session.query(ExchangeListing).filter_by(
            seller_id=seller_id, status="active"
        ).count()

        max_slots = user.exchange_slots if user else 20
        if active_listings >= max_slots:
            raise GameError(f"Maximum {max_slots} exchange slots reached")

        listing = ExchangeListing(
            seller_id=seller_id,
            item_id=item_id,
            price=price,
            currency_type=currency_type,
        )
        session.add(listing)
        session.flush()

        return jsonify({
            "success": True,
            "message": "Item listed on exchange",
            "listing": listing.to_dict(),
        }), 201


@trade_bp.route("/api/exchange/buy", methods=["POST"])
@require_auth
def buy_listing():
    """Buy an item from the exchange."""
    from database import db
    from models.exchange import ExchangeListing

    data = request.get_json()
    listing_id = data.get("listing_id")
    buyer_id = data.get("buyer_id")

    if not listing_id or not buyer_id:
        raise ValidationError("listing_id and buyer_id are required")

    with db.session_context() as session:
        listing = session.query(ExchangeListing).get(listing_id)
        if not listing:
            raise NotFoundError("Listing not found")

        if listing.status != "active":
            raise GameError("Listing is no longer active")

        listing.status = "sold"
        listing.buyer_id = buyer_id
        session.flush()

        return jsonify({
            "success": True,
            "message": "Purchase successful",
            "listing": listing.to_dict(),
        })


@trade_bp.route("/api/exchange/cancel", methods=["POST"])
@require_auth
def cancel_listing():
    """Cancel an exchange listing."""
    from database import db
    from models.exchange import ExchangeListing

    data = request.get_json()
    listing_id = data.get("listing_id")
    seller_id = data.get("seller_id")

    if not listing_id:
        raise ValidationError("listing_id is required")

    with db.session_context() as session:
        listing = session.query(ExchangeListing).get(listing_id)
        if not listing:
            raise NotFoundError("Listing not found")

        if listing.seller_id != seller_id:
            raise ValidationError("Access denied")

        listing.status = "cancelled"
        session.flush()

        return jsonify({"success": True, "message": "Listing cancelled"})


@trade_bp.route("/api/exchange/search", methods=["GET"])
def search_exchange():
    """Search exchange listings."""
    from database import db
    from models.exchange import ExchangeListing

    query = request.args.get("q", "")
    min_price = request.args.get("min_price", type=int)
    max_price = request.args.get("max_price", type=int)

    with db.session_context() as session:
        listings = session.query(ExchangeListing).filter_by(status="active")

        if min_price is not None:
            listings = listings.filter(ExchangeListing.price >= min_price)
        if max_price is not None:
            listings = listings.filter(ExchangeListing.price <= max_price)

        listings = listings.all()

        return jsonify({
            "success": True,
            "listings": [l.to_dict() for l in listings],
            "count": len(listings),
        })


@trade_bp.route("/api/trade/request", methods=["POST"])
@require_auth
def request_trade():
    """Request a direct trade with another player."""
    from database import db
    from models.trades import Trade

    data = request.get_json()
    player_a_id = data.get("player_a_id")
    player_b_id = data.get("player_b_id")

    if not player_a_id or not player_b_id:
        raise ValidationError("Both player IDs are required")

    with db.session_context() as session:
        trade = Trade(
            player_a_id=player_a_id,
            player_b_id=player_b_id,
        )
        session.add(trade)
        session.flush()

        return jsonify({
            "success": True,
            "trade_id": trade.id,
            "message": "Trade requested",
        })


@trade_bp.route("/api/trade/accept", methods=["POST"])
@require_auth
def accept_trade():
    """Accept and complete a trade."""
    from database import db
    from models.trades import Trade
    from utils.helpers import now_utc

    data = request.get_json()
    trade_id = data.get("trade_id")
    player_a_items = data.get("player_a_items", [])
    player_b_items = data.get("player_b_items", [])
    player_a_gold = data.get("player_a_gold", 0)
    player_b_gold = data.get("player_b_gold", 0)

    if not trade_id:
        raise ValidationError("trade_id is required")

    with db.session_context() as session:
        trade = session.query(Trade).get(trade_id)
        if not trade:
            raise NotFoundError("Trade not found")

        trade.player_a_items = player_a_items
        trade.player_b_items = player_b_items
        trade.player_a_gold = player_a_gold
        trade.player_b_gold = player_b_gold
        trade.status = "completed"
        trade.completed_at = now_utc()
        session.flush()

        return jsonify({"success": True, "message": "Trade completed"})


@trade_bp.route("/api/trade/cancel", methods=["POST"])
@require_auth
def cancel_trade():
    """Cancel a pending trade."""
    from database import db
    from models.trades import Trade

    data = request.get_json()
    trade_id = data.get("trade_id")

    if not trade_id:
        raise ValidationError("trade_id is required")

    with db.session_context() as session:
        trade = session.query(Trade).get(trade_id)
        if not trade:
            raise NotFoundError("Trade not found")

        trade.status = "cancelled"
        session.flush()

        return jsonify({"success": True, "message": "Trade cancelled"})
