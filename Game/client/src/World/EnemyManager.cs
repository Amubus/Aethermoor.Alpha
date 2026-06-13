using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Microsoft.Xna.Framework.Input;
using System.Collections.Generic;
using System.Linq;
using FallenEmpire.Client.Core;
using FallenEmpire.Client.Entities;
using FallenEmpire.Client.GameData;
using FallenEmpire.Client.Rendering;
using CoreGame = FallenEmpire.Client.Core.Game;

namespace FallenEmpire.Client.World;

public class EnemyManager
{
    private static EnemyManager? _instance;
    public static EnemyManager Instance => _instance ??= new EnemyManager();

    private List<Enemy> _enemies = new();
    private Dictionary<string, EnemyDefinition> _enemyDefinitions = new();
    private System.Random _random = new();
    private float _spawnTimer;
    private int _maxEnemies = 15;
    private bool _initialized;

    public IReadOnlyList<Enemy> Enemies => _enemies;

    private EnemyManager() { }

    public void Initialize()
    {
        if (_initialized) return;
        _initialized = true;
        
        LoadEnemyDefinitions();
    }

    private void LoadEnemyDefinitions()
    {
        _enemyDefinitions["cave_rat"] = new EnemyDefinition
        {
            Id = "cave_rat",
            Name = "Cave Rat",
            Level = 1,
            Health = 20,
            Damage = 3,
            AttackSpeed = 1.5f,
            Speed = 80,
            Experience = 5,
            Behavior = EnemyBehavior.Swarm
        };

        _enemyDefinitions["venom_spider"] = new EnemyDefinition
        {
            Id = "venom_spider",
            Name = "Venom Spider",
            Level = 2,
            Health = 35,
            Damage = 8,
            AttackSpeed = 1.2f,
            Speed = 60,
            Experience = 10,
            Behavior = EnemyBehavior.Ambush
        };

        _enemyDefinitions["forest_troll"] = new EnemyDefinition
        {
            Id = "forest_troll",
            Name = "Forest Troll",
            Level = 5,
            Health = 150,
            Damage = 15,
            AttackSpeed = 0.8f,
            Speed = 40,
            Experience = 50,
            Behavior = EnemyBehavior.Aggressive
        };

        _enemyDefinitions["dire_wolf"] = new EnemyDefinition
        {
            Id = "dire_wolf",
            Name = "Dire Wolf",
            Level = 8,
            Health = 200,
            Damage = 25,
            AttackSpeed = 1.4f,
            Speed = 100,
            Experience = 80,
            Behavior = EnemyBehavior.Pack
        };

        _enemyDefinitions["bone_skeleton"] = new EnemyDefinition
        {
            Id = "bone_skeleton",
            Name = "Bone Skeleton",
            Level = 10,
            Health = 180,
            Damage = 20,
            AttackSpeed = 1.0f,
            Speed = 50,
            Experience = 100,
            Behavior = EnemyBehavior.Aggressive
        };

        _enemyDefinitions["lich"] = new EnemyDefinition
        {
            Id = "lich",
            Name = "Crypt Lich",
            Level = 15,
            Health = 350,
            Damage = 45,
            AttackSpeed = 0.6f,
            Speed = 30,
            Experience = 200,
            Behavior = EnemyBehavior.Caster
        };

        _enemyDefinitions["fire_elemental"] = new EnemyDefinition
        {
            Id = "fire_elemental",
            Name = "Fire Elemental",
            Level = 12,
            Health = 280,
            Damage = 40,
            AttackSpeed = 0.9f,
            Speed = 55,
            Experience = 150,
            Behavior = EnemyBehavior.Aggressive
        };

        _enemyDefinitions["frost_giant"] = new EnemyDefinition
        {
            Id = "frost_giant",
            Name = "Frost Giant",
            Level = 18,
            Health = 600,
            Damage = 55,
            AttackSpeed = 0.7f,
            Speed = 35,
            Experience = 300,
            Behavior = EnemyBehavior.Aggressive
        };
    }

    public void Update(float deltaTime, GameZone? zone, Vector2 playerPosition, float playerLevel)
    {
        if (zone == null) return;

        UpdateEnemies(deltaTime, playerPosition);
        SpawnEnemies(deltaTime, zone, playerPosition, playerLevel);
        HandleCombat(deltaTime, playerPosition);
    }

