using System;
using System.Collections.Generic;
using System.Linq;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Item = FallenEmpire.Client.Entities.Item;
using Socket = FallenEmpire.Client.Entities.Socket;
using ItemPrefixEntity = FallenEmpire.Client.Entities.ItemPrefix;
using ItemSuffixEntity = FallenEmpire.Client.Entities.ItemSuffix;
using ItemQuality = FallenEmpire.Client.Entities.ItemQuality;
using ItemType = FallenEmpire.Client.Entities.ItemType;

namespace FallenEmpire.Client.GameData
{
    public class ItemManager
    {
        private static ItemManager? _instance;
        public static ItemManager Instance => _instance ??= new ItemManager();

        private ItemTemplateData? _weaponTemplates;
        private ItemTemplateData? _armorTemplates;
        private ItemTemplateData? _accessoryTemplates;
        private ItemModifierData? _modifierData;
        private Dictionary<string, ItemTemplate> _allTemplates = new();
        private Dictionary<string, ItemPrefixEntity> _prefixes = new();
        private Dictionary<string, ItemSuffixEntity> _suffixes = new();
        private Random _random = new();

        public void Initialize()
        {
            LoadTemplates();
            LoadModifiers();
            Console.WriteLine($"[ItemManager] Loaded {_allTemplates.Count} templates, {_prefixes.Count} prefixes, {_suffixes.Count} suffixes");
        }

        private void LoadTemplates()
        {
            _weaponTemplates = DataLoader.Instance.LoadData<ItemTemplateData>("Items/item_templates.json");
            _accessoryTemplates = DataLoader.Instance.LoadData<ItemTemplateData>("Items/faction_items.json");
            _armorTemplates = DataLoader.Instance.LoadData<ItemTemplateData>("Items/zone_items.json");

            if (_weaponTemplates?.WeaponItems != null)
                foreach (var t in _weaponTemplates.WeaponItems)
                    _allTemplates[t.Id] = t;

            if (_weaponTemplates?.ArmorItems != null)
                foreach (var t in _weaponTemplates.ArmorItems)
                    _allTemplates[t.Id] = t;

            if (_weaponTemplates?.AccessoryItems != null)
                foreach (var t in _weaponTemplates.AccessoryItems)
                    _allTemplates[t.Id] = t;
        }

        private void LoadModifiers()
        {
            _modifierData = DataLoader.Instance.LoadData<ItemModifierData>("Items/item_modifiers.json");

            if (_modifierData?.Prefixes != null)
                foreach (var p in _modifierData.Prefixes)
                {
                    var tierNum = GetTierNumber(p.Tier);
                    _prefixes[p.Id] = new ItemPrefixEntity { Id = p.Id, Name = p.Name, Tier = tierNum, Mods = p.Mods };
                }

            if (_modifierData?.Suffixes != null)
                foreach (var s in _modifierData.Suffixes)
                {
                    var tierNum = GetTierNumber(s.Tier);
                    _suffixes[s.Id] = new ItemSuffixEntity { Id = s.Id, Name = s.Name, Tier = tierNum, Mods = s.Mods };
                }
        }

        private int GetTierNumber(string? tier)
        {
            if (string.IsNullOrEmpty(tier)) return 1;
            return tier.ToUpper() switch
            {
                "T1" => 1, "TIER1" => 1, "1" => 1,
                "T2" => 2, "TIER2" => 2, "2" => 2,
                "T3" => 3, "TIER3" => 3, "3" => 3,
                "T4" => 4, "TIER4" => 4, "4" => 4,
                "T5" => 5, "TIER5" => 5, "5" => 5,
                _ => 1
            };
        }

