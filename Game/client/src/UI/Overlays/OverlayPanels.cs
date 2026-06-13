using System;
using System.Collections.Generic;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Microsoft.Xna.Framework.Input;

namespace FallenEmpire.Client.UI.Overlays;

public class OverlayManager
{
    private static OverlayManager? _instance;
    public static OverlayManager Instance => _instance ??= new OverlayManager();

    private readonly List<OverlayPanel> _activePanels = new();
    private readonly List<OverlayPanel> _overlayStack = new();
    private readonly List<Notification> _notifications = new();
    private readonly List<ModalDialog> _modals = new();
    
    private bool _isInitialized;
    private GraphicsDevice? _graphicsDevice;
    private SpriteBatch? _spriteBatch;
    private Texture2D? _panelTexture;
    private SpriteFont? _titleFont;
    private SpriteFont? _bodyFont;

    public event EventHandler<string>? PanelOpened;
    public event EventHandler<string>? PanelClosed;
    public event EventHandler? ModalOpened;
    public event EventHandler? ModalClosed;

    public IReadOnlyList<OverlayPanel> ActivePanels => _activePanels;
    public IReadOnlyList<ModalDialog> ActiveModals => _modals;
    public bool HasActiveModal => _modals.Count > 0;

    private OverlayManager() { }

    public void Initialize(GraphicsDevice graphicsDevice, SpriteBatch spriteBatch, SpriteFont titleFont, SpriteFont bodyFont)
    {
        if (_isInitialized) return;
        
        _graphicsDevice = graphicsDevice;
        _spriteBatch = spriteBatch;
        _titleFont = titleFont;
        _bodyFont = bodyFont;
        GenerateOverlayTextures();
        _isInitialized = true;
    }

    private void GenerateOverlayTextures()
    {
        if (_graphicsDevice == null) return;
        _panelTexture = CreatePanelTexture(400, 300);
    }

    private Texture2D CreatePanelTexture(int width, int height)
    {
        var texture = new Texture2D(_graphicsDevice!, width, height);
        var data = new Color[width * height];
        var borderWidth = 4;

        for (int y = 0; y < height; y++)
        {
            for (int x = 0; x < width; x++)
            {
                int idx = y * width + x;
                bool isBorder = x < borderWidth || x >= width - borderWidth || y < borderWidth || y >= height - borderWidth;
                data[idx] = isBorder ? new Color(140, 120, 80, 255) : new Color(20, 15, 10, 220);
            }
        }

        texture.SetData(data);
        return texture;
    }

    public T OpenPanel<T>(string panelId) where T : OverlayPanel, new()
    {
        var panel = new T { Id = panelId };
        panel.Initialize(_graphicsDevice!, _spriteBatch!, _titleFont!, _bodyFont!);
        
        if (_panelTexture != null) panel.SetBackgroundTexture(_panelTexture);
        
        panel.OnClose += () => ClosePanel(panelId);
        
        _activePanels.Add(panel);
        _overlayStack.Add(panel);
        PanelOpened?.Invoke(this, panelId);
        
        return panel;
    }

    public void ClosePanel(string panelId)
    {
        var panel = _activePanels.Find(p => p.Id == panelId);
        if (panel != null)
        {
            _activePanels.Remove(panel);
            _overlayStack.Remove(panel);
            PanelClosed?.Invoke(this, panelId);
        }
    }

    public void CloseAllPanels()
    {
        foreach (var panel in new List<OverlayPanel>(_activePanels))
            ClosePanel(panel.Id);
    }

    public ModalDialog ShowModal(string title, string message, ModalButtonType buttons = ModalButtonType.OK)
    {
        var modal = new ModalDialog
        {
            Title = title,
            Message = message,
            ButtonType = buttons
        };

        if (_graphicsDevice != null && _spriteBatch != null && _titleFont != null && _bodyFont != null)
            modal.Initialize(_graphicsDevice, _spriteBatch, _titleFont, _bodyFont);

        modal.OnClose += () => CloseModal();
        _modals.Add(modal);
        ModalOpened?.Invoke(this, EventArgs.Empty);

        return modal;
    }

