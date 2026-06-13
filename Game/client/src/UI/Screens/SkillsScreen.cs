using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Microsoft.Xna.Framework.Content;
using System.Collections.Generic;
using FallenEmpire.Client.Core;
using FallenEmpire.Client.Entities;

namespace FallenEmpire.Client.UI.Screens
{
    public class SkillsScreen : IScreen
    {
        private bool _isVisible;
        private Vector2 _position = new(150, 50);
        private Vector2 _size = new(800, 600);
        private int _selectedTree;
        private List<SkillNode> _skillNodes = new();

        public string Name => "Skills";
        public bool IsModal => false;
        public bool IsVisible { get => _isVisible; set => _isVisible = value; }
        public int ZIndex => 10;

        public void Initialize(ContentManager content, SpriteBatch spriteBatch) { }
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
            
            var sm = FallenEmpire.Client.Core.Game.Instance?.ScreenManager;
            var sb = FallenEmpire.Client.Core.Game.Instance?.SpriteBatch;
            if (sm == null || sb == null) return;

            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)_position.Y, (int)_size.X, (int)_size.Y), new Color(20, 20, 30, 230));
            sb.DrawString(sm.TitleFont, "Skills", new Vector2(_position.X + 20, _position.Y + 10), Color.Gold);

            var trees = new[] { "Class Skills", "Passive Skills", "Ascendancy" };
            for (int i = 0; i < trees.Length; i++)
            {
                var color = _selectedTree == i ? Color.Yellow : Color.Gray;
                sb.DrawString(sm.HeaderFont, trees[i], new Vector2(_position.X + 20 + i * 150, _position.Y + 45), color);
            }
        }

        public void LoadSkills(Player player)
        {
            _skillNodes.Clear();
            var startX = (int)_position.X + 50;
            var startY = (int)_position.Y + 100;
            
            foreach (var skill in player.ActiveSkills)
            {
                _skillNodes.Add(new SkillNode { Skill = skill });
            }
        }
    }

    public class SkillNode
    {
        public Skill Skill { get; set; } = null!;
        public Vector2 Position { get; set; }
        public bool IsHovered { get; set; }
    }
}
