using Microsoft.Xna.Framework;
using System.Collections.Generic;

namespace FallenEmpire.Client.Entities
{
    public class Skill
    {
        public string Id { get; set; } = "";
        public string Name { get; set; } = "";
        public string Description { get; set; } = "";
        public SkillType Type { get; set; }
        public SkillCategory Category { get; set; }
        public bool IsPassive { get; set; }
        public int Level { get; set; } = 1;
        public int MaxLevel { get; set; } = 5;
        public float ManaCost { get; set; }
        public float Cooldown { get; set; }
        public float Range { get; set; }
        public float Radius { get; set; }
        public DamageData? Damage { get; set; }
        public Dictionary<string, float> Effects { get; set; } = new();
        public string Icon { get; set; } = "";
        
        private float _currentCooldown;
        
        public bool IsOnCooldown => _currentCooldown > 0;
        public float CurrentCooldown => _currentCooldown;
        
        public bool Use(Entity caster, Entity? target)
        {
            if (IsOnCooldown) return false;
            if (caster.CurrentMana < ManaCost) return false;
            
            caster.UseMana(ManaCost);
            _currentCooldown = Cooldown;
            
            ApplyEffects(caster, target);
            return true;
        }
        
        public void Update(float deltaTime)
        {
            if (_currentCooldown > 0)
                _currentCooldown -= deltaTime;
        }
        
        private void ApplyEffects(Entity caster, Entity? target)
        {
            if (target != null && Damage != null)
            {
                float damage = CalculateDamage(caster);
                target.TakeDamage(damage);
            }
            
            foreach (var effect in Effects)
            {
                caster.SetStat(effect.Key, caster.GetStat(effect.Key) + effect.Value);
            }
        }
        
        public float CalculateDamage(Entity caster)
        {
            if (Damage == null) return 0;
            
            float baseDamage = (Damage.Min + Damage.Max) / 2f;
            float spellPower = caster.GetStat("SpellPower");
            float damageMultiplier = 1 + spellPower / 100f;
            
            return baseDamage * damageMultiplier * Level;
        }
        
        public void LevelUp()
        {
            if (Level < MaxLevel)
                Level++;
        }
    }
    
    public enum SkillType
    {
        Attack,
        Spell,
        Buff,
        Debuff,
        Heal,
        Summon,
        Utility
    }
    
    public enum SkillCategory
    {
        Physical,
        Fire,
        Ice,
        Lightning,
        Chaos,
        Holy,
        Nature,
        Void
    }
}
