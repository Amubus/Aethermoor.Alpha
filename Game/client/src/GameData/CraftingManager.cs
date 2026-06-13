using System;
using System.Collections.Generic;
using System.Linq;
using FallenEmpire.Client.Entities;

namespace FallenEmpire.Client.GameData
{
    public class CraftingManager
    {
        private static CraftingManager? _instance;
        public static CraftingManager Instance => _instance ??= new CraftingManager();

        private CraftingData? _craftingData;
        private ItemModifierData? _modifierData;
        private Random _random = new();

        public void Initialize(CraftingData craftingData, ItemModifierData modifierData)
        {
            _craftingData = craftingData;
            _modifierData = modifierData;
        }

        public CraftingResult TryCraft(string recipeId, List<Item> inputItems, int playerSkillLevel)
        {
            if (_craftingData == null || _modifierData == null)
                return new CraftingResult { Success = false, Message = "Crafting system not initialized" };

            var recipe = _craftingData.Recipes?.FirstOrDefault(r => r.Id == recipeId);
            if (recipe == null)
                return new CraftingResult { Success = false, Message = "Unknown recipe" };

            if (!ValidateInputs(inputItems, recipe.InputItems))
                return new CraftingResult { Success = false, Message = "Invalid input items" };

            if (playerSkillLevel < recipe.LevelRequirement)
                return new CraftingResult { Success = false, Message = "Insufficient skill level" };

            int adjustedSuccessRate = CalculateSuccessRate(recipe.SuccessRate, playerSkillLevel);
            bool success = _random.Next(100) < adjustedSuccessRate;

            if (!success)
                return new CraftingResult { Success = false, Message = "Crafting failed", InputItemsConsumed = true };

            Item outputItem = CreateOutputItem(recipe);
            return new CraftingResult { Success = true, OutputItem = outputItem, Message = "Crafting successful!" };
        }

        public CurrencyResult ApplyCurrency(Item item, string currencyId)
        {
            if (_craftingData?.CurrencyItems == null)
                return new CurrencyResult { Success = false, Message = "Currency system not initialized" };

            var currency = _craftingData.CurrencyItems.FirstOrDefault(c => c.Id == currencyId);
            if (currency == null)
                return new CurrencyResult { Success = false, Message = "Unknown currency" };

            return currency.Function switch
            {
                "remove_all_mods" => ScourItem(item),
                "upgrade_to_magic" => TransmuteItem(item),
                "add_mod_magic" => AugmentItem(item),
                "add_random_mod" => EnchantItem(item),
                "upgrade_to_rare" => RegalItem(item),
                "reroll_rare" => ChaosReroll(item),
                "add_mod_rare" => ExaltedAddMod(item),
                "remove_random_mod" => AnnulItem(item),
                "link_sockets" => FuseSockets(item),
                "add_socket" => AddSocket(item),
                "reroll_sockets" => RerollSockets(item),
                "upgrade_gem_quality" => UpgradeGem(item),
                "corrupt" => CorruptItem(item),
                "reroll_implicit" => RerollImplicit(item),
                "improve_quality" => ImproveQuality(item),
                "create_elder_item" => CreateElderItem(item),
                "create_shaper_item" => CreateShaperItem(item),
                _ => new CurrencyResult { Success = false, Message = "Unknown currency function" }
            };
        }

        private bool ValidateInputs(List<Item> inputItems, List<RecipeInput>? required)
        {
            if (required == null || required.Count == 0) return true;

            foreach (var req in required)
            {
                var found = inputItems.FirstOrDefault(i => i.Id == req.ItemId && i.Quantity >= req.Quantity);
                if (found == null) return false;
            }
            return true;
        }

        private int CalculateSuccessRate(int baseRate, int skillLevel)
        {
            float bonus = Math.Min(skillLevel * 0.5f, 25f);
            return Math.Min((int)(baseRate + bonus), 100);
        }

        private Item CreateOutputItem(CraftingRecipe recipe)
        {
            Item item = new Item
            {
                Id = recipe.Output?.ItemId ?? "unknown",
                Name = $"Crafted {recipe.Name}",
                Level = recipe.LevelRequirement
            };

            if (recipe.Output?.Quality == "normal")
                item.Quality = ItemQuality.Common;
            else if (recipe.Output?.Quality == "magic")
                item.Quality = ItemQuality.Uncommon;
            else if (recipe.Output?.Quality == "rare")
                item.Quality = ItemQuality.Rare;
            else if (recipe.Output?.Quality == "unique")
                item.Quality = ItemQuality.Epic;

            if (recipe.Output?.AddSocket == true)
                item.Sockets.Add(new Socket { Type = SocketType.Red });

            return item;
        }

