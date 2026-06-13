using System;
using System.Collections.Generic;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Microsoft.Xna.Framework.Content;
using FallenEmpire.Client.Core;

namespace FallenEmpire.Client.UI.Screens
{
    public class QuestLogScreen : IScreen
    {
        private bool _isVisible;
        private Vector2 _position = new(100, 80);
        private Vector2 _size = new(350, 450);
        private SpriteFont? _titleFont;
        private SpriteFont? _bodyFont;
        private int _selectedQuestIndex;
        private List<string> _questDetails = new();

        public string Name => "QuestLog";
        public bool IsModal => false;
        public bool IsVisible { get => _isVisible; set => _isVisible = value; }
        public int ZIndex => 15;

        public void Initialize(ContentManager content, SpriteBatch spriteBatch)
        {
            _titleFont = SafeContentLoader.LoadFontSafe(content, "Fonts/Title");
            _bodyFont = SafeContentLoader.LoadFontSafe(content, "Fonts/Body");
        }

        public void Show() => _isVisible = true;
        public void Hide() => _isVisible = false;
        public void Toggle() => _isVisible = !_isVisible;
        public void OnShow() { }
        public void OnHide() { }

        public void HandleInput()
        {
            var keyboard = Microsoft.Xna.Framework.Input.Keyboard.GetState();
            
            if (keyboard.IsKeyDown(Microsoft.Xna.Framework.Input.Keys.Up))
            {
                if (_selectedQuestIndex > 0) _selectedQuestIndex--;
            }
            else if (keyboard.IsKeyDown(Microsoft.Xna.Framework.Input.Keys.Down))
            {
                var maxIndex = GameData.QuestManager.Instance.ActiveQuests.Count - 1;
                if (_selectedQuestIndex < maxIndex) _selectedQuestIndex++;
            }
            else if (keyboard.IsKeyDown(Microsoft.Xna.Framework.Input.Keys.Q) && _isVisible == false)
            {
                Toggle();
            }
        }

        public void Update(float deltaTime)
        {
            UpdateQuestDetails();
        }

        private void UpdateQuestDetails()
        {
            _questDetails.Clear();
            var quests = GameData.QuestManager.Instance.ActiveQuests;
            
            foreach (var quest in quests)
            {
                var progress = $"[{quest.CurrentProgress}/{quest.TargetCount}]";
                _questDetails.Add($"{quest.Name} {progress}");
            }
        }

        public void Draw(float deltaTime)
        {
            if (!_isVisible) return;

            var sm = FallenEmpire.Client.Core.Game.Instance?.ScreenManager;
            var sb = FallenEmpire.Client.Core.Game.Instance?.SpriteBatch;
            if (sm == null || sb == null || _titleFont == null || _bodyFont == null) return;

            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)_position.Y, 
                (int)_size.X, (int)_size.Y), new Color(20, 20, 30, 240));

            sb.DrawStringSafe(_titleFont, "Quest Log", new Vector2(_position.X + 20, _position.Y + 10), Color.Gold);

            var quests = GameData.QuestManager.Instance.ActiveQuests;
            var activeY = _position.Y + 50;
            var completedY = _position.Y + 250;

            sb.DrawStringSafe(_bodyFont, "Active Quests:", new Vector2(_position.X + 20, activeY), Color.White);
            activeY += 25;

            for (int i = 0; i < quests.Count; i++)
            {
                var quest = quests[i];
                var isSelected = i == _selectedQuestIndex;
                var color = isSelected ? Color.Yellow : Color.Gray;
                
                var progress = $"[{quest.CurrentProgress}/{quest.TargetCount}]";
                sb.DrawStringSafe(_bodyFont, $"{i + 1}. {quest.Name} {progress}", 
                    new Vector2(_position.X + 20, activeY), color);
                activeY += 22;
            }

            sb.DrawStringSafe(_bodyFont, "Completed:", new Vector2(_position.X + 20, completedY), Color.Green);
            completedY += 25;

            foreach (var quest in GameData.QuestManager.Instance.CompletedQuests)
            {
                sb.DrawStringSafe(_bodyFont, $"✓ {quest.Name}", 
                    new Vector2(_position.X + 20, completedY), Color.DarkGreen);
                completedY += 22;
            }

            DrawSelectedQuestDetails(sb, sm);
        }

        private void DrawSelectedQuestDetails(SpriteBatch sb, ScreenManager sm)
        {
            var quests = GameData.QuestManager.Instance.ActiveQuests;
            if (_selectedQuestIndex < 0 || _selectedQuestIndex >= quests.Count) return;

            var quest = quests[_selectedQuestIndex];
            var detailY = _position.Y + 180;

            sb.DrawStringSafe(_bodyFont, quest.Name, new Vector2(_position.X + 200, detailY), Color.Gold);
            detailY += 25;

            var wrapped = WrapText(_bodyFont!, quest.Description, (int)(_size.X - 40));
            foreach (var line in wrapped)
            {
                sb.DrawStringSafe(_bodyFont, line, new Vector2(_position.X + 20, detailY), Color.LightGray);
                detailY += 20;
            }

            detailY += 10;
            sb.DrawStringSafe(_bodyFont, $"Progress: {quest.CurrentProgress}/{quest.TargetCount}", 
                new Vector2(_position.X + 20, detailY), Color.Cyan);

            detailY += 30;
            sb.DrawStringSafe(_bodyFont, "Rewards:", new Vector2(_position.X + 20, detailY), Color.Yellow);
            detailY += 22;

            var rewards = GameData.QuestManager.Instance.GetQuestRewards(quest);
            foreach (var reward in rewards)
            {
                sb.DrawStringSafe(_bodyFont, $"• {reward}", new Vector2(_position.X + 20, detailY), Color.Orange);
                detailY += 20;
            }
        }

        private List<string> WrapText(SpriteFont font, string text, int maxWidth)
        {
            var lines = new List<string>();
            var words = text.Split(' ');
            var currentLine = "";

            foreach (var word in words)
            {
                var testLine = currentLine.Length == 0 ? word : currentLine + " " + word;
                var size = font.MeasureString(testLine);

                if (size.X > maxWidth && currentLine.Length > 0)
                {
                    lines.Add(currentLine);
                    currentLine = word;
                }
                else
                {
                    currentLine = testLine;
                }
            }

            if (currentLine.Length > 0)
                lines.Add(currentLine);

            return lines;
        }
    }
}