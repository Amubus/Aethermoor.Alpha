using System;
using System.Collections.Generic;
using Microsoft.Xna.Framework;
using Item = FallenEmpire.Client.Entities.Item;

namespace FallenEmpire.Client.GameData
{
    public class LootDropManager
    {
        private static LootDropManager? _instance;
        public static LootDropManager Instance => _instance ??= new LootDropManager();

        private List<LootDrop> _activeDrops = new();
        private float _despawnTime = 60f;
        private Random _random = new();

        public IReadOnlyList<LootDrop> ActiveDrops => _activeDrops;

        private LootDropManager() { }

        public void SpawnDrops(Vector2 position, int playerLevel, float zoneMultiplier = 1f)
        {
            var drops = ItemManager.Instance.GenerateLootDrop(position, playerLevel, zoneMultiplier);
            
            foreach (var item in drops)
            {
                var offset = new Vector2(
                    _random.Next(-30, 30),
                    _random.Next(-30, 30)
                );
                
                _activeDrops.Add(new LootDrop
                {
                    Item = item,
                    Position = position + offset,
                    RemainingTime = _despawnTime
                });
            }
        }

        public void Update(float deltaTime)
        {
            for (int i = _activeDrops.Count - 1; i >= 0; i--)
            {
                _activeDrops[i].RemainingTime -= deltaTime;
                if (_activeDrops[i].RemainingTime <= 0)
                {
                    _activeDrops.RemoveAt(i);
                }
            }
        }

        public bool TryCollectDrop(Vector2 playerPosition, Entities.PlayerData player, float pickupRadius = 30f)
        {
            for (int i = 0; i < _activeDrops.Count; i++)
            {
                var drop = _activeDrops[i];
                var dist = Vector2.Distance(drop.Position, playerPosition);
                if (dist <= pickupRadius)
                {
                    Console.WriteLine($"[Loot] Picked up: {drop.Item.Name}");
                    _activeDrops.RemoveAt(i);
                    return true;
                }
            }
            return false;
        }

        public LootDrop? GetNearestDrop(Vector2 position, float radius = 50f)
        {
            LootDrop? nearest = null;
            float minDist = radius;

            foreach (var drop in _activeDrops)
            {
                var dist = Vector2.Distance(drop.Position, position);
                if (dist < minDist)
                {
                    minDist = dist;
                    nearest = drop;
                }
            }

            return nearest;
        }
    }

    public class LootDrop
    {
        public Item Item { get; set; } = null!;
        public Vector2 Position { get; set; }
        public float RemainingTime { get; set; }
    }
}