        private CurrencyResult ScourItem(Item item)
        {
            item.Stats.Clear();
            item.Quality = ItemQuality.Common;
            return new CurrencyResult { Success = true, Message = "All modifiers removed", ModifiedItem = item };
        }

        private CurrencyResult TransmuteItem(Item item)
        {
            if (item.Quality != ItemQuality.Common)
                return new CurrencyResult { Success = false, Message = "Can only upgrade normal items" };

            item.Quality = ItemQuality.Uncommon;
            AddRandomAffix(item, 1);
            return new CurrencyResult { Success = true, Message = "Upgraded to magic", ModifiedItem = item };
        }

        private CurrencyResult AugmentItem(Item item)
        {
            if (item.Quality != ItemQuality.Uncommon)
                return new CurrencyResult { Success = false, Message = "Can only augment magic items" };

            AddRandomAffix(item, 1);
            return new CurrencyResult { Success = true, Message = "Modifier added", ModifiedItem = item };
        }

        private CurrencyResult EnchantItem(Item item)
        {
            AddRandomAffix(item, _random.Next(1, 3));
            return new CurrencyResult { Success = true, Message = "Random modifiers added", ModifiedItem = item };
        }

        private CurrencyResult RegalItem(Item item)
        {
            if (item.Quality != ItemQuality.Uncommon)
                return new CurrencyResult { Success = false, Message = "Can only upgrade magic items to rare" };

            item.Quality = ItemQuality.Rare;
            item.Stats.Clear();
            AddRandomAffix(item, _random.Next(3, 6));
            return new CurrencyResult { Success = true, Message = "Upgraded to rare", ModifiedItem = item };
        }

        private CurrencyResult ChaosReroll(Item item)
        {
            if (item.Quality != ItemQuality.Rare)
                return new CurrencyResult { Success = false, Message = "Can only reroll rare items" };

            item.Stats.Clear();
            AddRandomAffix(item, _random.Next(4, 7));
            return new CurrencyResult { Success = true, Message = "Rerolled all modifiers", ModifiedItem = item };
        }

        private CurrencyResult ExaltedAddMod(Item item)
        {
            if (item.Quality != ItemQuality.Rare)
                return new CurrencyResult { Success = false, Message = "Can only add mods to rare items" };

            AddRandomAffix(item, 1);
            return new CurrencyResult { Success = true, Message = "New modifier added", ModifiedItem = item };
        }

        private CurrencyResult AnnulItem(Item item)
        {
            if (item.Stats.Count == 0)
                return new CurrencyResult { Success = false, Message = "No modifiers to remove" };

            var keys = item.Stats.Keys.ToList();
            item.Stats.Remove(keys[_random.Next(keys.Count)]);
            return new CurrencyResult { Success = true, Message = "Random modifier removed", ModifiedItem = item };
        }

        private CurrencyResult FuseSockets(Item item)
        {
            if (item.Sockets.Count < 2)
                return new CurrencyResult { Success = false, Message = "Need at least 2 sockets" };

            int linkCount = _random.Next(1, item.Sockets.Count);
            for (int i = 0; i < linkCount && i < item.Sockets.Count - 1; i++)
                item.Sockets[i].Linked = true;

            return new CurrencyResult { Success = true, Message = "Sockets linked", ModifiedItem = item };
        }

        private CurrencyResult AddSocket(Item item)
        {
            if (item.Sockets.Count >= 6)
                return new CurrencyResult { Success = false, Message = "Maximum sockets reached" };

            item.Sockets.Add(new Socket { Type = SocketType.Red });
            return new CurrencyResult { Success = true, Message = "Socket added", ModifiedItem = item };
        }

        private CurrencyResult RerollSockets(Item item)
        {
            int socketCount = _random.Next(1, Math.Min(4, item.Level / 10 + 1));
            item.Sockets.Clear();
            for (int i = 0; i < socketCount; i++)
                item.Sockets.Add(new Socket { Type = (SocketType)_random.Next(0, 4) });

            return new CurrencyResult { Success = true, Message = "Sockets rerolled", ModifiedItem = item };
        }