    public void CloseModal()
    {
        if (_modals.Count > 0)
        {
            _modals.RemoveAt(_modals.Count - 1);
            ModalClosed?.Invoke(this, EventArgs.Empty);
        }
    }

    public void ShowNotification(string message, NotificationType type = NotificationType.Info, float duration = 3f)
    {
        var notification = new Notification
        {
            Message = message,
            Type = type,
            Duration = duration,
            Position = new Vector2(20, 20 + _notifications.Count * 50)
        };

        if (_graphicsDevice != null && _bodyFont != null)
            notification.Initialize(_graphicsDevice, _bodyFont);

        _notifications.Add(notification);
    }

    public void Update(float deltaTime)
    {
        foreach (var panel in _activePanels) panel.Update(deltaTime);
        foreach (var modal in _modals) modal.Update(deltaTime);
        
        for (int i = _notifications.Count - 1; i >= 0; i--)
        {
            _notifications[i].Update(deltaTime);
            if (_notifications[i].IsExpired)
                _notifications.RemoveAt(i);
        }
    }

    public void Draw()
    {
        if (_spriteBatch == null) return;
        foreach (var panel in _activePanels) panel.Draw();
        foreach (var modal in _modals) modal.Draw();
        foreach (var notification in _notifications) notification.Draw();
    }

    public void HandleInput()
    {
        var mouseState = Mouse.GetState();
        foreach (var panel in _overlayStack)
            if (panel.HandleInput(mouseState)) break;
        if (_modals.Count > 0)
            _modals[^1].HandleInput(mouseState);
    }
}

public class OverlayPanel
{
    public string Id { get; set; } = "";
    public string Title { get; set; } = "";
    public Vector2 Position { get; set; } = new(100, 100);
    public int Width { get; set; } = 400;
    public int Height { get; set; } = 300;
    public bool IsDragging { get; private set; }
    public bool IsVisible { get; set; } = true;
    public bool IsClosable { get; set; } = true;

    protected GraphicsDevice? _graphicsDevice;
    protected SpriteBatch? _spriteBatch;
    protected SpriteFont? _titleFont;
    protected SpriteFont? _bodyFont;
    protected Texture2D? _backgroundTexture;
    protected Vector2 _dragOffset;
    protected Rectangle _bounds;

    public event Action? OnClose;

    public virtual void Initialize(GraphicsDevice graphicsDevice, SpriteBatch spriteBatch, SpriteFont titleFont, SpriteFont bodyFont)
    {
        _graphicsDevice = graphicsDevice;
        _spriteBatch = spriteBatch;
        _titleFont = titleFont;
        _bodyFont = bodyFont;
        UpdateBounds();
    }

    public void SetBackgroundTexture(Texture2D texture) => _backgroundTexture = texture;
    protected void UpdateBounds() => _bounds = new Rectangle((int)Position.X, (int)Position.Y, Width, Height);

    public virtual void Update(float deltaTime) { }

    public virtual void Draw()
    {
        if (_spriteBatch == null || !IsVisible) return;
        if (_backgroundTexture != null) _spriteBatch.Draw(_backgroundTexture, _bounds, Color.White);
        if (!string.IsNullOrEmpty(Title) && _titleFont != null)
            _spriteBatch.DrawString(_titleFont, Title, new Vector2(_bounds.X + 10, _bounds.Y + 10), Color.Gold);
    }

    public virtual bool HandleInput(MouseState mouseState)
    {
        var mousePos = new Point(mouseState.X, mouseState.Y);
        if (mouseState.LeftButton == ButtonState.Pressed && _bounds.Contains(mousePos))
        {
            IsDragging = true;
            _dragOffset = new Vector2(mousePos.X - _bounds.X, mousePos.Y - _bounds.Y);
        }
        if (IsDragging && mouseState.LeftButton == ButtonState.Pressed)
        {
            Position = new Vector2(mousePos.X - _dragOffset.X, mousePos.Y - _dragOffset.Y);
            UpdateBounds();
            return true;
        }
        if (IsDragging && mouseState.LeftButton == ButtonState.Released) IsDragging = false;
        return false;
    }
}

