using System;
using System.Collections.Generic;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Input;

namespace FallenEmpire.Client.Input;

public class InputManager
{
    private static InputManager? _instance;
    public static InputManager Instance => _instance ??= new InputManager();

    private KeyboardState _currentKeyboardState;
    private KeyboardState _previousKeyboardState;
    private MouseState _currentMouseState;
    private MouseState _previousMouseState;

    private readonly Dictionary<string, InputAction> _actionBindings = new();
    private bool _initialized;

    public Vector2 MousePosition => new(_currentMouseState.X, _currentMouseState.Y);

    public InputManager() { }

    public void Initialize()
    {
        if (_initialized) return;
        _initialized = true;
    }

    public void BindAction(string actionName, Keys key)
    {
        _actionBindings[actionName] = new InputAction { Name = actionName, Key = key, IsEnabled = true };
    }

    public bool IsActionPressed(string actionName)
    {
        if (!_actionBindings.TryGetValue(actionName, out var action) || !action.IsEnabled) return false;
        return _currentKeyboardState[action.Key] == KeyState.Down && _previousKeyboardState[action.Key] == KeyState.Up;
    }

    public bool IsActionHeld(string actionName)
    {
        if (!_actionBindings.TryGetValue(actionName, out var action) || !action.IsEnabled) return false;
        return _currentKeyboardState[action.Key] == KeyState.Down;
    }

    public bool IsMouseButtonPressed(MouseButton button)
    {
        return button switch
        {
            MouseButton.Left => _currentMouseState.LeftButton == ButtonState.Pressed && _previousMouseState.LeftButton == ButtonState.Released,
            MouseButton.Right => _currentMouseState.RightButton == ButtonState.Pressed && _previousMouseState.RightButton == ButtonState.Released,
            MouseButton.Middle => _currentMouseState.MiddleButton == ButtonState.Pressed && _previousMouseState.MiddleButton == ButtonState.Released,
            _ => false
        };
    }

    public bool IsMouseButtonHeld(MouseButton button)
    {
        return button switch
        {
            MouseButton.Left => _currentMouseState.LeftButton == ButtonState.Pressed,
            MouseButton.Right => _currentMouseState.RightButton == ButtonState.Pressed,
            MouseButton.Middle => _currentMouseState.MiddleButton == ButtonState.Pressed,
            _ => false
        };
    }

    public void Update(GameTime gameTime)
    {
        _previousKeyboardState = _currentKeyboardState;
        _previousMouseState = _currentMouseState;
        _currentKeyboardState = Keyboard.GetState();
        _currentMouseState = Mouse.GetState();
    }
}

public class InputAction
{
    public string Name { get; set; } = "";
    public Keys Key { get; set; }
    public bool IsEnabled { get; set; } = true;
}

public enum MouseButton { Left, Right, Middle }
