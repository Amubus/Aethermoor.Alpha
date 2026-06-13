using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using System.Collections.Generic;
using FallenEmpire.Client.Entities.Minions;

namespace FallenEmpire.Client.Entities
{
    public class Player : Entity
    {
        public string CharacterClass { get; set; } = "Warrior";
        public CharacterClassData? ClassData { get; set; }
        public InventorySystem Inventory { get; set; } = new();
        public List<Skill> ActiveSkills { get; set; } = new();
        public List<Skill> PassiveSkills { get; set; } = new();
        public AscendancyData? Ascendancy { get; set; }
        public Attributes Attributes { get; set; } = new();
        public EntityStats Stats { get; set; } = new();
        public MinionManager? MinionManager { get; set; }
        public string CurrentZone { get; set; } = "";
        public string CurrentBiome { get; set; } = "";
        public int SkillPoints { get; set; }
        public int PassiveSkillPoints { get; set; }
        public int AttributePoints { get; set; }
        public float WalkSpeed { get; set; } = 200f;
        public float RunSpeed { get; set; } = 400f;
        public bool IsRunning { get; set; }
        public Vector2 SpawnPosition { get; set; }
        
        private List<StatusEffect> _activeEffects = new();
        
        public Player()
        {
            Id = 1;
            Name = "Player";
            MaxHP = 100;
            MaxMana = 50;
            CurrentHP = MaxHP;
            CurrentMana = MaxMana;
            Speed = WalkSpeed;
        }
        
        public override void Update(GameTime gameTime)
        {
            base.Update(gameTime);
            
            Speed = IsRunning ? RunSpeed : WalkSpeed;
            
            foreach (var minion in GetMinions())
            {
                minion.Update(gameTime);
            }
            
            foreach (var effect in _activeEffects.ToArray())
            {
                effect.Update(gameTime);
                if (effect.IsExpired)
                {
                    _activeEffects.Remove(effect);
                }
            }
        }
        
        public void GainExperience(int amount)
        {
            Experience += amount;
            int expToNextLevel = GetExpForNextLevel();
            
            while (Experience >= expToNextLevel)
            {
                Experience -= expToNextLevel;
                LevelUp();
                expToNextLevel = GetExpForNextLevel();
            }
        }
        
        public void LevelUp()
        {
            Level++;
            SkillPoints += 3;
            PassiveSkillPoints += 2;
            AttributePoints += 5;
            
            MaxHP = 100 + (Level - 1) * 20 + Attributes.Vitality * 5;
            MaxMana = 50 + (Level - 1) * 10 + Attributes.Wisdom * 3;
            
            CurrentHP = MaxHP;
            CurrentMana = MaxMana;
        }
        
        public int GetExpForNextLevel()
        {
            return (int)(100 * System.Math.Pow(1.5, Level - 1));
        }
        
        public bool UseSkill(int skillIndex, Entity? target)
        {
            if (skillIndex < 0 || skillIndex >= ActiveSkills.Count)
                return false;
            
            var skill = ActiveSkills[skillIndex];
            return skill.Use(this, target);
        }
        
        public void AddSkill(Skill skill)
        {
            if (skill.IsPassive)
                PassiveSkills.Add(skill);
            else
                ActiveSkills.Add(skill);
        }
        
        public List<Minion> GetMinions()
        {
            return MinionManager?.Minions ?? new List<Minion>();
        }
        
        public float GetCriticalChance() => 5f + Attributes.Dexterity * 0.1f;
        public float GetCriticalDamage() => 1.5f + Attributes.Dexterity * 0.01f;
        public float GetAttackSpeed() => 1f + Attributes.Dexterity * 0.02f;
        public float GetCastSpeed() => 1f + Attributes.Intelligence * 0.02f;
        public float GetDodgeChance() => Attributes.Dexterity * 0.2f;
        public float GetBlockChance() => Attributes.Strength * 0.1f;
        
        public void Respawn()
        {
            IsDead = false;
            CurrentHP = MaxHP;
            CurrentMana = MaxMana;
            Position = SpawnPosition;
        }
    }
    
    public class InventorySystem
    {
        public List<Item> Items { get; set; } = new();
        public const int MaxSlots = 36;
        public int Gold { get; set; }
        
        public bool AddItem(Item item)
        {
            if (Items.Count < MaxSlots)
            {
                Items.Add(item);
                return true;
            }
            return false;
        }
        
        public bool RemoveItem(int slot)
        {
            if (slot >= 0 && slot < Items.Count)
            {
                Items.RemoveAt(slot);
                return true;
            }
            return false;
        }
        
        public Item? GetItem(int slot)
        {
            if (slot >= 0 && slot < Items.Count)
                return Items[slot];
            return null;
        }
    }
    
    public class Attributes
    {
        public int Strength { get; set; } = 10;
        public int Dexterity { get; set; } = 10;
        public int Intelligence { get; set; } = 10;
        public int Vitality { get; set; } = 10;
        public int Wisdom { get; set; } = 10;
        
        public int StrengthBonus { get; set; }
        public int DexterityBonus { get; set; }
        public int IntelligenceBonus { get; set; }
        public int VitalityBonus { get; set; }
        public int WisdomBonus { get; set; }
    }
    
    public class EntityStats
    {
        public float Health { get; set; } = 100;
        public float MaxHealth { get; set; } = 100;
        public float Mana { get; set; } = 50;
        public float MaxMana { get; set; } = 50;
        public float Stamina { get; set; } = 100;
        public float MaxStamina { get; set; } = 100;
        public float AttackSpeed { get; set; } = 1.0f;
        public float CastSpeed { get; set; } = 1.0f;
        public float MovementSpeed { get; set; } = 200f;
        public float CriticalChance { get; set; } = 5f;
        public float CriticalDamage { get; set; } = 1.5f;
        public float BlockChance { get; set; } = 5f;
        public float DodgeChance { get; set; } = 5f;
    }
    
    public class CharacterClassData
    {
        public string Id { get; set; } = "";
        public string Name { get; set; } = "";
        public string Description { get; set; } = "";
        public PrimaryAttribute PrimaryAttribute { get; set; }
        public List<string> ActiveSkillIds { get; set; } = new();
        public List<string> PassiveSkillIds { get; set; } = new();
    }
    
    public enum PrimaryAttribute
    {
        Strength,
        Dexterity,
        Intelligence,
        Vitality,
        Wisdom
    }
    
    public class AscendancyData
    {
        public string Id { get; set; } = "";
        public string Name { get; set; } = "";
        public string Description { get; set; } = "";
        public List<string> PassiveSkillIds { get; set; } = new();
    }
    
    public class StatusEffect
    {
        public string Name { get; set; } = "";
        public float Duration { get; set; }
        public float RemainingTime { get; set; }
        public float DamagePerSecond { get; set; }
        public float HealPerSecond { get; set; }
        public float SpeedModifier { get; set; } = 1f;
        public Dictionary<string, float> StatModifiers { get; set; } = new();
        
        public bool IsExpired => RemainingTime <= 0;
        
        public void Update(GameTime gameTime)
        {
            RemainingTime -= (float)gameTime.ElapsedGameTime.TotalSeconds;
        }
    }
}
