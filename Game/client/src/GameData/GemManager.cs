using System;
using System.Collections.Generic;
using System.Linq;
using FallenEmpire.Client.Entities;
using Item = FallenEmpire.Client.Entities.Item;
using Socket = FallenEmpire.Client.Entities.Socket;
using SocketType = FallenEmpire.Client.Entities.SocketType;
using ItemType = FallenEmpire.Client.Entities.ItemType;
using ItemQuality = FallenEmpire.Client.Entities.ItemQuality;

namespace FallenEmpire.Client.GameData
{
    public class GemManager
    {
        private static GemManager? _instance;
        public static GemManager Instance => _instance ??= new GemManager();

        private Dictionary<string, SkillGemData> _skillGems = new();
        private Dictionary<string, SupportGemData> _supportGems = new();
        private Random _random = new();

        public void Initialize()
        {
            LoadSkillGems();
            LoadSupportGems();
            Console.WriteLine($"[GemManager] Loaded {_skillGems.Count} skill gems, {_supportGems.Count} support gems");
        }

        private void LoadSkillGems()
        {
            var data = DataLoader.Instance.LoadData<SkillGemContainer>("Skills/skill_gems.json");
            if (data?.SkillGems != null)
            {
                foreach (var gem in data.SkillGems)
                    _skillGems[gem.Id] = gem;
            }
        }

        private void LoadSupportGems()
        {
            var data = DataLoader.Instance.LoadData<SkillGemContainer>("Skills/skill_gems.json");
            if (data?.SupportGems != null)
            {
                foreach (var gem in data.SupportGems)
                    _supportGems[gem.Id] = gem;
            }
        }

        public SkillGemData? GetSkillGem(string gemId) => _skillGems.TryGetValue(gemId, out var gem) ? gem : null;
        public SupportGemData? GetSupportGem(string gemId) => _supportGems.TryGetValue(gemId, out var gem) ? gem : null;

        public List<SkillGemData> GetAllSkillGems() => _skillGems.Values.ToList();
        public List<SupportGemData> GetAllSupportGems() => _supportGems.Values.ToList();

        public bool CanSocketFit(Item item, Item gem, Socket socket)
        {
            if (socket.IsFilled) return false;
            
            if (gem.Type != ItemType.Gem) return false;

            if (socket.Type == SocketType.Prismatic) return true;

            var gemColor = GetGemColor(gem);
            return socket.Type == gemColor || socket.Type == SocketType.Prismatic;
        }

        private SocketType GetGemColor(Item gem)
        {
            var gemData = GetSkillGem(gem.Id);
            if (gemData != null)
            {
                return gemData.SocketColor?.ToLower() switch
                {
                    "red" => SocketType.Red,
                    "green" => SocketType.Green,
                    "blue" => SocketType.Blue,
                    _ => SocketType.Prismatic
                };
            }
            return SocketType.Prismatic;
        }

        public bool InsertGem(Item item, Item gem, int socketIndex)
        {
            if (socketIndex < 0 || socketIndex >= item.Sockets.Count) return false;
            if (!CanSocketFit(item, gem, item.Sockets[socketIndex])) return false;

            item.Sockets[socketIndex].Gem = gem;
            return true;
        }

        public Item? RemoveGem(Item item, int socketIndex)
        {
            if (socketIndex < 0 || socketIndex >= item.Sockets.Count) return null;
            var gem = item.Sockets[socketIndex].Gem;
            item.Sockets[socketIndex].Gem = null;
            return gem;
        }

        public List<Item> GetLinkedGems(Item item)
        {
            var linkedGroups = new List<List<Item>>();
            var currentGroup = new List<Item>();
            
            for (int i = 0; i < item.Sockets.Count; i++)
            {
                if (item.Sockets[i].IsFilled)
                    currentGroup.Add(item.Sockets[i].Gem!);
                
                if (!item.Sockets[i].Linked || i == item.Sockets.Count - 1)
                {
                    if (currentGroup.Count > 0)
                        linkedGroups.Add(currentGroup);
                    currentGroup = new List<Item>();
                }
            }

            return linkedGroups.SelectMany(g => g).ToList();
        }

