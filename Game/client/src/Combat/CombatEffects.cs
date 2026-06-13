using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using System.Collections.Generic;
using FallenEmpire.Client.Core;
using FallenEmpire.Client.Rendering;
using CoreGame = FallenEmpire.Client.Core.Game;

namespace FallenEmpire.Client.Combat;

public class DamageNumber
{
    public Vector2 Position { get; set; }
    public float Damage { get; set; }
    public Color Color { get; set; }
    public float LifeTime { get; set; } = 1f;
    public bool IsHealing { get; set; }
    public bool IsCritical { get; set; }
}

public class CombatEffects
{
    private static CombatEffects? _instance;
    public static CombatEffects Instance => _instance ??= new CombatEffects();

    private List<DamageNumber> _damageNumbers = new();
    private List<HitEffect> _hitEffects = new();

    private CombatEffects() { }

    public void Update(float deltaTime)
    {
        for (int i = _damageNumbers.Count - 1; i >= 0; i--)
        {
            _damageNumbers[i].LifeTime -= deltaTime;
            var pos = _damageNumbers[i].Position;
            pos.Y -= 30 * deltaTime;
            _damageNumbers[i].Position = pos;
            
            if (_damageNumbers[i].LifeTime <= 0)
            {
                _damageNumbers.RemoveAt(i);
            }
        }

        for (int i = _hitEffects.Count - 1; i >= 0; i--)
        {
            _hitEffects[i].LifeTime -= deltaTime;
            
            if (_hitEffects[i].LifeTime <= 0)
            {
                _hitEffects.RemoveAt(i);
            }
        }
    }

    public void AddDamageNumber(Vector2 position, float damage, bool isCritical = false)
    {
        _damageNumbers.Add(new DamageNumber
        {
            Position = position,
            Damage = damage,
            Color = isCritical ? Color.Yellow : Color.Red,
            LifeTime = 1f,
            IsCritical = isCritical
        });
    }

    public void AddHealNumber(Vector2 position, float healAmount)
    {
        _damageNumbers.Add(new DamageNumber
        {
            Position = position,
            Damage = healAmount,
            Color = Color.Green,
            LifeTime = 1f,
            IsHealing = true
        });
    }

    public void AddHitEffect(Vector2 position)
    {
        _hitEffects.Add(new HitEffect
        {
            Position = position,
            LifeTime = 0.2f
        });
    }

    public void Render(SpriteBatch spriteBatch, Camera camera)
    {
        var screenWidth = CoreGame.Instance.GraphicsDevice.Viewport.Width;
        var screenHeight = CoreGame.Instance.GraphicsDevice.Viewport.Height;
        var pixel = CoreGame.Instance.ScreenManager?.PixelTexture;
        var bodyFont = CoreGame.Instance.ScreenManager?.BodyFont;
        
        if (pixel == null || bodyFont == null) return;

        foreach (var effect in _hitEffects)
        {
            var screenX = effect.Position.X - camera.Position.X + screenWidth / 2;
            var screenY = effect.Position.Y - camera.Position.Y + screenHeight / 2;
            
            var scale = 1f - effect.LifeTime;
            var size = (int)(30 * scale);
            var ix = (int)screenX;
            var iy = (int)screenY;
            
            spriteBatch.Draw(pixel, new Rectangle(ix - size / 2, iy - size / 2, size, size), 
                new Color((byte)255, (byte)255, (byte)255, (byte)(150 * scale)));
        }

        foreach (var number in _damageNumbers)
        {
            var screenX = number.Position.X - camera.Position.X + screenWidth / 2;
            var screenY = number.Position.Y - camera.Position.Y + screenHeight / 2;
            
            var scale = 1f + (1f - number.LifeTime) * 0.3f;
            var alpha = number.LifeTime;
            
            var color = new Color(number.Color.R, number.Color.G, number.Color.B, (byte)(255 * alpha));
            var text = number.IsHealing ? $"+{number.Damage:F0}" : $"-{number.Damage:F0}";
            
            var offset = number.IsCritical ? -2 : 0;
            
            if (number.IsCritical)
            {
                spriteBatch.DrawString(bodyFont, text, 
                    new Vector2(screenX + offset - 1, screenY + offset - 1), Color.Black);
                spriteBatch.DrawString(bodyFont, text, 
                    new Vector2(screenX + offset + 1, screenY + offset - 1), Color.Black);
                spriteBatch.DrawString(bodyFont, text, 
                    new Vector2(screenX + offset - 1, screenY + offset + 1), Color.Black);
                spriteBatch.DrawString(bodyFont, text, 
                    new Vector2(screenX + offset + 1, screenY + offset + 1), Color.Black);
            }
            
            spriteBatch.DrawString(bodyFont, text, new Vector2(screenX + offset, screenY + offset), color);
        }
    }

    public void Clear()
    {
        _damageNumbers.Clear();
        _hitEffects.Clear();
    }
}

public class HitEffect
{
    public Vector2 Position { get; set; }
    public float LifeTime { get; set; }
}