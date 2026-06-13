using System;
using System.Collections.Generic;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using FallenEmpire.Client.Entities;
using FallenEmpire.Client.Rendering;
using Entity = FallenEmpire.Client.Entities.Entity;

namespace FallenEmpire.Client.Entities.Minions;

public class MinionManager
{
    private Player _owner;
    private List<Minion> _minions;
    private int _maxMinions;

    public List<Minion> Minions => _minions;
    public int MaxMinions => _maxMinions;
    public int ActiveMinions => _minions.Count;

    public MinionManager(Player owner)
    {
        _owner = owner;
        _minions = new List<Minion>();
        UpdateMaxMinions();
    }

    private void UpdateMaxMinions()
    {
        int level = _owner.Level;
        _maxMinions = level switch
        {
            <= 10 => 3,
            <= 20 => 5,
            <= 30 => 7,
            <= 40 => 9,
            <= 50 => 11,
            <= 60 => 13,
            <= 70 => 15,
            <= 80 => 17,
            <= 90 => 20,
            _ => 25
        };
    }

    public bool CanSummonMinion(MinionType type)
    {
        return _minions.Count < _maxMinions;
    }

    public Minion? SummonMinion(MinionType type)
    {
        if (!CanSummonMinion(type))
            return null;

        var minion = CreateMinion(type);
        _minions.Add(minion);
        return minion;
    }

    private Minion CreateMinion(MinionType type)
    {
        return type switch
        {
            MinionType.SkeletonWarrior => new SkeletonWarrior(_owner),
            MinionType.SkeletonAssassin => new SkeletonAssassin(_owner),
            MinionType.SkeletonKnight => new SkeletonKnight(_owner),
            MinionType.SkeletonCleric => new SkeletonCleric(_owner),
            MinionType.SkeletonMage => new SkeletonMage(_owner),
            MinionType.SkeletonArcher => new SkeletonArcher(_owner),
            _ => new SkeletonWarrior(_owner)
        };
    }

    public void DismissMinion(Minion minion)
    {
        _minions.Remove(minion);
    }

    public void UpdateAllMinions(float deltaTime)
    {
        var gameTime = new Microsoft.Xna.Framework.GameTime();
        foreach (var minion in _minions)
        {
            minion.Update(gameTime);
        }
    }

    public void ResurrectAllMinions()
    {
        foreach (var minion in _minions)
        {
            if (!minion.IsAlive)
            {
                minion.Respawn();
            }
        }
    }

    public int GetTotalMinionLevel()
    {
        int total = 0;
        foreach (var minion in _minions)
        {
            total += minion.Level;
        }
        return total;
    }
}

public enum MinionType
{
    SkeletonWarrior = 1,
    SkeletonAssassin = 2,
    SkeletonKnight = 3,
    SkeletonCleric = 4,
    SkeletonMage = 5,
    SkeletonArcher = 6
}

public class Minion : FallenEmpire.Client.Entities.Entity
{
    public Player Owner { get; }
    public MinionType Type { get; set; }
    public new string Name { get; set; } = "Minion";
    public new int Level { get; set; } = 1;
    public long CurrentXP { get; set; }
    public long XPToNextLevel { get; set; } = 100;
    
    public new int MaxHP { get; set; } = 50;
    public new float CurrentHP { get; set; }
    public int Damage { get; set; } = 10;
    public new float AttackSpeed { get; set; } = 1f;
    public float MoveSpeed { get; set; } = 80f;
    public int Armor { get; set; }
    
    public MinionInventory Inventory { get; set; }
    public MinionEquipment Equipment { get; set; }
    public List<MinionSkill> Skills { get; set; } = new();
    public MinionAscendancy? Ascendancy { get; set; }
    
    public bool IsAlive => CurrentHP > 0;
    public MinionState State { get; set; } = MinionState.Idle;
    public FallenEmpire.Client.Entities.Entity? Target { get; set; }
    public float AttackCooldown { get; set; }
    public float RespawnTimer { get; set; }
    
    public MinionState Machine { get; set; }

    protected Minion(Player owner)
    {
        Owner = owner;
        CurrentHP = MaxHP;
        Inventory = new MinionInventory();
        Equipment = new MinionEquipment();
        Level = Math.Max(1, owner.Level - 5);
        CalculateXPToNextLevel();
    }

    public void CalculateXPToNextLevel()
    {
        XPToNextLevel = (long)(100 * Math.Pow(1.5, Level));
    }

