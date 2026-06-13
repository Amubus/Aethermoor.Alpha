using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using System.Collections.Generic;
using FallenEmpire.Client.Entities.Components;

namespace FallenEmpire.Client.Entities
{
    public class Enemy : Entity
    {
        public string EnemyType { get; set; } = "";
        public EnemyCategory Category { get; set; }
        public float ExperienceReward { get; set; }
        public int GoldReward { get; set; }
        public List<DropTableEntry> DropTable { get; set; } = new();
        
        private AIComponent? _ai;
        private float _attackCooldown;
        
        public Enemy()
        {
            Id = 0;
            Name = "Enemy";
            MaxHP = 50;
            CurrentHP = MaxHP;
        }
        
        public void SetAI(AIComponent ai)
        {
            _ai = ai;
            _ai.Owner = this;
        }
        
        public override void Update(GameTime gameTime)
        {
            base.Update(gameTime);
            
            float deltaTime = (float)gameTime.ElapsedGameTime.TotalSeconds;
            _ai?.Update(deltaTime);
            
            if (_attackCooldown > 0)
                _attackCooldown -= deltaTime;
        }
        
        public bool CanAttack()
        {
            return _attackCooldown <= 0;
        }
        
        public void Attack(Entity target)
        {
            if (!CanAttack()) return;
            
            _attackCooldown = 1.0f / AttackSpeed;
            
            float damage = CalculateDamage();
            target.TakeDamage(damage);
        }
        
        public float CalculateDamage()
        {
            float baseDamage = 10 + Level * 2;
            return baseDamage;
        }
        
        public override void TakeDamage(float damage)
        {
            base.TakeDamage(damage);
        }
    }
    
    public enum EnemyCategory
    {
        Normal,
        Elite,
        Rare,
        Boss,
        Minion,
        Totem,
        Trap
    }
    
    public class DropTableEntry
    {
        public string ItemId { get; set; } = "";
        public float DropChance { get; set; }
        public int MinQuantity { get; set; } = 1;
        public int MaxQuantity { get; set; } = 1;
    }
}
