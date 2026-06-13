using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Microsoft.Xna.Framework.Content;
using Microsoft.Xna.Framework.Input;
using System.Collections.Generic;
using FallenEmpire.Client.Core;
using FallenEmpire.Client.GameData;
using CoreGame = FallenEmpire.Client.Core.Game;
using GameState = FallenEmpire.Client.Core.GameState;

namespace FallenEmpire.Client.UI.Screens
{
    public class ClassSelectionScreen : IScreen
    {
        private bool _isVisible;
        private Vector2 _position = new(120, 30);
        private Vector2 _size = new(760, 620);
        private int _selectedIndex;
        private string _enteredName = "";
        private bool _enteringName;
        private static readonly string[] ClassNames = new[]
        {
            "Barbarian", "Paladin", "Necromancer", "Wizard", "Rogue", "Ranger",
            "Monk", "Bard", "Druid", "Shaman", "Berserker", "Templar", "Warlock", "Guardian"
        };

        public string Name => "ClassSelection";
        public bool IsModal => true;
        public bool IsVisible { get => _isVisible; set => _isVisible = value; }
        public int ZIndex => 101;

        public void Initialize(ContentManager content, SpriteBatch spriteBatch) { }
        public void Show() => _isVisible = true;
        public void Hide() => _isVisible = false;
        public void Toggle() => _isVisible = !_isVisible;
        public void OnShow() { }
        public void OnHide() { }

        public void HandleInput()
        {
            var coreGame = CoreGame.Instance;
            if (coreGame == null) return;

            var keyboard = Keyboard.GetState();

            if (_enteringName)
            {
                if (keyboard[Keys.Enter] == KeyState.Down)
                {
                    if (coreGame.CharacterManager.IsNameUnique(_enteredName) && _enteredName.Length >= 2)
                    {
                        coreGame.CharacterManager.CreateCharacter(_enteredName, ClassNames[_selectedIndex]);
                        var chars = coreGame.CharacterManager.Characters;
                        if (chars.Count > 0)
                        {
                            coreGame.CharacterManager.SelectCharacter(chars[chars.Count - 1].Id);
                        }
                        _enteredName = "";
                        _enteringName = false;
                        coreGame.ChangeGameState(GameState.Playing);
                    }
                }
                if (keyboard[Keys.Escape] == KeyState.Down)
                {
                    _enteredName = "";
                    _enteringName = false;
                }
                return;
            }

            if (keyboard[Keys.Left] == KeyState.Down)
            {
                _selectedIndex = (_selectedIndex - 1 + ClassNames.Length) % ClassNames.Length;
            }
            if (keyboard[Keys.Right] == KeyState.Down)
            {
                _selectedIndex = (_selectedIndex + 1) % ClassNames.Length;
            }
            if (keyboard[Keys.Up] == KeyState.Down)
            {
                _selectedIndex = (_selectedIndex - 7 + ClassNames.Length) % ClassNames.Length;
            }
            if (keyboard[Keys.Down] == KeyState.Down)
            {
                _selectedIndex = (_selectedIndex + 7) % ClassNames.Length;
            }
            if (keyboard[Keys.Enter] == KeyState.Down)
            {
                _enteringName = true;
            }
            if (keyboard[Keys.Escape] == KeyState.Down)
            {
                coreGame.ShowCharacterSelection();
            }
        }

        public void Update(float deltaTime) { }

