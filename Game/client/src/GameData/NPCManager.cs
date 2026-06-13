using System;
using System.Collections.Generic;
using System.Linq;
using Microsoft.Xna.Framework;
using FallenEmpire.Client.Entities;

namespace FallenEmpire.Client.GameData
{
    public class NPCTypes
    {
        public const string Vendor = "vendor";
        public const string QuestGiver = "quest_giver";
        public const string Smith = "smith";
        public const string Enchanter = "enchanter";
        public const string Banker = "banker";
        public const string Trainer = "trainer";
    }

    public class NPCManager
    {
        private static NPCManager? _instance;
        public static NPCManager Instance => _instance ??= new NPCManager();

        private Dictionary<string, NPCData> _npcs = new();

        private NPCManager() { }

        public void Initialize()
        {
            LoadNPCs();
            Console.WriteLine($"[NPCManager] Loaded {_npcs.Count} NPCs");
        }

        private void LoadNPCs()
        {
            _npcs["mythara_vendor"] = new NPCData
            {
                Id = "mythara_vendor",
                Name = "Mythara's Blessing",
                Type = NPCTypes.Vendor,
                ZoneId = "verdant_grove",
                Position = new Vector2(150, 150),
                Dialog = "Welcome, traveler. May Mythara guide your path.",
                ShopItems = GenerateVendorStock(1)
            };

            _npcs["solari_vendor"] = new NPCData
            {
                Id = "solari_vendor",
                Name = "Solari Merchant",
                Type = NPCTypes.Vendor,
                ZoneId = "sunlit_plains",
                Position = new Vector2(200, 180),
                Dialog = "The sun provides for all who seek its warmth.",
                ShopItems = GenerateVendorStock(3)
            };

            _npcs["quests_mythara"] = new NPCData
            {
                Id = "quests_mythara",
                Name = "Elder Thornveil",
                Type = NPCTypes.QuestGiver,
                ZoneId = "verdant_grove",
                Position = new Vector2(180, 120),
                Dialog = "The grove whispers of danger nearby. Will you help us?",
                AvailableQuests = new List<string> { "killing_blow", "gather_essence", "zone_explorer" }
            };

            _npcs["smith_thorn"] = new NPCData
            {
                Id = "smith_thorn",
                Name = "Thorn the Smith",
                Type = NPCTypes.Smith,
                ZoneId = "verdant_grove",
                Position = new Vector2(120, 200),
                Dialog = "Fine weapons and armor, crafted with care.",
                Services = new List<string> { "repair", "upgrade_weapons", "upgrade_armor" }
            };

            _npcs["enchanter_myst"] = new NPCData
            {
                Id = "enchanter_myst",
                Name = "Mystara",
                Type = NPCTypes.Enchanter,
                ZoneId = "verdant_grove",
                Position = new Vector2(200, 220),
                Dialog = "I can imbue your items with mystical properties...",
                Services = new List<string> { "enchant_weapon", "enchant_armor", "socket_gems" }
            };

            _npcs["trainer_veldris"] = new NPCData
            {
                Id = "trainer_veldris",
                Name = "Veldris the Trainer",
                Type = NPCTypes.Trainer,
                ZoneId = "verdant_grove",
                Position = new Vector2(250, 150),
                Dialog = "Your potential is vast. Let me help you grow stronger.",
                CanTrainSkills = true,
                CanTrainAttributes = true
            };
        }