public class ModalDialog
{
    public string Title { get; set; } = "";
    public string Message { get; set; } = "";
    public ModalButtonType ButtonType { get; set; }

    private GraphicsDevice? _graphicsDevice;
    private SpriteBatch? _spriteBatch;
    private SpriteFont? _titleFont;
    private SpriteFont? _bodyFont;
    private Rectangle _bounds;
    private List<Button> _buttons = new();
    private bool _isVisible = true;

    public event Action? OnClose;
    public event Action<string>? OnButtonClicked;

    public void Initialize(GraphicsDevice graphicsDevice, SpriteBatch spriteBatch, SpriteFont titleFont, SpriteFont bodyFont)
    {
        _graphicsDevice = graphicsDevice;
        _spriteBatch = spriteBatch;
        _titleFont = titleFont;
        _bodyFont = bodyFont;

        int width = 400, height = 200;
        _bounds = new Rectangle(graphicsDevice.Viewport.Width / 2 - width / 2, graphicsDevice.Viewport.Height / 2 - height / 2, width, height);
        CreateButtons();
    }

    private void CreateButtons()
    {
        int buttonWidth = 80, buttonHeight = 30, spacing = 10;
        int totalWidth = ButtonType switch { ModalButtonType.CancelOK or ModalButtonType.YesNo => buttonWidth * 2 + spacing, _ => buttonWidth };
        int startX = _bounds.X + (_bounds.Width - totalWidth) / 2;
        int buttonY = _bounds.Bottom - buttonHeight - 20;

        switch (ButtonType)
        {
            case ModalButtonType.OK: _buttons.Add(new Button { Text = "OK", Bounds = new Rectangle(startX, buttonY, buttonWidth, buttonHeight) }); break;
            case ModalButtonType.CancelOK:
                _buttons.Add(new Button { Text = "Cancel", Bounds = new Rectangle(startX, buttonY, buttonWidth, buttonHeight) });
                _buttons.Add(new Button { Text = "OK", Bounds = new Rectangle(startX + buttonWidth + spacing, buttonY, buttonWidth, buttonHeight) });
                break;
            case ModalButtonType.YesNo:
                _buttons.Add(new Button { Text = "Yes", Bounds = new Rectangle(startX, buttonY, buttonWidth, buttonHeight) });
                _buttons.Add(new Button { Text = "No", Bounds = new Rectangle(startX + buttonWidth + spacing, buttonY, buttonWidth, buttonHeight) });
                break;
        }

        foreach (var button in _buttons) button.Initialize(_graphicsDevice!, _spriteBatch!, _bodyFont!);
    }

    public void Update(float deltaTime) { foreach (var button in _buttons) button.Update(deltaTime); }

    public void Draw()
    {
        if (_spriteBatch == null || !_isVisible) return;

        var overlayTex = new Texture2D(_graphicsDevice!, 1, 1);
        overlayTex.SetData(new[] { new Color(0, 0, 0, 150) });
        _spriteBatch.Draw(overlayTex, new Rectangle(0, 0, _graphicsDevice!.Viewport.Width, _graphicsDevice.Viewport.Height), Color.White);

        var panelTex = CreatePanelTexture();
        _spriteBatch.Draw(panelTex, _bounds, Color.White);

        if (_titleFont != null) _spriteBatch.DrawString(_titleFont, Title, new Vector2(_bounds.X + 20, _bounds.Y + 20), Color.Gold);
        if (_bodyFont != null) _spriteBatch.DrawString(_bodyFont, Message, new Vector2(_bounds.X + 20, _bounds.Y + 60), Color.White);
        foreach (var button in _buttons) button.Draw();
    }

