using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Microsoft.Xna.Framework.Content;
using Microsoft.Xna.Framework.Input;
using System.Collections.Generic;
using System.Linq;
using GameData = FallenEmpire.Client.GameData;
using ZoneManager = FallenEmpire.Client.World.GameZoneManager;
using FallenEmpire.Client.Core;

namespace FallenEmpire.Client.UI
{
    public class Minimap : IScreen
    {
        private bool _isVisible = true;
        private Vector2 _position = new(10, 10);
        private Vector2 _size = new(150, 150);
        private SpriteFont? _font;
        private Texture2D? _mapTexture;
        private GraphicsDevice? _graphicsDevice;

        public string Name => "Minimap";
        public bool IsModal => false;
        public bool IsVisible { get => _isVisible; set => _isVisible = value; }
        public int ZIndex => 5;

        public void Initialize(ContentManager content, SpriteBatch spriteBatch)
        {
            _font = SafeContentLoader.LoadFontSafe(content, "Fonts/Body");
            _graphicsDevice = FallenEmpire.Client.Core.Game.Instance?.GraphicsDevice;
        }

        public void Show() => _isVisible = true;
        public void Hide() => _isVisible = false;
        public void Toggle() => _isVisible = !_isVisible;
        public void OnShow() { }
        public void OnHide() { }

        public void HandleInput()
        {
            var keyboard = Keyboard.GetState();
            if (keyboard.IsKeyDown(Keys.M) && !_awaitingKeyReleaseM)
            {
                _awaitingKeyReleaseM = true;
                Toggle();
            }
            else if (!keyboard.IsKeyDown(Keys.M))
            {
                _awaitingKeyReleaseM = false;
            }
        }

        private bool _awaitingKeyReleaseM;

        public void Update(float deltaTime) { }

        public void Draw(float deltaTime)
        {
            if (!_isVisible) return;

            var coreGame = FallenEmpire.Client.Core.Game.Instance;
            var sb = coreGame?.SpriteBatch;
            var sm = coreGame?.ScreenManager;
            if (sb == null || sm == null || _font == null || _graphicsDevice == null) return;

            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)_position.Y,
                (int)_size.X, (int)_size.Y), new Color(20, 20, 30, 200));
            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)_position.Y,
                (int)_size.X, 2), new Color(140, 120, 80));
            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)_position.Y + (int)_size.Y - 2,
                (int)_size.X, 2), new Color(140, 120, 80));
            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)_position.Y,
                2, (int)_size.Y), new Color(140, 120, 80));
            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X + (int)_size.X - 2, (int)_position.Y,
                2, (int)_size.Y), new Color(140, 120, 80));

            DrawZoneName();
            DrawPlayerDot(sb, sm);
            DrawEnemyDots(sb, sm);
            DrawNPCDots(sb, sm);
        }

        private void DrawZoneName()
        {
            if (_font == null) return;
            var zoneId = "verdant_grove";
            var zoneName = zoneId.Replace("_", " ").ToUpper();
            FallenEmpire.Client.Core.Game.Instance?.SpriteBatch?.DrawStringSafe(_font!, zoneName, new Vector2(_position.X + 5, _position.Y + 5), Color.Gold);
        }

        private void DrawPlayerDot(SpriteBatch sb, ScreenManager sm)
        {
            var player = FallenEmpire.Client.Entities.PlayerController.Instance;
            if (player == null) return;

            var zoneId = "verdant_grove";
            var zone = ZoneManager.Instance.GetZone(zoneId);
            if (zone == null) return;

            var relX = (player.Position.X - 50) / (zone.Bounds.Width - 100);
            var relY = (player.Position.Y - 50) / (zone.Bounds.Height - 100);

            relX = MathHelper.Clamp(relX, 0, 1);
            relY = MathHelper.Clamp(relY, 0, 1);

            var dotX = _position.X + 10 + relX * (_size.X - 20);
            var dotY = _position.Y + 30 + relY * (_size.Y - 40);

            sb.Draw(sm.PixelTexture, new Rectangle((int)dotX - 3, (int)dotY - 3, 6, 6), Color.Green);
        }

        private void DrawEnemyDots(SpriteBatch sb, ScreenManager sm)
        {
            var player = FallenEmpire.Client.Entities.PlayerController.Instance;
            if (player == null) return;

            var zoneId = "verdant_grove";
            var zone = ZoneManager.Instance.GetZone(zoneId);
            if (zone == null) return;

            var enemies = FallenEmpire.Client.World.EnemyManager.Instance.Enemies;
            foreach (var enemy in enemies)
            {
                var relX = (enemy.Position.X - 50) / (zone.Bounds.Width - 100);
                var relY = (enemy.Position.Y - 50) / (zone.Bounds.Height - 100);

                if (relX < 0 || relX > 1 || relY < 0 || relY > 1) continue;

                var dotX = _position.X + 10 + relX * (_size.X - 20);
                var dotY = _position.Y + 30 + relY * (_size.Y - 40);

                sb.Draw(sm.PixelTexture, new Rectangle((int)dotX - 2, (int)dotY - 2, 4, 4), Color.Red);
            }
        }

        private void DrawNPCDots(SpriteBatch sb, ScreenManager sm)
        {
            var zoneId = "verdant_grove";
            var zone = ZoneManager.Instance.GetZone(zoneId);
            if (zone == null) return;

            var npcs = GameData.NPCManager.Instance.GetNPCsInZone(zoneId);
            foreach (var npc in npcs)
            {
                var relX = (npc.Position.X - 50) / (zone.Bounds.Width - 100);
                var relY = (npc.Position.Y - 50) / (zone.Bounds.Height - 100);

                if (relX < 0 || relX > 1 || relY < 0 || relY > 1) continue;

                var dotX = _position.X + 10 + relX * (_size.X - 20);
                var dotY = _position.Y + 30 + relY * (_size.Y - 40);

                var dotColor = npc.Type switch
                {
                    "vendor" => Color.Cyan,
                    "quest_giver" => Color.Yellow,
                    "smith" => Color.Orange,
                    "trainer" => Color.Lime,
                    "enchanter" => Color.Magenta,
                    "banker" => Color.Gold,
                    _ => Color.White
                };

                sb.Draw(sm.PixelTexture, new Rectangle((int)dotX - 2, (int)dotY - 2, 4, 4), dotColor);
            }
        }
    }
}