    private void UpdateEnemies(float deltaTime, Vector2 playerPosition)
    {
        foreach (var enemy in _enemies.ToList())
        {
            if (enemy.Health <= 0)
            {
                enemy.OnDeath();
                _enemies.Remove(enemy);
                continue;
            }

            var distanceToPlayer = Vector2.Distance(enemy.Position, playerPosition);
            
            if (enemy.Definition.Behavior == EnemyBehavior.Aggressive && distanceToPlayer < 300)
            {
                var direction = playerPosition - enemy.Position;
                direction.Normalize();
                enemy.Position += direction * enemy.Definition.Speed * deltaTime;
            }
            else if (enemy.Definition.Behavior == EnemyBehavior.Pack)
            {
                var center = GetPackCenter(enemy);
                if (Vector2.Distance(center, playerPosition) < 400)
                {
                    var direction = playerPosition - enemy.Position;
                    direction.Normalize();
                    enemy.Position += direction * enemy.Definition.Speed * deltaTime;
                }
            }

            UpdateAttackCooldown(deltaTime, enemy);
        }
    }

    private Vector2 GetPackCenter(Enemy enemy)
    {
        var pack = _enemies.Where(e => 
            e.Definition.Id == enemy.Definition.Id && 
            Vector2.Distance(e.Position, enemy.Position) < 100).ToList();
        
        if (pack.Count == 0) return enemy.Position;
        
        var sum = Vector2.Zero;
        foreach (var e in pack)
        {
            sum += e.Position;
        }
        return sum / pack.Count;
    }

    private void UpdateAttackCooldown(float deltaTime, Enemy enemy)
    {
        if (enemy.AttackCooldown > 0)
        {
            enemy.AttackCooldown -= deltaTime;
        }
    }

    private void HandleCombat(float deltaTime, Vector2 playerPosition)
    {
        var player = PlayerController.Instance;
        if (player == null) return;

        foreach (var enemy in _enemies)
        {
            var distance = Vector2.Distance(enemy.Position, playerPosition);
            
            if (distance < 25 && enemy.AttackCooldown <= 0)
            {
                player.TakeDamage(enemy.Definition.Damage);
                enemy.AttackCooldown = enemy.Definition.AttackSpeed;
            }
        }
    }

    private void SpawnEnemies(float deltaTime, GameZone zone, Vector2 playerPosition, float playerLevel)
    {
        _spawnTimer += deltaTime;
        
        if (_spawnTimer < 3f) return;
        _spawnTimer = 0;
        
        if (_enemies.Count >= _maxEnemies) return;
        
        var zoneLevel = zone.Level;
        
        var spawnCount = System.Math.Min(3, _maxEnemies - _enemies.Count);
        
        for (int i = 0; i < spawnCount; i++)
        {
            var enemyDef = GetRandomEnemy(zoneLevel, playerLevel);
            if (enemyDef == null) continue;

            var spawnPos = GetSpawnPosition(zone, playerPosition);
            if (spawnPos == Vector2.Zero) continue;

            var enemy = new Enemy
            {
                Definition = enemyDef,
                Position = spawnPos,
                Health = enemyDef.Health,
                MaxHealth = enemyDef.Health,
                AttackCooldown = enemyDef.AttackSpeed
            };
            
            _enemies.Add(enemy);
        }
    }

    private EnemyDefinition? GetRandomEnemy(int zoneLevel, float playerLevel)
    {
        var available = _enemyDefinitions.Values
            .Where(e => e.Level >= zoneLevel - 3 && e.Level <= playerLevel + 5)
            .ToList();
        
        if (available.Count == 0) return _enemyDefinitions.Values.FirstOrDefault();
        
        return available[_random.Next(available.Count)];
    }

    private Vector2 GetSpawnPosition(GameZone zone, Vector2 playerPosition)
    {
        var centerX = zone.Bounds.Width;
        var centerY = zone.Bounds.Height;
        
        for (int attempts = 0; attempts < 10; attempts++)
        {
            var x = _random.Next(100, (int)centerX - 100);
            var y = _random.Next(100, (int)centerY - 100);
            
            var dist = Vector2.Distance(new Vector2(x, y), playerPosition);
            
            if (dist > 200 && dist < 500)
            {
                return new Vector2(x, y);
            }
        }
        
        return Vector2.Zero;
    }

