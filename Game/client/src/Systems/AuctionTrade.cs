using System;
using System.Collections.Generic;
using FallenEmpire.Client.World;

namespace FallenEmpire.Client.Systems
{
    public class AuctionHouse
    {
        private static AuctionHouse? _instance;
        public static AuctionHouse Instance => _instance ??= new AuctionHouse();

        private List<AuctionListing> _listings = new();
        private List<AuctionListing> _myListings = new();

        public IReadOnlyList<AuctionListing> Listings => _listings;
        public IReadOnlyList<AuctionListing> MyListings => _myListings;

        public void Initialize()
        {
            // Load sample listings
        }

        public void ListItem(string itemId, int price, int quantity = 1)
        {
            var listing = new AuctionListing
            {
                Id = Guid.NewGuid().ToString(),
                SellerName = "Player",
                ItemId = itemId,
                Price = price,
                Quantity = quantity,
                ListedAt = DateTime.Now,
                ExpiresAt = DateTime.Now.AddDays(7)
            };
            
            _listings.Add(listing);
            _myListings.Add(listing);
        }

        public bool BuyItem(string listingId)
        {
            var listing = _listings.Find(l => l.Id == listingId);
            if (listing == null) return false;

            // Check player gold, deduct, give item
            _listings.Remove(listing);
            _myListings.Remove(listing);
            return true;
        }

        public void RemoveListing(string listingId)
        {
            _listings.RemoveAll(l => l.Id == listingId);
            _myListings.RemoveAll(l => l.Id == listingId);
        }
    }

    public class AuctionListing
    {
        public string Id { get; set; } = "";
        public string SellerName { get; set; } = "";
        public string ItemId { get; set; } = "";
        public int Price { get; set; }
        public int Quantity { get; set; }
        public DateTime ListedAt { get; set; }
        public DateTime ExpiresAt { get; set; }
    }

    public class PartyManager
    {
        private static PartyManager? _instance;
        public static PartyManager Instance => _instance ??= new PartyManager();

        private Party? _currentParty;
        private string _partyId = "";

        public Party? CurrentParty => _currentParty;
        public bool IsInParty => _currentParty != null;

        public bool CreateParty()
        {
            if (IsInParty) return false;
            
            _currentParty = new Party
            {
                Id = Guid.NewGuid().ToString(),
                Leader = "Player",
                Members = new List<PartyMember>
                {
                    new PartyMember { Name = "Player", IsLeader = true, IsOnline = true, Level = 1 }
                },
                LootDistribution = LootDistribution.FreeForAll
            };
            
            _partyId = _currentParty.Id;
            return true;
        }

        public bool InvitePlayer(string playerName)
        {
            if (!IsInParty) return false;
            return true;
        }

        public void AcceptInvite(string partyId)
        {
            // Join party
        }

        public void LeaveParty()
        {
            _currentParty = null;
            _partyId = "";
        }

        public void SetLootDistribution(LootDistribution distribution)
        {
            if (_currentParty != null)
                _currentParty.LootDistribution = distribution;
        }

        public void DistributeLoot(Entities.Item item)
        {
            if (_currentParty == null) return;

            switch (_currentParty.LootDistribution)
            {
                case LootDistribution.FreeForAll:
                    // Any party member can pick up
                    break;
                case LootDistribution.RoundRobin:
                    // Rotate who gets loot
                    break;
                case LootDistribution.Master:
                    // Party leader distributes
                    break;
            }
        }
    }

    public class Party
    {
        public string Id { get; set; } = "";
        public string Leader { get; set; } = "";
        public List<PartyMember> Members { get; set; } = new();
        public LootDistribution LootDistribution { get; set; }
    }

    public class PartyMember
    {
        public string Name { get; set; } = "";
        public int Level { get; set; }
        public bool IsLeader { get; set; }
        public bool IsOnline { get; set; }
    }

    public enum LootDistribution
    {
        FreeForAll,
        RoundRobin,
        Master
    }

    public class TradeManager
    {
        private static TradeManager? _instance;
        public static TradeManager Instance => _instance ??= new TradeManager();

        private Trade? _activeTrade;

        public Trade? ActiveTrade => _activeTrade;
        public bool IsTrading => _activeTrade != null;