    public void AddXP(long xp)
    {
        CurrentXP += xp;
        while (CurrentXP >= XPToNextLevel && Level < Owner.Level)
        {
            CurrentXP -= XPToNextLevel;
            LevelUp();
        }
    }

    private void LevelUp()
    {
        Level++;
        MaxHP += 10;
        Damage += 2;
        Armor += 1;
        CurrentHP = MaxHP;
        CalculateXPToNextLevel();
        
        // Add skill point at certain levels
        if (Level % 5 == 0)
        {
            // Unlock new skill
        }
    }

    public override void Update(Microsoft.Xna.Framework.GameTime gameTime)
    {
        float deltaTime = (float)gameTime.ElapsedGameTime.TotalSeconds;
        
        if (!IsAlive)
        {
            RespawnTimer -= deltaTime;
            if (RespawnTimer <= 0)
                Respawn();
            return;
        }

        AttackCooldown -= deltaTime;
        
        if (Target == null || !Target.IsVisible)
        {
            FindTarget();
        }
        
        if (Target != null)
        {
            float dist = (Target.Position - Position).Length();
            if (dist > 30)
            {
                var dir = Target.Position - Position;
                dir.Normalize();
                Position += dir * MoveSpeed * deltaTime;
                State = MinionState.Moving;
            }
            else if (AttackCooldown <= 0)
            {
                Attack(Target);
            }
        }
        
        UpdateAI(deltaTime);
    }

    private void UpdateAI(float deltaTime)
    {
    }

    private void FindTarget()
    {
    }

    public void Attack(FallenEmpire.Client.Entities.Entity target)
    {
        if (target is Enemy enemy)
        {
            enemy.TakeDamage(Damage);
            AttackCooldown = 1f / AttackSpeed;
        }
    }

    public new void TakeDamage(float damage)
    {
        float mitigation = Armor / (Armor + 100 + Level * 5);
        float actual = damage * (1 - Math.Clamp(mitigation, 0, 0.75f));
        CurrentHP -= actual;
        
        if (CurrentHP <= 0)
            Die();
    }

    public void Die()
    {
        State = MinionState.Dead;
        IsVisible = false;
        RespawnTimer = 30f;
        
        // Lose 10% XP
        long xpLoss = (long)(CurrentXP * 0.1);
        CurrentXP -= xpLoss;
        if (CurrentXP < 0) CurrentXP = 0;
    }

    private static readonly Random _random = new Random();
    
    public void Respawn()
    {
        Position = Owner.Position + new Microsoft.Xna.Framework.Vector2(
            (float)(_random.NextDouble() * 100 - 50),
            (float)(_random.NextDouble() * 100 - 50)
        );
        CurrentHP = MaxHP;
        State = MinionState.Idle;
        IsVisible = true;
    }

    public override void Render(Microsoft.Xna.Framework.Graphics.SpriteBatch spriteBatch, Camera? camera)
    {
        if (!IsVisible) return;
        // Minion drawing logic
    }
}

public class SkeletonWarrior : Minion
{
    public SkeletonWarrior(Player owner) : base(owner)
    {
        Type = MinionType.SkeletonWarrior;
        Name = "Skeleton Warrior";
        MaxHP = 80;
        Damage = 12;
        Armor = 5;
        MoveSpeed = 70;
        AddDefaultSkills();
    }
    
    private void AddDefaultSkills()
    {
        Skills.Add(new MinionSkill { Id = "shield_block", Name = "Shield Block", Level = 1 });
        Skills.Add(new MinionSkill { Id = "power_strike", Name = "Power Strike", Level = 5 });
        Skills.Add(new MinionSkill { Id = "battle_cry", Name = "Battle Cry", Level = 10 });
    }
}

public class SkeletonAssassin : Minion
{
    public SkeletonAssassin(Player owner) : base(owner)
    {
        Type = MinionType.SkeletonAssassin;
        Name = "Skeleton Assassin";
        MaxHP = 40;
        Damage = 20;
        Armor = 2;
        MoveSpeed = 120;
        AttackSpeed = 1.5f;
        AddDefaultSkills();
    }
    
    private void AddDefaultSkills()
    {
        Skills.Add(new MinionSkill { Id = "backstab", Name = "Backstab", Level = 1 });
        Skills.Add(new MinionSkill { Id = "poison_blade", Name = "Poison Blade", Level = 5 });
        Skills.Add(new MinionSkill { Id = "stealth", Name = "Stealth", Level = 10 });
    }
}

