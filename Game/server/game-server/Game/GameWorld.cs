using System;
using System.Collections.Generic;
using System.Linq;

namespace FallenEmpire.Game
{
    public class GameWorld
    {
        private Dictionary<int, WorldPlayer> _players = new();
        private Dictionary<string, Zone> _zones = new();
        private List<WorldEntity> _entities = new();
        private int _nextEntityId = 1;
        private int _nextPlayerId = 1;

        public event Action<WorldPlayer>? PlayerJoined;
        public event Action<int>? PlayerLeft;
        public event Action<WorldEntity>? EntitySpawned;
        public event Action<string>? EntityDied;

        public GameWorld()
        {
            InitializeZones();
        }

        private void InitializeZones()
        {
            _zones["verdant_grove"] = new Zone
            {
                Id = "verdant_grove",
                Name = "Verdant Grove",
                LevelRange = "1-5",
                Spawns = new List<string> { "cave_rat", "venom_spider" },
                BossId = "",
                SafeZone = true
            };

            _zones["sunlit_plains"] = new Zone
            {
                Id = "sunlit_plains",
                Name = "Sunlit Plains",
                LevelRange = "3-7",
                Spawns = new List<string> { "dire_wolf", "forest_troll" },
                BossId = "",
                SafeZone = false
            };

            _zones["mystic_thicket"] = new Zone
            {
                Id = "mystic_thicket",
                Name = "Mystic Thicket",
                LevelRange = "5-9",
                Spawns = new List<string> { "venom_spider", "bone_skeleton" },
                BossId = "",
                SafeZone = false
            };

            _zones["ancient_ruins"] = new Zone
            {
                Id = "ancient_ruins",
                Name = "Ancient Ruins",
                LevelRange = "8-12",
                Spawns = new List<string> { "bone_skeleton", "lich" },
                BossId = "ruins_boss",
                SafeZone = false
            };

            _zones["crystal_caverns"] = new Zone
            {
                Id = "crystal_caverns",
                Name = "Crystal Caverns",
                LevelRange = "10-15",
                Spawns = new List<string> { "frost_giant", "fire_elemental" },
                BossId = "",
                SafeZone = false
            };
        }

        public void Update(int deltaTimeMs)
        {
            float deltaTime = deltaTimeMs / 1000f;

            foreach (var player in _players.Values)
            {
                player.Update(deltaTime);
            }

            UpdateEntities(deltaTime);
            CheckSpawns();
        }

        private void UpdateEntities(float deltaTime)
        {
            foreach (var entity in _entities.ToList())
            {
                entity.Update(deltaTime);

                if (entity is Enemy enemy)
                {
                    if (enemy.TargetId != null)
                    {
                        var target = _players.TryGetValue(enemy.TargetId.Value, out var p) ? p : null;
                        if (target != null)
                        {
                            var dist = Distance(enemy.Position, target.Position);
                            if (dist > enemy.AttackRange)
                            {
                                var dir = Normalize(target.Position - enemy.Position);
                                enemy.Position = enemy.Position + dir * enemy.Speed * deltaTime;
                            }
                            else if (enemy.AttackCooldown <= 0)
                            {
                                DealDamageToPlayer(enemy.TargetId.Value, enemy.Damage);
                                enemy.AttackCooldown = 1f / enemy.AttackSpeed;
                            }
                        }
                    }
                    else
                    {
                        var nearestPlayer = FindNearestPlayer(enemy.Position);
                        if (nearestPlayer != null && Distance(enemy.Position, nearestPlayer.Position) < enemy.DetectionRange)
                        {
                            enemy.TargetId = nearestPlayer.Id;
                        }
                    }

                    enemy.AttackCooldown -= deltaTime;
                }

                if (entity.Health <= 0)
                {
                    OnEntityDeath(entity);
                }
            }
        }

        private WorldPlayer? FindNearestPlayer(Vector2 pos)
        {
            WorldPlayer? nearest = null;
            float minDist = float.MaxValue;
            foreach (var player in _players.Values)
            {
                var dist = Distance(pos, player.Position);
                if (dist < minDist)
                {
                    minDist = dist;
                    nearest = player;
                }
            }
            return nearest;
        }

        private void CheckSpawns()
        {
            foreach (var zone in _zones.Values)
            {
                if (zone.CurrentEntityCount < zone.MaxEntityCount)
                {
                    if (_random.NextDouble() < 0.01)
                    {
                        SpawnEnemy(zone);
                    }
                }
            }
        }

        private void SpawnEnemy(Zone zone)
        {
            if (zone.Spawns.Count == 0) return;

            var enemyType = zone.Spawns[_random.Next(zone.Spawns.Count)];
            var spawnPos = GetRandomZonePosition(zone);

            var enemy = CreateEnemy(enemyType, spawnPos);
            enemy.ZoneId = zone.Id;
            _entities.Add(enemy);
            zone.CurrentEntityCount++;
            EntitySpawned?.Invoke(enemy);
        }