        public void Draw(float deltaTime)
        {
            if (!_isVisible) return;
            
            var coreGame = CoreGame.Instance;
            var sm = coreGame?.ScreenManager;
            var sb = coreGame?.SpriteBatch;
            if (sm == null || sb == null) return;

            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)_position.Y, (int)_size.X, (int)_size.Y), new Color(15, 15, 25, 245));
            
            var titleX = _position.X + _size.X / 2;
            sb.DrawString(sm.TitleFont, "Choose Your Class", new Vector2(titleX - 100, _position.Y + 15), Color.Gold);

            int classStartX = (int)_position.X + 40;
            int classStartY = (int)_position.Y + 60;
            int classWidth = 100;
            int classHeight = 70;
            int padding = 10;
            int cols = 7;

            for (int i = 0; i < ClassNames.Length; i++)
            {
                int col = i % cols;
                int row = i / cols;
                int x = classStartX + col * (classWidth + padding);
                int y = classStartY + row * (classHeight + padding);

                var isSelected = i == _selectedIndex;
                var bgColor = isSelected ? new Color(80, 70, 50, 220) : new Color(35, 35, 45, 180);
                var borderColor = isSelected ? Color.Gold : Color.Gray;

                sb.Draw(sm.PixelTexture, new Rectangle(x, y, classWidth, classHeight), bgColor);
                sb.Draw(sm.PixelTexture, new Rectangle(x, y, classWidth, 2), borderColor);
                sb.Draw(sm.PixelTexture, new Rectangle(x, y + classHeight - 2, classWidth, 2), borderColor);
                sb.Draw(sm.PixelTexture, new Rectangle(x, y, 2, classHeight), borderColor);
                sb.Draw(sm.PixelTexture, new Rectangle(x + classWidth - 2, y, 2, classHeight), borderColor);

                sb.DrawString(isSelected ? sm.HeaderFont : sm.BodyFont, ClassNames[i], new Vector2(x + 5, y + 25), isSelected ? Color.Yellow : Color.White);
            }

            int descY = (int)_position.Y + 190;
            var selectedClass = ClassNames[_selectedIndex];
            var description = GetClassDescription(selectedClass);
            sb.DrawString(sm.BodyFont, selectedClass, new Vector2(classStartX, descY), Color.Yellow);
            descY += 25;
            sb.DrawString(sm.BodyFont, description, new Vector2(classStartX, descY), Color.LightGray);

            int nameY = descY + 45;
            sb.DrawString(sm.HeaderFont, "Character Name:", new Vector2(classStartX, nameY), Color.Cyan);
            var nameColor = _enteringName ? Color.Gold : Color.White;
            sb.Draw(sm.PixelTexture, new Rectangle(classStartX, nameY + 28, 300, 30), new Color(25, 25, 35));
            sb.DrawString(sm.BodyFont, string.IsNullOrEmpty(_enteredName) ? "[Enter to input name]" : _enteredName, new Vector2(classStartX + 5, nameY + 30), nameColor);

            int footerY = (int)_position.Y + (int)_size.Y - 40;
            sb.DrawString(sm.BodyFont, "[Arrow Keys] Select Class   [Enter] Confirm/Create   [Escape] Back", new Vector2(_position.X + 30, footerY), Color.Gray);
        }

        private string GetClassDescription(string className)
        {
            return className switch
            {
                "Barbarian" => "Mighty warrior wielding devastating two-handed weapons. High health, physical damage.",
                "Paladin" => "Holy knight blending melee prowess with divine magic. Balanced tank.",
                "Necromancer" => "Master of death who raises minions from fallen enemies. Caster summoner.",
                "Wizard" => "Arcane scholar unleashing devastating elemental spells. High burst damage.",
                "Rogue" => "Cunning assassin excelling in critical strikes and evasion. Single-target dps.",
                "Ranger" => "Deadly marksman with pet companions. Ranged physical damage.",
                "Monk" => "Martial artist flowing with chi. Fast melee, crowd control.",
                "Bard" => "Charismatic performer who buffs allies with songs. Support.",
                "Druid" => "Shape-shifter commanding nature and beasts. Hybrid versatile.",
                "Shaman" => "Spirit walker wielding elemental totems. Control/support.",
                "Berserker" => "Rage-filled warrior sacrificing defense for offense. Glass cannon.",
                "Templar" => "Devoted protector with healing abilities. Defensive support.",
                "Warlock" => "Forbidden arts user with life drain. Sustainable damage dealer.",
                "Guardian" => "Stout defender protecting allies. Ultimate tank.",
                _ => ""
            };
        }
    }
}