        public float CalculateGemEffects(Item item, string statType)
        {
            float totalEffect = 0;

            foreach (var socket in item.Sockets)
            {
                if (!socket.IsFilled || socket.Gem == null) continue;

                var skillGem = GetSkillGem(socket.Gem.Id);
                if (skillGem?.Stats != null && skillGem.Stats.ContainsKey(statType))
                {
                    totalEffect += skillGem.Stats[statType];
                }

                var supportGem = GetSupportGem(socket.Gem.Id);
                if (supportGem?.Stats != null && supportGem.Stats.ContainsKey(statType))
                {
                    totalEffect += supportGem.Stats[statType];
                }
            }

            return totalEffect;
        }

        public Item? CreateRandomSkillGem(int ilvl)
        {
            var availableGems = _skillGems.Values
                .Where(g => g.RequiredLevel <= ilvl + 5)
                .ToList();

            if (availableGems.Count == 0) return null;

            var gemData = availableGems[_random.Next(availableGems.Count)];
            var gem = new Item
            {
                Id = Guid.NewGuid().ToString("N")[..8],
                Name = gemData.Name ?? "Unknown Gem",
                Type = ItemType.Gem,
                Level = gemData.Level,
                RequiredLevel = gemData.RequiredLevel,
                Description = gemData.Description ?? ""
            };

            if (gemData.Stats != null)
                foreach (var kvp in gemData.Stats)
                    gem.Stats[kvp.Key] = kvp.Value;

            gem.Quality = ItemQuality.Common;
            return gem;
        }

        public Item? CreateRandomSupportGem(int ilvl)
        {
            var availableGems = _supportGems.Values
                .Where(g => g.RequiredLevel <= ilvl + 5)
                .ToList();

            if (availableGems.Count == 0) return null;

            var gemData = availableGems[_random.Next(availableGems.Count)];
            var gem = new Item
            {
                Id = Guid.NewGuid().ToString("N")[..8],
                Name = gemData.Name ?? "Unknown Support",
                Type = ItemType.Gem,
                Level = gemData.Level,
                RequiredLevel = gemData.RequiredLevel,
                Description = gemData.Description ?? "",
                Stats = gemData.Stats ?? new Dictionary<string, float>()
            };

            gem.Quality = ItemQuality.Common;
            gem.Stats["support"] = 1;
            return gem;
        }

        public int GetTotalGemSockets(Item item) => item.Sockets.Count;
        public int GetFilledSockets(Item item) => item.Sockets.Count(s => s.IsFilled);
        public int GetEmptySockets(Item item) => item.Sockets.Count(s => !s.IsFilled);
    }

    public class SkillGemContainer
    {
        public List<SkillGemData>? SkillGems { get; set; }
        public List<SupportGemData>? SupportGems { get; set; }
    }

    public class SkillGemData
    {
        public string Id { get; set; } = "";
        public string Name { get; set; } = "";
        public string Description { get; set; } = "";
        public string? SocketColor { get; set; }
        public int RequiredLevel { get; set; }
        public int Level { get; set; }
        public Dictionary<string, float>? Stats { get; set; }
        public string? SkillTree { get; set; }
        public int? ManaCost { get; set; }
        public float? Cooldown { get; set; }
        public string? DamageType { get; set; }
    }

    public class SupportGemData
    {
        public string Id { get; set; } = "";
        public string Name { get; set; } = "";
        public string Description { get; set; } = "";
        public string? SocketColor { get; set; }
        public int RequiredLevel { get; set; }
        public int Level { get; set; }
        public Dictionary<string, float>? Stats { get; set; }
        public string? SupportedSkillTypes { get; set; }
        public float? MoreDamage { get; set; }
        public float? LessDamage { get; set; }
    }
}