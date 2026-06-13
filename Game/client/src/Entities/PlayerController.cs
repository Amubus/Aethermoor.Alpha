using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Microsoft.Xna.Framework.Input;
using System.Collections.Generic;
using FallenEmpire.Client.World;
using FallenEmpire.Client.Rendering;
using CoreGame = FallenEmpire.Client.Core.Game;

namespace FallenEmpire.Client.Entities;

public class PlayerController
{
    private static PlayerController? _instance;
    public static PlayerController Instance => _instance ??= new PlayerController();

    private PlayerData _player = new();
    private Vector2 _velocity;
    private float _moveSpeed = 200f;
    private bool _isMoving;
    private float _animationTime;
    private bool _initialized;

    public PlayerData Player => _player;
    public Vector2 Position => _player.Position;
    public string Name => _player.Name;
    public int Level => _player.Level;
    public string CharacterClass => _player.CharacterClass;

    private PlayerController() { }

    public void Initialize()
    {
        if (_initialized) return;
        _initialized = true;
        
        _player = new PlayerData
        {
            Name = "Player",
            Position = new Vector2(1000, 1800),
            Health = 100,
            MaxHealth = 100,
            Mana = 100,
            MaxMana = 100,
            Level = 1
        };
    }

    public void SetPlayer(GameData.CharacterData charData)
    {
        _player = new PlayerData
        {
            Name = charData.Name,
            Position = charData.Position,
            Health = charData.Health,
            MaxHealth = charData.MaxHealth,
            Mana = charData.Mana,
            MaxMana = charData.MaxMana,
            Level = charData.Level,
            CharacterClass = charData.CharacterClass
        };
    }

    public void Update(float deltaTime, GameZone? currentZone)
    {
        var keyboard = Keyboard.GetState();
        
        float moveX = 0;
        float moveY = 0;

        if (keyboard.IsKeyDown(Keys.W) || keyboard.IsKeyDown(Keys.Up))
            moveY -= 1;
        if (keyboard.IsKeyDown(Keys.S) || keyboard.IsKeyDown(Keys.Down))
            moveY += 1;
        if (keyboard.IsKeyDown(Keys.A) || keyboard.IsKeyDown(Keys.Left))
            moveX -= 1;
        if (keyboard.IsKeyDown(Keys.D) || keyboard.IsKeyDown(Keys.Right))
            moveX += 1;

        if (moveX != 0 || moveY != 0)
        {
            var length = (float)System.Math.Sqrt(moveX * moveX + moveY * moveY);
            moveX /= length;
            moveY /= length;

            var newX = _player.Position.X + moveX * _moveSpeed * deltaTime;
            var newY = _player.Position.Y + moveY * _moveSpeed * deltaTime * 0.5f;

            if (currentZone != null)
            {
                var zoneWidth = currentZone.Bounds.Width - 50;
                var zoneHeight = currentZone.Bounds.Height - 50;
                newX = System.Math.Max(50, System.Math.Min(zoneWidth, newX));
                newY = System.Math.Max(50, System.Math.Min(zoneHeight, newY));
            }
            else
            {
                newX = System.Math.Max(50, System.Math.Min(2000, newX));
                newY = System.Math.Max(50, System.Math.Min(2000, newY));
            }

            _player.Position = new Vector2(newX, newY);
            _isMoving = true;
            _animationTime += deltaTime * 5;
        }
        else
        {
            _isMoving = false;
        }

        if (_player.Health < _player.MaxHealth)
        {
            _player.Health = System.Math.Min(_player.Health + deltaTime * 2, _player.MaxHealth);
        }
        
        if (_player.Mana < _player.MaxMana)
        {
            _player.Mana = System.Math.Min(_player.Mana + deltaTime * 3, _player.MaxMana);
        }
    }

