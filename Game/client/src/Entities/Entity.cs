using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using System.Collections.Generic;
using FallenEmpire.Client.Rendering;

namespace FallenEmpire.Client.Entities
{
    public abstract class Entity
    {
        public int Id { get; set; }
        public string Name { get; set; } = "";
        public Vector2 Position { get; set; }
        public Vector2 Velocity { get; set; }
        public float Rotation { get; set; }
        public float Scale { get; set; } = 1.0f;
        public float Speed { get; set; } = 200f;
        public float CurrentHP { get; set; }
        public float MaxHP { get; set; } = 100f;
        public float CurrentMana { get; set; }
        public float MaxMana { get; set; } = 100f;
        public bool IsDead { get; set; }
        public bool IsVisible { get; set; } = true;
        public bool IsActive { get; set; } = true;
        public int Level { get; set; } = 1;
        public int Experience { get; set; }
        public int Gold { get; set; }
        public float AttackSpeed { get; set; } = 1.0f;
        public Texture2D? Texture { get; set; }
        public Rectangle Bounds => new((int)Position.X, (int)Position.Y, 32, 32);
        public Vector2 Center => new(Position.X + 16, Position.Y + 16);
        
        protected Dictionary<string, float> _stats = new();
        
        public float GetStat(string statName)
        {
            return _stats.TryGetValue(statName, out var value) ? value : 0;
        }
        
        public void SetStat(string statName, float value)
        {
            _stats[statName] = value;
        }
        
        public void AddStat(string statName, float value)
        {
            if (_stats.ContainsKey(statName))
                _stats[statName] += value;
            else
                _stats[statName] = value;
        }
        
        public virtual void Update(GameTime gameTime)
        {
            if (IsDead) return;
            
            float deltaTime = (float)gameTime.ElapsedGameTime.TotalSeconds;
            Position += Velocity * deltaTime;
            
            if (CurrentHP <= 0)
            {
                CurrentHP = 0;
                IsDead = true;
            }
        }
        
        public virtual void Render(SpriteBatch spriteBatch, Camera? camera)
        {
            if (!IsVisible || Texture == null) return;
            
            var screenPos = camera != null ? camera.WorldToScreen(Position) : Position;
            var origin = new Vector2(Texture.Width / 2f, Texture.Height / 2f);
            
            spriteBatch.Draw(Texture, screenPos, null, Color.White, Rotation, origin, Scale, SpriteEffects.None, 0);
        }
        
        public virtual void TakeDamage(float damage)
        {
            CurrentHP -= damage;
            if (CurrentHP < 0) CurrentHP = 0;
        }
        
        public virtual void Heal(float amount)
        {
            CurrentHP += amount;
            if (CurrentHP > MaxHP) CurrentHP = MaxHP;
        }
        
        public virtual void UseMana(float amount)
        {
            CurrentMana -= amount;
            if (CurrentMana < 0) CurrentMana = 0;
        }
        
        public bool IsInRange(Vector2 targetPosition, float range)
        {
            return Vector2.Distance(Position, targetPosition) <= range;
        }
        
        public Vector2 GetDirection(Vector2 target)
        {
            var dir = target - Position;
            if (dir != Vector2.Zero)
                dir.Normalize();
            return dir;
        }
        
        public void MoveTowards(Vector2 target, float deltaTime)
        {
            var direction = GetDirection(target);
            Velocity = direction * Speed;
            Position += Velocity * deltaTime;
        }
        
        public void Stop()
        {
            Velocity = Vector2.Zero;
        }
    }
}