public class SkeletonKnight : Minion
{
    public SkeletonKnight(Player owner) : base(owner)
    {
        Type = MinionType.SkeletonKnight;
        Name = "Skeleton Knight";
        MaxHP = 150;
        Damage = 15;
        Armor = 15;
        MoveSpeed = 50;
        AddDefaultSkills();
    }
    
    private void AddDefaultSkills()
    {
        Skills.Add(new MinionSkill { Id = "shield_wall", Name = "Shield Wall", Level = 1 });
        Skills.Add(new MinionSkill { Id = "holy_strike", Name = "Holy Strike", Level = 5 });
        Skills.Add(new MinionSkill { Id = "taunt", Name = "Taunt", Level = 10 });
    }
}

public class SkeletonCleric : Minion
{
    public SkeletonCleric(Player owner) : base(owner)
    {
        Type = MinionType.SkeletonCleric;
        Name = "Skeleton Cleric";
        MaxHP = 50;
        Damage = 8;
        Armor = 3;
        MoveSpeed = 60;
        AddDefaultSkills();
    }
    
    private void AddDefaultSkills()
    {
        Skills.Add(new MinionSkill { Id = "heal", Name = "Heal", Level = 1 });
        Skills.Add(new MinionSkill { Id = "holy_bolt", Name = "Holy Bolt", Level = 5 });
        Skills.Add(new MinionSkill { Id = "group_heal", Name = "Group Heal", Level = 10 });
    }
}

public class SkeletonMage : Minion
{
    public SkeletonMage(Player owner) : base(owner)
    {
        Type = MinionType.SkeletonMage;
        Name = "Skeleton Mage";
        MaxHP = 35;
        Damage = 25;
        Armor = 1;
        MoveSpeed = 55;
        AddDefaultSkills();
    }
    
    private void AddDefaultSkills()
    {
        Skills.Add(new MinionSkill { Id = "magic_missile", Name = "Magic Missile", Level = 1 });
        Skills.Add(new MinionSkill { Id = "fireball", Name = "Fireball", Level = 5 });
        Skills.Add(new MinionSkill { Id = "frost_nova", Name = "Frost Nova", Level = 10 });
    }
}

public class SkeletonArcher : Minion
{
    public SkeletonArcher(Player owner) : base(owner)
    {
        Type = MinionType.SkeletonArcher;
        Name = "Skeleton Archer";
        MaxHP = 45;
        Damage = 18;
        Armor = 2;
        MoveSpeed = 90;
        AddDefaultSkills();
    }
    
    private void AddDefaultSkills()
    {
        Skills.Add(new MinionSkill { Id = "piercing_shot", Name = "Piercing Shot", Level = 1 });
        Skills.Add(new MinionSkill { Id = "multishot", Name = "Multishot", Level = 5 });
        Skills.Add(new MinionSkill { Id = "poison_arrow", Name = "Poison Arrow", Level = 10 });
    }
}

public class MinionInventory
{
    public const int GridSize = 40;
    public Item?[] Grid { get; set; } = new Item[GridSize];
    
    public bool AddItem(Item item)
    {
        for (int i = 0; i < GridSize; i++)
        {
            if (Grid[i] == null)
            {
                Grid[i] = item;
                return true;
            }
        }
        return false;
    }
}

public class MinionEquipment
{
    public Item? Head { get; set; }
    public Item? Body { get; set; }
    public Item? MainHand { get; set; }
    public Item? OffHand { get; set; }
    public Item? Boots { get; set; }
    public Item? Ring1 { get; set; }
    public Item? Ring2 { get; set; }
    public Item? Amulet { get; set; }
}

public class MinionSkill
{
    public string Id { get; set; } = "";
    public string Name { get; set; } = "";
    public int Level { get; set; }
    public float Cooldown { get; set; }
    public float Range { get; set; }
    public int Damage { get; set; }
    public string Description { get; set; } = "";
}

public class MinionAscendancy
{
    public string Id { get; set; } = "";
    public string Name { get; set; } = "";
    public List<MinionAscendancyNode> Nodes { get; set; } = new();
}

public class MinionAscendancyNode
{
    public string Id { get; set; } = "";
    public string Name { get; set; } = "";
    public Dictionary<string, float> Stats { get; set; } = new();
    public bool IsKeystone { get; set; }
}

public enum MinionState
{
    Idle,
    Moving,
    Attacking,
    Dead
}

public class Item
{
    public string Id { get; set; } = "";
    public string Name { get; set; } = "";
}