        private WorldEntity CreateEnemy(string type, Vector2 pos)
        {
            return type switch
            {
                "cave_rat" => new Enemy { Name = "Cave Rat", Health = 20, MaxHealth = 20, Damage = 3, Speed = 80, AttackSpeed = 1.5f, DetectionRange = 150, AttackRange = 30, Experience = 5, Position = pos },
                "venom_spider" => new Enemy { Name = "Venom Spider", Health = 35, MaxHealth = 35, Damage = 8, Speed = 60, AttackSpeed = 1.2f, DetectionRange = 120, AttackRange = 25, Experience = 10, Position = pos },
                "dire_wolf" => new Enemy { Name = "Dire Wolf", Health = 200, MaxHealth = 200, Damage = 25, Speed = 100, AttackSpeed = 1.4f, DetectionRange = 200, AttackRange = 40, Experience = 80, Position = pos },
                "forest_troll" => new Enemy { Name = "Forest Troll", Health = 150, MaxHealth = 150, Damage = 15, Speed = 40, AttackSpeed = 0.8f, DetectionRange = 100, AttackRange = 50, Experience = 50, Position = pos },
                "bone_skeleton" => new Enemy { Name = "Bone Skeleton", Health = 180, MaxHealth = 180, Damage = 20, Speed = 50, AttackSpeed = 1.0f, DetectionRange = 130, AttackRange = 35, Experience = 40, Position = pos },
                "lich" => new Enemy { Name = "Lich", Health = 500, MaxHealth = 500, Damage = 35, Speed = 45, AttackSpeed = 0.7f, DetectionRange = 180, AttackRange = 60, Experience = 150, Position = pos },
                "frost_giant" => new Enemy { Name = "Frost Giant", Health = 800, MaxHealth = 800, Damage = 45, Speed = 30, AttackSpeed = 0.5f, DetectionRange = 150, AttackRange = 70, Experience = 200, Position = pos },
                "fire_elemental" => new Enemy { Name = "Fire Elemental", Health = 400, MaxHealth = 400, Damage = 40, Speed = 70, AttackSpeed = 1.0f, DetectionRange = 160, AttackRange = 45, Experience = 120, Position = pos },
                _ => new Enemy { Name = type, Health = 50, MaxHealth = 50, Damage = 10, Speed = 60, Position = pos }
            };
        }

        private Vector2 GetRandomZonePosition(Zone zone)
        {
            float baseX = 500, baseY = 500;
            return new Vector2(baseX + (float)(_random.NextDouble() * 1000 - 500), baseY + (float)(_random.NextDouble() * 1000 - 500));
        }

        public void AddPlayer(int playerId, string name, string zoneId)
        {
            var spawnPos = GetZoneSpawnPoint(zoneId);
            var player = new WorldPlayer
            {
                Id = playerId,
                Name = name,
                Position = spawnPos,
                ZoneId = zoneId,
                Health = 100,
                MaxHealth = 100,
                Mana = 50,
                MaxMana = 50,
                Level = 1,
                Experience = 0
            };
            _players[playerId] = player;
            PlayerJoined?.Invoke(player);
        }

        public void RemovePlayer(int playerId)
        {
            if (_players.Remove(playerId))
            {
                PlayerLeft?.Invoke(playerId);
            }
        }

        public WorldPlayer? GetPlayer(int playerId)
        {
            return _players.TryGetValue(playerId, out var player) ? player : null;
        }

        public void MovePlayer(int playerId, Vector2 newPosition, float timestamp)
        {
            if (_players.TryGetValue(playerId, out var player))
            {
                player.Position = newPosition;
                player.LastMoveTimestamp = timestamp;
            }
        }

        public void DealDamageToPlayer(int playerId, float damage)
        {
            if (_players.TryGetValue(playerId, out var player))
            {
                player.Health = Math.Max(0, player.Health - damage);
                if (player.Health <= 0)
                {
                    OnPlayerDeath(player);
                }
            }
        }

        public void HealPlayer(int playerId, float amount)
        {
            if (_players.TryGetValue(playerId, out var player))
            {
                player.Health = Math.Min(player.MaxHealth, player.Health + amount);
            }
        }

        public void DealDamageToEntity(string entityId, float damage, int attackerId)
        {
            var entity = _entities.FirstOrDefault(e => e.Id == entityId);
            if (entity != null)
            {
                entity.Health -= damage;
                if (entity is Enemy enemy)
                {
                    enemy.TargetId = attackerId;
                }
            }
        }

        private void OnEntityDeath(WorldEntity entity)
        {
            _entities.Remove(entity);
            EntityDied?.Invoke(entity.Id);

            if (entity is Enemy enemy && enemy.KillerId.HasValue)
            {
                var killer = _players.TryGetValue(enemy.KillerId.Value, out var p) ? p : null;
                if (killer != null)
                {
                    GrantExperience(killer.Id, enemy.Experience);
                }
            }

            var zone = _zones.Values.FirstOrDefault(z => z.Id == entity.ZoneId);
            if (zone != null)
            {
                zone.CurrentEntityCount--;
            }
        }

