using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Microsoft.Xna.Framework.Content;
using Microsoft.Xna.Framework.Input;
using System.Collections.Generic;
using System.Linq;
using CoreGame = FallenEmpire.Client.Core.Game;
using FallenEmpire.Client.Core;

namespace FallenEmpire.Client.UI
{
    public class BuffDebuffScreen : IScreen
    {
        private bool _isVisible = true;
        private Vector2 _position = new(10, 200);
        private SpriteFont? _font;
        private List<BuffInstance> _buffs = new();
        private List<BuffInstance> _debuffs = new();

        public string Name => "BuffDebuff";
        public bool IsModal => false;
        public bool IsVisible { get => _isVisible; set => _isVisible = value; }
        public int ZIndex => 7;

        public void Initialize(ContentManager content, SpriteBatch spriteBatch)
        {
            _font = SafeContentLoader.LoadFontSafe(content, "Fonts/Body");
        }

        public void Show() => _isVisible = true;
        public void Hide() => _isVisible = false;
        public void Toggle() => _isVisible = !_isVisible;
        public void OnShow() { }
        public void OnHide() { }

        public void HandleInput()
        {
            var keyboard = Keyboard.GetState();
            if (keyboard.IsKeyDown(Keys.B) && !_awaitingKeyReleaseB)
            {
                _awaitingKeyReleaseB = true;
                Toggle();
            }
            else if (!keyboard.IsKeyDown(Keys.B))
            {
                _awaitingKeyReleaseB = false;
            }
        }

        private bool _awaitingKeyReleaseB;

        public void AddBuff(string id, string name, float duration, BuffType type)
        {
            var buff = new BuffInstance
            {
                Id = id,
                Name = name,
                Duration = duration,
                Remaining = duration,
                Type = type
            };

            if (type == BuffType.Buff)
                _buffs.Add(buff);
            else
                _debuffs.Add(buff);
        }

        public void RemoveBuff(string id)
        {
            _buffs.RemoveAll(b => b.Id == id);
            _debuffs.RemoveAll(b => b.Id == id);
        }

        public void ClearAll()
        {
            _buffs.Clear();
            _debuffs.Clear();
        }

        public void Update(float deltaTime)
        {
            foreach (var buff in _buffs.ToList())
            {
                buff.Remaining -= deltaTime;
                if (buff.Remaining <= 0)
                    _buffs.Remove(buff);
            }

            foreach (var debuff in _debuffs.ToList())
            {
                debuff.Remaining -= deltaTime;
                if (debuff.Remaining <= 0)
                    _debuffs.Remove(debuff);
            }
        }

        public void Draw(float deltaTime)
        {
            if (!_isVisible) return;

            var sm = CoreGame.Instance?.ScreenManager;
            var sb = CoreGame.Instance?.SpriteBatch;
            if (sb == null || sm == null || _font == null) return;

            var drawY = _position.Y;

            if (_buffs.Count > 0)
            {
                sb.DrawStringSafe(_font, "Buffs:", new Vector2(_position.X, drawY), Color.Lime);
                drawY += 18;

                foreach (var buff in _buffs.Take(8))
                {
                    DrawBuffIcon(sb, sm, buff, drawY);
                    drawY += 28;
                }
            }

            if (_debuffs.Count > 0)
            {
                drawY += 5;
                sb.DrawStringSafe(_font, "Debuffs:", new Vector2(_position.X, drawY), Color.Red);
                drawY += 18;

                foreach (var debuff in _debuffs.Take(8))
                {
                    DrawBuffIcon(sb, sm, debuff, drawY);
                    drawY += 28;
                }
            }
        }

        private void DrawBuffIcon(SpriteBatch sb, ScreenManager sm, BuffInstance buff, float y)
        {
            var size = 24;
            var color = buff.Type == BuffType.Buff ? Color.Green : Color.DarkRed;
            
            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)y, size, size), new Color(30, 30, 40));
            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)y, size, 3), color);

            var name = buff.Name.Length > 8 ? buff.Name[..8] : buff.Name;
            sb.DrawStringSafe(_font, name, new Vector2(_position.X + size + 5, y), Color.White);

            var timeText = $"{buff.Remaining:F0}s";
            sb.DrawStringSafe(_font, timeText, new Vector2(_position.X + size + 5, y + 12), Color.Gray);

            var percent = buff.Remaining / buff.Duration;
            var barWidth = (int)(50 * percent);
            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X + size + 60, (int)y + 5, 50, 8), new Color(40, 40, 50));
            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X + size + 60, (int)y + 5, barWidth, 8), color);
        }
    }

    public class BuffInstance
    {
        public string Id { get; set; } = "";
        public string Name { get; set; } = "";
        public float Duration { get; set; }
        public float Remaining { get; set; }
        public BuffType Type { get; set; }
    }

    public enum BuffType
    {
        Buff,
        Debuff
    }
}