        private List<ShopItem> GenerateVendorStock(int zoneLevel)
        {
            var stock = new List<ShopItem>();
            var random = new Random();

            stock.Add(new ShopItem { ItemId = "health_potion", Price = 50, Quantity = 10 });
            stock.Add(new ShopItem { ItemId = "mana_potion", Price = 75, Quantity = 10 });

            if (zoneLevel >= 3)
            {
                stock.Add(new ShopItem { ItemId = "greater_health_potion", Price = 150, Quantity = 5 });
            }

            if (zoneLevel >= 5)
            {
                stock.Add(new ShopItem { ItemId = "antidote", Price = 100, Quantity = 5 });
            }

            var weapons = new[] { "iron_sword", "steel_sword", "broad_sword" };
            var armors = new[] { "leather_armor", "chainmail", "plate_armor" };

            if (zoneLevel >= 2)
            {
                stock.Add(new ShopItem { ItemId = weapons[random.Next(zoneLevel)], Price = 500 + zoneLevel * 100, Quantity = 1 });
            }

            if (zoneLevel >= 4)
            {
                stock.Add(new ShopItem { ItemId = armors[random.Next(Math.Min(zoneLevel, 3))], Price = 400 + zoneLevel * 80, Quantity = 1 });
            }

            return stock;
        }

        public NPCData? GetNPC(string npcId) => _npcs.TryGetValue(npcId, out var npc) ? npc : null;

        public List<NPCData> GetNPCsInZone(string zoneId) => _npcs.Values.Where(n => n.ZoneId == zoneId).ToList();

        public bool InteractWithNPC(string npcId, PlayerData player, out string response)
        {
            var npc = GetNPC(npcId);
            if (npc == null)
            {
                response = "NPC not found.";
                return false;
            }

            switch (npc.Type)
            {
                case NPCTypes.Vendor:
                    response = npc.Dialog;
                    return true;

                case NPCTypes.QuestGiver:
                    response = npc.Dialog;
                    foreach (var questId in npc.AvailableQuests ?? new List<string>())
                    {
                        QuestManager.Instance.AcceptQuest(questId);
                    }
                    return true;

                case NPCTypes.Smith:
                    response = npc.Dialog;
                    return true;

                case NPCTypes.Enchanter:
                    response = npc.Dialog;
                    return true;

                case NPCTypes.Trainer:
                    response = npc.Dialog;
                    return true;

                default:
                    response = npc.Dialog;
                    return true;
            }
        }

        public bool BuyItem(NPCData npc, string itemId, int quantity, PlayerData player)
        {
            var shopItem = npc.ShopItems?.FirstOrDefault(s => s.ItemId == itemId);
            if (shopItem == null) return false;

            var totalCost = shopItem.Price * quantity;
            if (player.Inventory.Gold < totalCost) return false;
            if (shopItem.Quantity < quantity) return false;

            var template = ItemManager.Instance.GetAllTemplates().TryGetValue(itemId, out var t) ? t : null;
            if (template == null) return false;

            player.Inventory.Gold -= totalCost;
            shopItem.Quantity -= quantity;

            var item = ItemManager.Instance.CreateItem(itemId);
            if (item != null)
            {
                item.Quantity = quantity;
                player.Inventory.AddItem(item);
            }

            Console.WriteLine($"[Shop] Bought {quantity}x {itemId} for {totalCost} gold");
            return true;
        }

        public bool SellItem(NPCData npc, Item item, PlayerData player)
        {
            if (item.Price <= 0) return false;

            var sellPrice = item.Price / 2;
            player.Inventory.Gold += sellPrice;
            player.Inventory.RemoveItem(item.Id);

            Console.WriteLine($"[Shop] Sold {item.Name} for {sellPrice} gold");
            return true;
        }
    }

    public class NPCData
    {
        public string Id { get; set; } = "";
        public string Name { get; set; } = "";
        public string Type { get; set; } = "";
        public string ZoneId { get; set; } = "";
        public Vector2 Position { get; set; }
        public string Dialog { get; set; } = "";
        public List<ShopItem>? ShopItems { get; set; }
        public List<string>? AvailableQuests { get; set; }
        public List<string>? Services { get; set; }
        public bool CanTrainSkills { get; set; }
        public bool CanTrainAttributes { get; set; }
    }

    public class ShopItem
    {
        public string ItemId { get; set; } = "";
        public int Price { get; set; }
        public int Quantity { get; set; }
    }
}