        private void OnPlayerDeath(WorldPlayer player)
        {
            player.Health = player.MaxHealth * 3 / 4;
            player.Mana = player.MaxMana * 3 / 4;
            player.Deaths++;
            player.Position = GetZoneSpawnPoint(player.ZoneId);
        }

        public void GrantExperience(int playerId, int amount)
        {
            if (!_players.TryGetValue(playerId, out var player)) return;

            player.Experience += amount;
            var xpForNextLevel = CalculateXPForLevel(player.Level);

            while (player.Experience >= xpForNextLevel)
            {
                player.Experience -= xpForNextLevel;
                player.Level++;
                player.SkillPoints += 1;
                player.StatPoints += 5;
                player.MaxHealth += 10;
                player.Health = player.MaxHealth;
                player.MaxMana += 5;
                player.Mana = player.MaxMana;
            }
        }

        public int CalculateXPForLevel(int level)
        {
            return level * level * 100;
        }

        public void TransitionPlayerZone(int playerId, string toZoneId, float x, float y)
        {
            if (!_players.TryGetValue(playerId, out var player)) return;

            player.ZoneId = toZoneId;
            player.Position = new Vector2(x, y);
        }

        private Vector2 GetZoneSpawnPoint(string zoneId)
        {
            return zoneId switch
            {
                "verdant_grove" => new Vector2(500, 500),
                "sunlit_plains" => new Vector2(600, 400),
                "mystic_thicket" => new Vector2(400, 550),
                "ancient_ruins" => new Vector2(550, 350),
                "crystal_caverns" => new Vector2(350, 400),
                _ => new Vector2(500, 500)
            };
        }

        private float Distance(Vector2 a, Vector2 b)
        {
            var dx = a.X - b.X;
            var dy = a.Y - b.Y;
            return (float)Math.Sqrt(dx * dx + dy * dy);
        }

        private Vector2 Normalize(Vector2 v)
        {
            var len = Distance(v, Vector2.Zero);
            if (len < 0.001f) return Vector2.Zero;
            return new Vector2(v.X / len, v.Y / len);
        }

        private Random _random = new();
    }

    public class Zone
    {
        public string Id { get; set; } = "";
        public string Name { get; set; } = "";
        public string LevelRange { get; set; } = "";
        public List<string> Spawns { get; set; } = new();
        public string BossId { get; set; } = "";
        public bool SafeZone { get; set; }
        public int MaxEntityCount { get; set; } = 20;
        public int CurrentEntityCount { get; set; }
    }

    public class WorldPlayer
    {
        public int Id { get; set; }
        public string Name { get; set; } = "";
        public Vector2 Position { get; set; } = Vector2.Zero;
        public string ZoneId { get; set; } = "";
        public float Health { get; set; }
        public float MaxHealth { get; set; }
        public float Mana { get; set; }
        public float MaxMana { get; set; }
        public int Level { get; set; } = 1;
        public int Experience { get; set; }
        public int Gold { get; set; }
        public int SkillPoints { get; set; }
        public int StatPoints { get; set; }
        public int Deaths { get; set; }
        public float LastMoveTimestamp { get; set; }
        public DateTime LastSave { get; set; } = DateTime.Now;

        public void Update(float deltaTime)
        {
            if (Health < MaxHealth)
            {
                Health = Math.Min(MaxHealth, Health + deltaTime * 2);
            }
            if (Mana < MaxMana)
            {
                Mana = Math.Min(MaxMana, Mana + deltaTime * 3);
            }
        }
    }

    public class WorldEntity
    {
        public string Id { get; set; } = Guid.NewGuid().ToString("N")[..8];
        public string Name { get; set; } = "";
        public Vector2 Position { get; set; } = Vector2.Zero;
        public float Health { get; set; }
        public float MaxHealth { get; set; }
        public float Damage { get; set; }
        public float Speed { get; set; }
        public float AttackSpeed { get; set; }
        public string ZoneId { get; set; } = "";

        public virtual void Update(float deltaTime) { }
    }

    public class Enemy : WorldEntity
    {
        public float DetectionRange { get; set; } = 150;
        public float AttackRange { get; set; } = 40;
        public int Experience { get; set; }
        public int? TargetId { get; set; }
        public float AttackCooldown { get; set; }
        public int? KillerId { get; set; }
    }

    public class Vector2
    {
        public float X { get; set; }
        public float Y { get; set; }
        public static Vector2 Zero => new(0, 0);

        public Vector2() { }
        public Vector2(float x, float y) { X = x; Y = y; }

        public static Vector2 operator +(Vector2 a, Vector2 b) => new(a.X + b.X, a.Y + b.Y);
        public static Vector2 operator -(Vector2 a, Vector2 b) => new(a.X - b.X, a.Y - b.Y);
        public static Vector2 operator *(Vector2 a, float s) => new(a.X * s, a.Y * s);
        public static Vector2 operator /(Vector2 a, float s) => new(a.X / s, a.Y / s);
        public float Length() => (float)Math.Sqrt(X * X + Y * Y);
    }
}