        public Item? CreateItem(string templateId, int ilvl = 1)
        {
            if (!_allTemplates.TryGetValue(templateId, out var template))
            {
                Console.WriteLine($"[ItemManager] Template not found: {templateId}");
                return null;
            }

            var item = new Item
            {
                Id = Guid.NewGuid().ToString("N")[..8],
                Name = template.Name,
                Type = GetItemType(template.Type),
                Level = template.Level,
                ItemLevel = ilvl > 0 ? ilvl : template.Ilvl > 0 ? template.Ilvl : 1,
                RequiredLevel = template.RequiredLevel > 0 ? template.RequiredLevel : 1,
                Price = template.Cost,
                AttackSpeed = template.AttackSpeed,
                Range = template.Range,
                SpellDamage = template.SpellDamage,
                Description = template.Description,
                FactionInfluence = template.FactionOrigin
            };

            if (template.Damage != null)
            {
                item.Damage = new Entities.DamageData
                {
                    Min = template.Damage.Min,
                    Max = template.Damage.Max,
                    Type = template.Damage.Type
                };
            }

            if (template.Defense > 0) item.Defense = template.Defense;
            if (template.Block > 0) item.Block = template.Block;
            if (template.Sockets > 0) item.Sockets = Enumerable.Range(0, template.Sockets).Select(_ => new Socket()).ToList();

            if (template.Stats != null)
                foreach (var kvp in template.Stats)
                    item.Stats[kvp.Key] = Convert.ToSingle(kvp.Value);

            if (template.Implicit != null)
                item.ImplicitStat = template.Implicit.Value;

            return item;
        }

        public Item? CreateRandomItem(int ilvl, string? specificType = null)
        {
            var candidates = _allTemplates.Values.Where(t => t.Ilvl <= ilvl + 5 && t.Ilvl >= ilvl - 5).ToList();
            if (specificType != null) candidates = candidates.Where(t => t.Type.Equals(specificType, StringComparison.OrdinalIgnoreCase)).ToList();

            if (candidates.Count == 0) candidates = _allTemplates.Values.ToList();
            if (candidates.Count == 0) return null;

            var template = candidates[_random.Next(candidates.Count)];
            var item = CreateItem(template.Id, ilvl);
            if (item == null) return null;

            item.Quality = DetermineQuality(ilvl);
            ApplyRandomModifiers(item, ilvl);

            return item;
        }

        private ItemQuality DetermineQuality(int ilvl)
        {
            var roll = _random.Next(100);
            if (ilvl >= 60 && roll < 2) return ItemQuality.Legendary;
            if (ilvl >= 40 && roll < 8) return ItemQuality.Epic;
            if (ilvl >= 20 && roll < 20) return ItemQuality.Rare;
            if (ilvl >= 10 && roll < 40) return ItemQuality.Uncommon;
            return ItemQuality.Common;
        }

        private void ApplyRandomModifiers(Item item, int ilvl)
        {
            var roll = _random.Next(100);
            bool hasPrefix = roll < 35;
            bool hasSuffix = _random.Next(100) < 35;

            var validPrefixes = _prefixes.Values.Where(p => p.Tier <= (ilvl / 20) + 1).ToList();
            var validSuffixes = _suffixes.Values.Where(s => s.Tier <= (ilvl / 20) + 1).ToList();

            if (hasPrefix && validPrefixes.Count > 0)
            {
                item.Prefix = validPrefixes[_random.Next(validPrefixes.Count)];
            }

            if (hasSuffix && validSuffixes.Count > 0)
            {
                item.Suffix = validSuffixes[_random.Next(validSuffixes.Count)];
            }

            if (item.Quality >= ItemQuality.Rare)
            {
                item.FactionInfluence = GetRandomFaction();
            }
        }

        private string GetRandomFaction() => new[] { "Solari", "Velthar", "Mythari", "Zenthis", "Dravon", "Aetheris", "Umbran" }[_random.Next(7)];

        public bool AddPrefix(Item item, string prefixId)
        {
            if (!_prefixes.TryGetValue(prefixId, out var prefix)) return false;
            if (item.Prefix != null && item.AdditionalPrefixes.Count >= 2) return false;
            if (item.Prefix == null) item.Prefix = prefix;
            else item.AdditionalPrefixes.Add(prefix);
            return true;
        }

        public bool AddSuffix(Item item, string suffixId)
        {
            if (!_suffixes.TryGetValue(suffixId, out var suffix)) return false;
            if (item.Suffix != null && item.AdditionalSuffixes.Count >= 2) return false;
            if (item.Suffix == null) item.Suffix = suffix;
            else item.AdditionalSuffixes.Add(suffix);
            return true;
        }

