using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Microsoft.Xna.Framework.Content;
using Microsoft.Xna.Framework.Input;
using System.Collections.Generic;
using System.Linq;
using GameData = FallenEmpire.Client.GameData;
using FallenEmpire.Client.Core;

namespace FallenEmpire.Client.UI
{
    public class QuestTracker : IScreen
    {
        private bool _isVisible = true;
        private Vector2 _position = new(570, 10);
        private Vector2 _size = new(220, 200);
        private SpriteFont? _titleFont;
        private SpriteFont? _bodyFont;
        private int _maxDisplayedQuests = 5;

        public string Name => "QuestTracker";
        public bool IsModal => false;
        public bool IsVisible { get => _isVisible; set => _isVisible = value; }
        public int ZIndex => 6;

        public void Initialize(ContentManager content, SpriteBatch spriteBatch)
        {
            _titleFont = SafeContentLoader.LoadFontSafe(content, "Fonts/Header");
            _bodyFont = SafeContentLoader.LoadFontSafe(content, "Fonts/Body");
        }

        public void Show() => _isVisible = true;
        public void Hide() => _isVisible = false;
        public void Toggle() => _isVisible = !_isVisible;
        public void OnShow() { }
        public void OnHide() { }

        public void HandleInput()
        {
            var keyboard = Keyboard.GetState();
            if (keyboard.IsKeyDown(Keys.J) && !_awaitingKeyReleaseJ)
            {
                _awaitingKeyReleaseJ = true;
                Toggle();
            }
            else if (!keyboard.IsKeyDown(Keys.J))
            {
                _awaitingKeyReleaseJ = false;
            }
        }

        private bool _awaitingKeyReleaseJ;

        public void Update(float deltaTime) { }

        public void Draw(float deltaTime)
        {
            if (!_isVisible) return;

            var coreGame = FallenEmpire.Client.Core.Game.Instance;
            var sb = coreGame?.SpriteBatch;
            var sm = coreGame?.ScreenManager;
            if (sb == null || sm == null || _titleFont == null || _bodyFont == null) return;

            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)_position.Y,
                (int)_size.X, (int)_size.Y), new Color(20, 20, 30, 200));

            sb.DrawStringSafe(_titleFont, "Quests", new Vector2(_position.X + 10, _position.Y + 8), Color.Gold);

            var activeQuests = GameData.QuestManager.Instance.ActiveQuests;
            var displayY = _position.Y + 35;

            var questsToShow = activeQuests.Take(_maxDisplayedQuests);
            foreach (var quest in questsToShow)
            {
                var progress = quest.CurrentProgress;
                var target = quest.TargetCount;
                var percent = target > 0 ? (float)progress / target : 0f;

                sb.DrawStringSafe(_bodyFont, quest.Name, new Vector2(_position.X + 10, displayY), Color.White);
                displayY += 18;

                sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X + 10, (int)displayY, (int)_size.X - 20, 8), new Color(40, 40, 50));
                sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X + 10, (int)displayY, (int)((_size.X - 20) * percent), 8), GetProgressColor(percent));

                sb.DrawStringSafe(_bodyFont, $"{progress}/{target}", new Vector2(_position.X + _size.X - 45, displayY - 2), Color.Gray);
                displayY += 28;
            }

            if (!activeQuests.Any())
            {
                sb.DrawStringSafe(_bodyFont, "No active quests", new Vector2(_position.X + 10, displayY), Color.DarkGray);
            }
        }

        private Color GetProgressColor(float percent)
        {
            if (percent >= 1f) return Color.Green;
            if (percent >= 0.5f) return Color.Yellow;
            return Color.Red;
        }
    }
}