    private Texture2D CreatePanelTexture()
    {
        var texture = new Texture2D(_graphicsDevice!, _bounds.Width, _bounds.Height);
        var data = new Color[_bounds.Width * _bounds.Height];
        for (int i = 0; i < data.Length; i++) data[i] = new Color(30, 25, 20, 240);
        texture.SetData(data);
        return texture;
    }

    public void HandleInput(MouseState mouseState)
    {
        foreach (var button in _buttons)
            if (button.HandleInput(mouseState)) { OnButtonClicked?.Invoke(button.Text); OnClose?.Invoke(); }
    }
}

public enum ModalButtonType { OK, CancelOK, YesNo }

public class Button
{
    public string Text { get; set; } = "";
    public Rectangle Bounds { get; set; }
    public bool IsHovered { get; private set; }
    public bool IsPressed { get; private set; }

    private GraphicsDevice? _graphicsDevice;
    private SpriteBatch? _spriteBatch;
    private SpriteFont? _font;
    private bool _initialized;

    public event Action? OnClick;

    public void Initialize(GraphicsDevice graphicsDevice, SpriteBatch spriteBatch, SpriteFont font)
    {
        _graphicsDevice = graphicsDevice;
        _spriteBatch = spriteBatch;
        _font = font;
        _initialized = true;
    }

    public void Update(float deltaTime) { }

    public void Draw()
    {
        if (!_initialized || _spriteBatch == null) return;
        var color = IsPressed ? new Color(80, 60, 40, 255) : (IsHovered ? new Color(100, 80, 60, 255) : new Color(60, 45, 25, 255));
        
        var tex = new Texture2D(_graphicsDevice!, 1, 1);
        tex.SetData(new[] { color });
        _spriteBatch.Draw(tex, Bounds, Color.White);

        if (_font != null)
        {
            var textSize = _font.MeasureString(Text);
            var textPos = new Vector2(Bounds.X + (Bounds.Width - textSize.X) / 2, Bounds.Y + (Bounds.Height - textSize.Y) / 2);
            _spriteBatch.DrawString(_font, Text, textPos, Color.White);
        }
    }

    public bool HandleInput(MouseState mouseState)
    {
        var mousePos = new Point(mouseState.X, mouseState.Y);
        IsHovered = Bounds.Contains(mousePos);

        if (IsHovered && mouseState.LeftButton == ButtonState.Pressed) IsPressed = true;
        else if (IsPressed && mouseState.LeftButton == ButtonState.Released && IsHovered) { OnClick?.Invoke(); IsPressed = false; return true; }
        if (mouseState.LeftButton == ButtonState.Released) IsPressed = false;
        return false;
    }
}

public class Notification
{
    public string Message { get; set; } = "";
    public NotificationType Type { get; set; }
    public float Duration { get; set; }
    public Vector2 Position { get; set; }
    public bool IsExpired { get; private set; }

    private GraphicsDevice? _graphicsDevice;
    private SpriteFont? _font;
    private float _elapsedTime;

    public void Initialize(GraphicsDevice graphicsDevice, SpriteFont font) { _graphicsDevice = graphicsDevice; _font = font; }

    public void Update(float deltaTime)
    {
        _elapsedTime += deltaTime;
        if (_elapsedTime >= Duration) IsExpired = true;
    }

    public void Draw()
    {
    }
}

public enum NotificationType { Info, Success, Warning, Error }

public class QuickSlotBar : OverlayPanel
{
    public List<QuickSlot> Slots { get; } = new();
    public int SlotSize { get; set; } = 48;
    public int SlotCount { get; set; } = 10;

    public QuickSlotBar() { Id = "quick_slot_bar"; Title = ""; IsClosable = false; }