        private CurrencyResult UpgradeGem(Item item)
        {
            if (item.Type != ItemType.Gem)
                return new CurrencyResult { Success = false, Message = "Can only upgrade gems" };

            item.Stats["quality"] = item.GetStat("quality") + 10;
            return new CurrencyResult { Success = true, Message = "Gem quality improved", ModifiedItem = item };
        }

        private CurrencyResult CorruptItem(Item item)
        {
            int roll = _random.Next(100);
            if (roll < 10)
            {
                item.Stats["corrupted_power"] = _random.Next(10, 30);
                return new CurrencyResult { Success = true, Message = "Item corrupted with power!", ModifiedItem = item };
            }
            else if (roll < 40)
            {
                item.IsCorrupted = true;
                return new CurrencyResult { Success = true, Message = "Item corrupted", ModifiedItem = item };
            }
            else
            {
                return new CurrencyResult { Success = false, Message = "Item destroyed!", ItemDestroyed = true };
            }
        }

        private CurrencyResult RerollImplicit(Item item)
        {
            item.Stats["implicit_" + _random.Next(100)] = _random.Next(1, 20);
            return new CurrencyResult { Success = true, Message = "Implicit rerolled", ModifiedItem = item };
        }

        private CurrencyResult ImproveQuality(Item item)
        {
            item.Stats["quality"] = Math.Min(item.GetStat("quality") + 10, 40);
            return new CurrencyResult { Success = true, Message = "Quality improved", ModifiedItem = item };
        }

        private CurrencyResult CreateElderItem(Item item)
        {
            item.Quality = ItemQuality.Legendary;
            item.Stats["elder_bonus"] = 25;
            item.Name = "Elder " + item.Name;
            return new CurrencyResult { Success = true, Message = "Created Elder item!", ModifiedItem = item };
        }

        private CurrencyResult CreateShaperItem(Item item)
        {
            item.Quality = ItemQuality.Legendary;
            item.Stats["shaper_bonus"] = 25;
            item.Name = "Shaper " + item.Name;
            return new CurrencyResult { Success = true, Message = "Created Shaper item!", ModifiedItem = item };
        }

        private void AddRandomAffix(Item item, int count)
        {
            if (_modifierData?.Prefixes == null || _modifierData?.Suffixes == null) return;

            var validPrefixes = _modifierData.Prefixes.Where(p =>
                p.IlvlRequired <= item.Level &&
                (p.ItemTypes?.Any(t => t == item.Type.ToString().ToLower()) ?? true)).ToList();

            var validSuffixes = _modifierData.Suffixes.Where(s =>
                s.IlvlRequired <= item.Level &&
                (s.ItemTypes?.Any(t => t == item.Type.ToString().ToLower()) ?? true)).ToList();

            for (int i = 0; i < count; i++)
            {
                if (validPrefixes.Count > 0 && _random.Next(100) < 50)
                {
                    var prefix = validPrefixes[_random.Next(validPrefixes.Count)];
                    var mod = prefix.Mods?[_random.Next(prefix.Mods.Count)];
                    if (mod != null)
                        item.Stats[mod.Stat] = mod.Min + (float)_random.NextDouble() * (mod.Max - mod.Min);
                    item.Name = prefix.Name + " " + item.Name;
                }
                else if (validSuffixes.Count > 0)
                {
                    var suffix = validSuffixes[_random.Next(validSuffixes.Count)];
                    var mod = suffix.Mods?[_random.Next(suffix.Mods.Count)];
                    if (mod != null)
                        item.Stats[mod.Stat] = mod.Min + (float)_random.NextDouble() * (mod.Max - mod.Min);
                    item.Name = item.Name + " " + suffix.Name;
                }
            }
        }
    }

    public class CraftingResult
    {
        public bool Success { get; set; }
        public string Message { get; set; } = "";
        public Item? OutputItem { get; set; }
        public bool InputItemsConsumed { get; set; }
    }

    public class CurrencyResult
    {
        public bool Success { get; set; }
        public string Message { get; set; } = "";
        public Item? ModifiedItem { get; set; }
        public bool ItemDestroyed { get; set; }
    }
}