    public void Render(SpriteBatch spriteBatch, Camera camera)
    {
        var screenWidth = CoreGame.Instance.GraphicsDevice.Viewport.Width;
        var screenHeight = CoreGame.Instance.GraphicsDevice.Viewport.Height;
        
        var screenX = _player.Position.X - camera.Position.X + screenWidth / 2;
        var screenY = _player.Position.Y - camera.Position.Y + screenHeight / 2;
        
        var heightOffset = (int)((_player.Position.X + _player.Position.Y) / 128);
        screenY += heightOffset;

        var pixel = CoreGame.Instance.ScreenManager?.PixelTexture;
        if (pixel == null) return;

        var bodyColor = GetClassColor(_player.CharacterClass);
        
        var bobOffset = _isMoving ? (float)System.Math.Sin(_animationTime * 10) * 3 : 0;
        
        spriteBatch.Draw(pixel, new Rectangle((int)screenX - 12, (int)screenY - 28 + (int)bobOffset, 24, 28), bodyColor);
        
        var headY = (int)screenY - 32 + (int)bobOffset;
        spriteBatch.Draw(pixel, new Rectangle((int)screenX - 8, headY, 16, 16), new Color(255, 220, 177));

        var nameFont = CoreGame.Instance.ScreenManager?.BodyFont;
        if (nameFont != null)
        {
            var nameSize = nameFont.MeasureString(_player.Name);
            var levelText = $"Lv.{_player.Level}";
            var levelSize = nameFont.MeasureString(levelText);
            
            spriteBatch.DrawString(nameFont, _player.Name, 
                new Vector2(screenX - nameSize.X / 2, screenY + 5), Color.White);
            spriteBatch.DrawString(nameFont, levelText,
                new Vector2(screenX - levelSize.X / 2, screenY + 20), Color.Yellow);
        }

        var hpBarWidth = 40;
        var hpPercent = _player.Health / _player.MaxHealth;
        var hpWidth = (int)(hpBarWidth * hpPercent);
        
        spriteBatch.Draw(pixel, new Rectangle((int)screenX - hpBarWidth / 2, (int)screenY - 45, hpBarWidth, 6), new Color(40, 10, 10));
        spriteBatch.Draw(pixel, new Rectangle((int)screenX - hpBarWidth / 2, (int)screenY - 45, hpWidth, 6), Color.Red);
        
        var manaBarY = (int)screenY - 38;
        var manaPercent = _player.Mana / _player.MaxMana;
        var manaWidth = (int)(hpBarWidth * manaPercent);
        
        spriteBatch.Draw(pixel, new Rectangle((int)screenX - hpBarWidth / 2, manaBarY, hpBarWidth, 4), new Color(10, 10, 40));
        spriteBatch.Draw(pixel, new Rectangle((int)screenX - hpBarWidth / 2, manaBarY, manaWidth, 4), Color.Blue);
    }

    private Color GetClassColor(string className)
    {
        if (string.IsNullOrEmpty(className)) return new Color(100, 100, 100);
        
        return className.ToLower() switch
        {
            "barbarian" => new Color(180, 50, 50),
            "paladin" => new Color(200, 200, 100),
            "necromancer" => new Color(100, 50, 100),
            "wizard" => new Color(200, 80, 50),
            "rogue" or "assassin" => new Color(50, 180, 50),
            "ranger" or "pathfinder" => new Color(50, 150, 80),
            "monk" => new Color(150, 100, 50),
            "bard" => new Color(180, 50, 180),
            "druid" => new Color(50, 180, 100),
            "shaman" => new Color(100, 100, 200),
            "berserker" => new Color(180, 40, 40),
            "warlock" => new Color(100, 30, 150),
            "guardian" or "sentinel" => new Color(80, 80, 180),
            _ => new Color(100, 100, 100)
        };
    }

    public void TakeDamage(float damage)
    {
        _player.Health -= damage;
        
        if (_player.Health <= 0)
        {
            _player.Health = 0;
            OnDeath();
        }
    }

    public void Heal(float amount)
    {
        _player.Health += amount;
        _player.Health = System.Math.Min(_player.Health, _player.MaxHealth);
    }

    public void RestoreMana(float amount)
    {
        _player.Mana += amount;
        _player.Mana = System.Math.Min(_player.Mana, _player.MaxMana);
    }

    private void OnDeath()
    {
        _player.Position = new Vector2(1000, 1800);
        _player.Health = _player.MaxHealth * 3 / 4;
        _player.Mana = _player.MaxMana * 3 / 4;
    }
}

public class PlayerData
{
    public string Id { get; set; } = Guid.NewGuid().ToString("N")[..8];
    public string Name { get; set; } = "Player";
    public Vector2 Position { get; set; } = Vector2.Zero;
    public float Health { get; set; } = 100;
    public float MaxHealth { get; set; } = 100;
    public float Mana { get; set; } = 100;
    public float MaxMana { get; set; } = 100;
    public int Level { get; set; } = 1;
    public int Experience { get; set; }
    public string CharacterClass { get; set; } = "Warrior";
    public string CurrentZone { get; set; } = "verdant_grove";
    public PlayerInventory Inventory { get; set; } = new();
    public PlayerEquipment Equipment { get; set; } = new();
    public PlayerStats Stats { get; set; } = new();
}