    public override void Initialize(GraphicsDevice graphicsDevice, SpriteBatch spriteBatch, SpriteFont titleFont, SpriteFont bodyFont)
    {
        base.Initialize(graphicsDevice, spriteBatch, titleFont, bodyFont);
        Width = SlotCount * (SlotSize + 5) + 10;
        Height = SlotSize + 20;
        Position = new Vector2(graphicsDevice.Viewport.Width / 2 - Width / 2, graphicsDevice.Viewport.Height - Height - 20);
        UpdateBounds();

        for (int i = 0; i < SlotCount; i++)
            Slots.Add(new QuickSlot { Index = i, Bounds = new Rectangle((int)Position.X + 5 + i * (SlotSize + 5), (int)Position.Y + 10, SlotSize, SlotSize) });
    }

    public override void Draw()
    {
        if (_spriteBatch == null) return;
        var bgTex = new Texture2D(_graphicsDevice!, Width, Height);
        bgTex.SetData(new Color[Width * Height]);
        _spriteBatch.Draw(bgTex, _bounds, new Color(20, 20, 20, 200));
        foreach (var slot in Slots) slot.Draw(_spriteBatch);
    }
}

public class QuickSlot
{
    public int Index { get; set; }
    public Rectangle Bounds { get; set; }
    public string? ItemId { get; set; }
    public string? SkillId { get; set; }
    public int CurrentCooldown { get; set; }
    public int MaxCooldown { get; set; }

    private GraphicsDevice? _graphicsDevice;
    private Texture2D? _iconTexture;
    private SpriteFont? _font;

    public void Initialize(GraphicsDevice graphicsDevice, SpriteFont font) { _graphicsDevice = graphicsDevice; _font = font; }
    public void SetIcon(Texture2D texture) => _iconTexture = texture;

    public void Draw(SpriteBatch spriteBatch)
    {
        var tex = new Texture2D(_graphicsDevice!, 1, 1);
        tex.SetData(new[] { Index == 0 ? new Color(180, 160, 120) : new Color(80, 80, 80) });
        spriteBatch.Draw(tex, Bounds, Color.White);
    }
}

public class PlayerStatusBar : OverlayPanel
{
    public float Health { get; set; } = 100;
    public float MaxHealth { get; set; } = 100;
    public float Mana { get; set; } = 100;
    public float MaxMana { get; set; } = 100;
    public float Experience { get; set; } = 0;
    public float MaxExperience { get; set; } = 100;
    public int Level { get; set; } = 1;

    public PlayerStatusBar() { Id = "player_status_bar"; Title = ""; IsClosable = false; }

    public override void Initialize(GraphicsDevice graphicsDevice, SpriteBatch spriteBatch, SpriteFont titleFont, SpriteFont bodyFont)
    {
        base.Initialize(graphicsDevice, spriteBatch, titleFont, bodyFont);
        Width = 300; Height = 100;
        Position = new Vector2(20, 20);
        UpdateBounds();
    }

    public override void Draw()
    {
        if (_spriteBatch == null) return;
        if (_bodyFont != null)
        {
            var hpText = $"{Health:F0}/{MaxHealth:F0}";
            _spriteBatch.DrawString(_bodyFont, $"Lv.{Level} {hpText}", new Vector2(_bounds.X + 10, _bounds.Y + 10), Color.White);
        }
    }
}

public class MinimapPanel : OverlayPanel
{
    public int MapRadius { get; set; } = 75;
    public string CurrentBiome { get; set; } = "";

    public MinimapPanel() { Id = "minimap"; Title = "Map"; Width = 170; Height = 190; IsClosable = false; }

    public override void Initialize(GraphicsDevice graphicsDevice, SpriteBatch spriteBatch, SpriteFont titleFont, SpriteFont bodyFont)
    {
        base.Initialize(graphicsDevice, spriteBatch, titleFont, bodyFont);
        Position = new Vector2(graphicsDevice.Viewport.Width - Width - 20, 20);
        UpdateBounds();
    }

    public override void Draw()
    {
        if (_spriteBatch == null) return;
        if (_bodyFont != null)
            _spriteBatch.DrawString(_bodyFont, CurrentBiome, new Vector2(_bounds.X + 10, _bounds.Y + 155), Color.White);
    }
}