        public List<ItemPrefixEntity> GetAvailablePrefixes(Item item)
        {
            return _prefixes.Values.Where(p => p.Tier <= (item.ItemLevel / 20) + 1).ToList();
        }

        public List<ItemSuffixEntity> GetAvailableSuffixes(Item item)
        {
            return _suffixes.Values.Where(s => s.Tier <= (item.ItemLevel / 20) + 1).ToList();
        }

        public void RemovePrefix(Item item)
        {
            item.Prefix = null;
            if (item.AdditionalPrefixes.Count > 0)
            {
                item.Prefix = item.AdditionalPrefixes[0];
                item.AdditionalPrefixes.RemoveAt(0);
            }
        }

        public void RemoveSuffix(Item item)
        {
            item.Suffix = null;
            if (item.AdditionalSuffixes.Count > 0)
            {
                item.Suffix = item.AdditionalSuffixes[0];
                item.AdditionalSuffixes.RemoveAt(0);
            }
        }

        public void CorruptItem(Item item)
        {
            item.IsCorrupted = true;
            if (_random.Next(100) < 10)
            {
                ApplyRandomModifiers(item, item.ItemLevel + 10);
            }
        }

        public List<Item> GenerateLootDrop(Vector2 position, int playerLevel, float zoneMultiplier = 1f)
        {
            var drops = new List<Item>();
            var baseIlvl = (int)(playerLevel * zoneMultiplier);

            if (_random.Next(100) < 30)
            {
                var currency = CreateRandomCurrency();
                if (currency != null) drops.Add(currency);
            }

            if (_random.Next(100) < 15 + (playerLevel / 5))
            {
                var item = CreateRandomItem(baseIlvl);
                if (item != null) drops.Add(item);
            }

            if (_random.Next(100) < 5)
            {
                var gem = CreateRandomGem(baseIlvl);
                if (gem != null) drops.Add(gem);
            }

            return drops;
        }

        private Item? CreateRandomCurrency()
        {
            var currencies = new[] { "aether_orb", "soul_orb", "chaos_orb", "exalted_orb", "divine_orb" };
            var id = currencies[_random.Next(currencies.Length)];
            var item = CreateItem(id);
            if (item != null)
            {
                item.Quantity = _random.Next(1, 10);
                item.MaxStack = 100;
            }
            return item;
        }

        private Item? CreateRandomGem(int ilvl)
        {
            var gems = new[] { "fireball_gem", "ice_bolt_gem", "lightning_strike_gem" };
            var id = gems[_random.Next(gems.Length)];
            var item = CreateItem(id);
            if (item != null)
            {
                item.Type = ItemType.Gem;
                item.RequiredLevel = Math.Max(1, ilvl / 3);
            }
            return item;
        }

        private ItemType GetItemType(string type) => type.ToLower() switch
        {
            "weapon" => ItemType.Weapon,
            "armor" => ItemType.Armor,
            "helmet" => ItemType.Helmet,
            "boots" => ItemType.Boots,
            "gloves" => ItemType.Gloves,
            "shield" => ItemType.Shield,
            "ring" => ItemType.Ring,
            "amulet" => ItemType.Amulet,
            "belt" => ItemType.Belt,
            "onehandsword" => ItemType.OneHandSword,
            "twohandsword" => ItemType.TwoHandSword,
            "onehandaxe" => ItemType.OneHandAxe,
            "twohandaxe" => ItemType.TwoHandAxe,
            "dagger" => ItemType.Dagger,
            "staff" => ItemType.Staff,
            "bow" => ItemType.Shortbow,
            "potion" => ItemType.Potion,
            "scroll" => ItemType.Scroll,
            "gem" => ItemType.Gem,
            "craftingmaterial" => ItemType.CraftingMaterial,
            "currency" => ItemType.Potion,
            _ => ItemType.Weapon
        };

        public Dictionary<string, ItemTemplate> GetAllTemplates() => _allTemplates;
        public Dictionary<string, ItemPrefixEntity> GetAllPrefixes() => _prefixes;
        public Dictionary<string, ItemSuffixEntity> GetAllSuffixes() => _suffixes;
    }
}