        public void RequestTrade(string playerName)
        {
            _activeTrade = new Trade
            {
                Id = Guid.NewGuid().ToString(),
                Requester = "Player",
                Recipient = playerName,
                Status = TradeStatus.Pending,
                RequesterItems = new List<Entities.Item>(),
                RecipientItems = new List<Entities.Item>()
            };
        }

        public void AcceptTrade()
        {
            if (_activeTrade != null)
                _activeTrade.Status = TradeStatus.Accepted;
        }

        public void AddItem(Entities.Item item, bool isRequester)
        {
            if (_activeTrade == null) return;
            
            if (isRequester)
                _activeTrade.RequesterItems.Add(item);
            else
                _activeTrade.RecipientItems.Add(item);
        }

        public void ConfirmTrade()
        {
            if (_activeTrade != null)
                _activeTrade.Status = TradeStatus.Confirmed;
        }

        public void CancelTrade()
        {
            _activeTrade = null;
        }
    }

    public class Trade
    {
        public string Id { get; set; } = "";
        public string Requester { get; set; } = "";
        public string Recipient { get; set; } = "";
        public TradeStatus Status { get; set; }
        public List<Entities.Item> RequesterItems { get; set; } = new();
        public List<Entities.Item> RecipientItems { get; set; } = new();
        public int RequesterGold { get; set; }
        public int RecipientGold { get; set; }
    }

    public enum TradeStatus
    {
        Pending,
        Accepted,
        Confirmed,
        Completed,
        Cancelled
    }

    public class WaypointManager
    {
        private static WaypointManager? _instance;
        public static WaypointManager Instance => _instance ??= new WaypointManager();

        private Dictionary<string, List<Waypoint>> _biomeWaypoints = new();
        private List<string> _unlockedWaypoints = new();

        public void Initialize()
        {
            // Tutorial waypoints always unlocked
            _unlockedWaypoints.Add("tutorial_town");
            
            LoadWaypoints();
        }

        private void LoadWaypoints()
        {
            _biomeWaypoints["verdant_glades"] = new List<Waypoint>
            {
                new Waypoint { Id = "verdant_town", Name = "Verdant Town", ZoneId = "verdant_town", Unlocked = true },
                new Waypoint { Id = "forest_entrance", Name = "Forest Entrance", ZoneId = "forest_1", Unlocked = false },
                new Waypoint { Id = "deep_forest", Name = "Deep Forest", ZoneId = "forest_deep", Unlocked = false }
            };
            
            _biomeWaypoints["crimson_wastes"] = new List<Waypoint>
            {
                new Waypoint { Id = "crimson_camp", Name = "Crimson Camp", ZoneId = "crimson_camp", Unlocked = false }
            };
        }

        public bool UnlockWaypoint(string waypointId)
        {
            if (_unlockedWaypoints.Contains(waypointId))
                return false;
            
            _unlockedWaypoints.Add(waypointId);
            return true;
        }

        public bool IsWaypointUnlocked(string waypointId)
        {
            return _unlockedWaypoints.Contains(waypointId);
        }

        public List<Waypoint> GetUnlockedWaypoints()
        {
            var unlocked = new List<Waypoint>();
            
            foreach (var waypoints in _biomeWaypoints.Values)
            {
                foreach (var wp in waypoints)
                {
                    if (IsWaypointUnlocked(wp.Id))
                    {
                        wp.Unlocked = true;
                        unlocked.Add(wp);
                    }
                }
            }
            
            return unlocked;
        }

        public void TeleportTo(string waypointId)
        {
            if (!IsWaypointUnlocked(waypointId)) return;
            
            foreach (var waypoints in _biomeWaypoints.Values)
            {
                foreach (var wp in waypoints)
                {
                    if (wp.Id == waypointId)
                    {
                        // Trigger teleport
                        WorldManager.Instance.CurrentZone = wp.ZoneId;
                        return;
                    }
                }
            }
        }
    }

    public class Waypoint
    {
        public string Id { get; set; } = "";
        public string Name { get; set; } = "";
        public string ZoneId { get; set; } = "";
        public bool Unlocked { get; set; }
    }
}