    public void Render(SpriteBatch spriteBatch, Camera camera)
    {
        var screenWidth = CoreGame.Instance.GraphicsDevice.Viewport.Width;
        var screenHeight = CoreGame.Instance.GraphicsDevice.Viewport.Height;
        var pixel = CoreGame.Instance.ScreenManager?.PixelTexture;
        if (pixel == null) return;

        foreach (var enemy in _enemies)
        {
            var screenX = enemy.Position.X - camera.Position.X + screenWidth / 2;
            var screenY = enemy.Position.Y - camera.Position.Y + screenHeight / 2;
            
            var heightOffset = (int)((enemy.Position.X + enemy.Position.Y) / 128);
            screenY += heightOffset;

            var color = GetEnemyColor(enemy.Definition.Id);
            var size = enemy.Definition.Level > 10 ? 20 : 14;
            
            spriteBatch.Draw(pixel, new Rectangle((int)screenX - size / 2, (int)screenY - size, size, size * 2), color);
            
            var nameFont = CoreGame.Instance.ScreenManager?.BodyFont;
            if (nameFont != null)
            {
                var nameSize = nameFont.MeasureString(enemy.Definition.Name);
                spriteBatch.DrawString(nameFont, enemy.Definition.Name,
                    new Vector2(screenX - nameSize.X / 2, screenY + 5), Color.LightGray);
            }

            var hpBarWidth = 30;
            var hpPercent = enemy.Health / enemy.MaxHealth;
            
            spriteBatch.Draw(pixel, new Rectangle((int)screenX - hpBarWidth / 2, (int)screenY - size - 10, hpBarWidth, 5), new Color(40, 10, 10));
            spriteBatch.Draw(pixel, new Rectangle((int)screenX - hpBarWidth / 2, (int)screenY - size - 10, (int)(hpBarWidth * hpPercent), 5), Color.Red);
        }
    }

    private Color GetEnemyColor(string enemyId)
    {
        return enemyId.ToLower() switch
        {
            "cave_rat" => new Color(100, 80, 60),
            "venom_spider" => new Color(60, 60, 80),
            "forest_troll" => new Color(50, 100, 50),
            "dire_wolf" => new Color(80, 80, 80),
            "bone_skeleton" => new Color(200, 200, 200),
            "lich" => new Color(100, 50, 150),
            "fire_elemental" => new Color(200, 80, 30),
            "frost_giant" => new Color(100, 150, 200),
            _ => new Color(120, 100, 80)
        };
    }

    public void DealDamageToEnemy(string enemyId, float damage, Vector2 playerPosition)
    {
        var target = _enemies.FirstOrDefault(e => 
            e.Definition.Id == enemyId && 
            Vector2.Distance(e.Position, playerPosition) < 50);
        
        if (target != null)
        {
            target.Health -= damage;
        }
    }

    public void ClearEnemies()
    {
        _enemies.Clear();
    }
}

public class EnemyDefinition
{
    public string Id { get; set; } = "";
    public string Name { get; set; } = "";
    public int Level { get; set; } = 1;
    public float Health { get; set; } = 10;
    public float Damage { get; set; } = 5;
    public float AttackSpeed { get; set; } = 1f;
    public float Speed { get; set; } = 50;
    public int Experience { get; set; } = 5;
    public EnemyBehavior Behavior { get; set; } = EnemyBehavior.Passive;
}

public enum EnemyBehavior { Passive, Aggressive, Swarm, Ambush, Pack, Caster }

public class Enemy
{
    public EnemyDefinition Definition { get; set; } = new();
    public Vector2 Position { get; set; } = Vector2.Zero;
    public float Health { get; set; } = 10;
    public float MaxHealth { get; set; } = 10;
    public float AttackCooldown { get; set; }

    public void OnDeath()
    {
        GameData.LootDropManager.Instance.SpawnDrops(Position, Definition.Level, 1.0f);
    }
}