public class PlayerInventory
{
    public List<Item> Items { get; set; } = new();
    public const int MaxSlots = 36;
    public int Gold { get; set; }

    public bool AddItem(Item item)
    {
        if (item.IsStackable)
        {
            var existing = Items.FirstOrDefault(i => i.Id == item.Id && i.Quantity < i.MaxStack);
            if (existing != null)
            {
                existing.Quantity = Math.Min(existing.Quantity + item.Quantity, existing.MaxStack);
                return true;
            }
        }

        if (Items.Count < MaxSlots)
        {
            Items.Add(item);
            return true;
        }
        return false;
    }

    public bool RemoveItem(string itemId)
    {
        var item = Items.FirstOrDefault(i => i.Id == itemId);
        if (item != null)
        {
            Items.Remove(item);
            return true;
        }
        return false;
    }

    public Item? GetItem(string itemId) => Items.FirstOrDefault(i => i.Id == itemId);

    public List<Item> GetItemsByType(ItemType type) => Items.Where(i => i.Type == type).ToList();
}

public class PlayerEquipment
{
    public Item? Weapon { get; set; }
    public Item? Armor { get; set; }
    public Item? Helmet { get; set; }
    public Item? Boots { get; set; }
    public Item? Gloves { get; set; }
    public Item? Shield { get; set; }
    public Item? Ring1 { get; set; }
    public Item? Ring2 { get; set; }
    public Item? Amulet { get; set; }
    public Item? Belt { get; set; }

    public Item? GetItem(EquipmentSlot slot) => slot switch
    {
        EquipmentSlot.Weapon => Weapon,
        EquipmentSlot.Armor => Armor,
        EquipmentSlot.Helmet => Helmet,
        EquipmentSlot.Boots => Boots,
        EquipmentSlot.Gloves => Gloves,
        EquipmentSlot.Shield => Shield,
        EquipmentSlot.Ring1 => Ring1,
        EquipmentSlot.Ring2 => Ring2,
        EquipmentSlot.Amulet => Amulet,
        EquipmentSlot.Belt => Belt,
        _ => null
    };

    public bool SetItem(EquipmentSlot slot, Item? item)
    {
        switch (slot)
        {
            case EquipmentSlot.Weapon: Weapon = item; break;
            case EquipmentSlot.Armor: Armor = item; break;
            case EquipmentSlot.Helmet: Helmet = item; break;
            case EquipmentSlot.Boots: Boots = item; break;
            case EquipmentSlot.Gloves: Gloves = item; break;
            case EquipmentSlot.Shield: Shield = item; break;
            case EquipmentSlot.Ring1: Ring1 = item; break;
            case EquipmentSlot.Ring2: Ring2 = item; break;
            case EquipmentSlot.Amulet: Amulet = item; break;
            case EquipmentSlot.Belt: Belt = item; break;
            default: return false;
        }
        return true;
    }

    public IEnumerable<Item> GetAllItems() => new[] { Weapon, Armor, Helmet, Boots, Gloves, Shield, Ring1, Ring2, Amulet, Belt }.Where(i => i != null)!;
}

public class PlayerStats
{
    public int Strength { get; set; } = 10;
    public int Dexterity { get; set; } = 10;
    public int Intelligence { get; set; } = 10;
    public int Vitality { get; set; } = 10;
    public int Wisdom { get; set; } = 10;

    public float MaxHealth { get; set; } = 100;
    public float MaxMana { get; set; } = 50;
    public float AttackSpeed { get; set; } = 1.0f;
    public float CastSpeed { get; set; } = 1.0f;
    public float MovementSpeed { get; set; } = 200f;
    public float CriticalChance { get; set; } = 5f;
    public float CriticalDamage { get; set; } = 1.5f;
    public float BlockChance { get; set; } = 0f;
    public float DodgeChance { get; set; } = 0f;
    public float Armor { get; set; } = 0f;
    public float FireResistance { get; set; } = 0f;
    public float ColdResistance { get; set; } = 0f;
    public float LightningResistance { get; set; } = 0f;
    public float ChaosResistance { get; set; } = 0f;
}

public enum EquipmentSlot
{
    Weapon,
    Armor,
    Helmet,
    Boots,
    Gloves,
    Shield,
    Ring1,
    Ring2,
    Amulet,
    Belt
}