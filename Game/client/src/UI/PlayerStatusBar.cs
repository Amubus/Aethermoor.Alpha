using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Microsoft.Xna.Framework.Content;
using Microsoft.Xna.Framework.Input;
using GameData = FallenEmpire.Client.GameData;
using FallenEmpire.Client.Core;

namespace FallenEmpire.Client.UI
{
    public class PlayerStatusBar : IScreen
    {
        private bool _isVisible = true;
        private Vector2 _position = new(200, 540);
        private Vector2 _size = new(400, 50);
        private SpriteFont? _font;

        public string Name => "PlayerStatusBar";
        public bool IsModal => false;
        public bool IsVisible { get => _isVisible; set => _isVisible = value; }
        public int ZIndex => 4;

        public void Initialize(ContentManager content, SpriteBatch spriteBatch)
        {
            _font = SafeContentLoader.LoadFontSafe(content, "Fonts/Body");
        }

        public void Show() => _isVisible = true;
        public void Hide() => _isVisible = false;
        public void Toggle() => _isVisible = !_isVisible;
        public void OnShow() { }
        public void OnHide() { }

        public void HandleInput() { }
        public void Update(float deltaTime) { }

        public void Draw(float deltaTime)
        {
            if (!_isVisible) return;

            var coreGame = FallenEmpire.Client.Core.Game.Instance;
            var sb = coreGame?.SpriteBatch;
            var sm = coreGame?.ScreenManager;
            if (sb == null || sm == null || _font == null) return;

            var player = FallenEmpire.Client.Entities.PlayerController.Instance?.Player;
            if (player == null) return;

            var barWidth = 300;
            var barHeight = 20;
            var barX = _position.X;
            var barY = _position.Y;

            sb.Draw(sm.PixelTexture, new Rectangle((int)barX, (int)barY, barWidth, barHeight), new Color(40, 10, 10));
            var hpPercent = player.Health / player.MaxHealth;
            var hpWidth = (int)(barWidth * hpPercent);
            sb.Draw(sm.PixelTexture, new Rectangle((int)barX, (int)barY, hpWidth, barHeight), Color.Red);

            var hpText = $"HP: {player.Health:F0}/{player.MaxHealth:F0}";
            var hpTextSize = _font!.MeasureString(hpText);
            sb.DrawStringSafe(_font, hpText, new Vector2(barX + barWidth / 2 - hpTextSize.X / 2, barY + 3), Color.White);

            var manaBarY = barY + barHeight + 4;
            sb.Draw(sm.PixelTexture, new Rectangle((int)barX, (int)manaBarY, barWidth, 15), new Color(10, 10, 50));
            var manaPercent = player.Mana / player.MaxMana;
            var manaWidth = (int)(barWidth * manaPercent);
            sb.Draw(sm.PixelTexture, new Rectangle((int)barX, (int)manaBarY, manaWidth, 15), Color.Blue);

            var manaText = $"MP: {player.Mana:F0}/{player.MaxMana:F0}";
            var manaTextSize = _font!.MeasureString(manaText);
            sb.DrawStringSafe(_font, manaText, new Vector2(barX + barWidth / 2 - manaTextSize.X / 2, manaBarY), Color.White);

            var xpBarY = manaBarY + 18;
            var xpForLevel = GetXPForNextLevel(player.Level);
            sb.Draw(sm.PixelTexture, new Rectangle((int)barX, (int)xpBarY, barWidth, 10), new Color(40, 40, 10));
            var xpPercent = xpForLevel > 0 ? (float)player.Experience / xpForLevel : 0;
            var xpWidth = (int)(barWidth * xpPercent);
            sb.Draw(sm.PixelTexture, new Rectangle((int)barX, (int)xpBarY, xpWidth, 10), Color.Yellow);

            var levelText = $"Lv.{player.Level} {player.CharacterClass}";
            sb.DrawStringSafe(_font, levelText, new Vector2(barX + barWidth + 10, barY), Color.Gold);

            var nameText = player.Name;
            sb.DrawStringSafe(_font, nameText, new Vector2(barX + barWidth + 10, barY + 20), Color.White);
        }

        private int GetXPForNextLevel(int level)
        {
            return level * level * 100;
        }
    }
}