using System;
using System.Collections.Generic;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Microsoft.Xna.Framework.Input;

namespace FallenEmpire.Client.UI.Screens;

public class LoginScreen
{
    private string _username = "";
    private string _password = "";
    private bool _rememberMe;
    private string _errorMessage = "";

    public event EventHandler<LoginEventArgs>? LoginAttempt;
    public event EventHandler? RegisterClicked;
    public event EventHandler? QuitClicked;

    public void Update() { }

    public void HandleInput()
    {
        var mouseState = Mouse.GetState();
        var keyboardState = Keyboard.GetState();

        if (mouseState.LeftButton == ButtonState.Pressed)
        {
        }
    }

    public void Draw(SpriteBatch spriteBatch) { }

    public void OnLoginSuccess() { }
    public void OnLoginFailed(string error) { _errorMessage = error; }
}

public class LoginEventArgs : EventArgs
{
    public string Username { get; set; } = "";
    public string Password { get; set; } = "";
    public bool RememberMe { get; set; }
}

public class ServerListScreen
{
    private List<ServerInfo> _servers = new();
    private int _selectedIndex;

    public event EventHandler<ServerSelectedEventArgs>? ServerSelected;
    public event EventHandler? BackClicked;

    public ServerListScreen()
    {
        _servers = new List<ServerInfo>
        {
            new() { Name = "US-East", Host = "us-east.fallenempire.com", Port = 8080, Region = "North America", Status = ServerStatus.Online, PlayerCount = 15000, Ping = 45 },
            new() { Name = "US-West", Host = "us-west.fallenempire.com", Port = 8080, Region = "North America", Status = ServerStatus.Online, PlayerCount = 12000, Ping = 78 },
            new() { Name = "EU-Central", Host = "eu-central.fallenempire.com", Port = 8080, Region = "Europe", Status = ServerStatus.Online, PlayerCount = 18000, Ping = 120 },
            new() { Name = "Asia-Pacific", Host = "asia-pacific.fallenempire.com", Port = 8080, Region = "Asia", Status = ServerStatus.Online, PlayerCount = 22000, Ping = 180 },
            new() { Name = "PTR - Test", Host = "ptr.fallenempire.com", Port = 8080, Region = "Test", Status = ServerStatus.Online, PlayerCount = 500, Ping = 30 }
        };
    }

    public void Update() { }

    public void HandleInput()
    {
        var keyboardState = Keyboard.GetState();
        if (keyboardState[Keys.Up] == KeyState.Down && _selectedIndex > 0) _selectedIndex--;
        else if (keyboardState[Keys.Down] == KeyState.Down && _selectedIndex < _servers.Count - 1) _selectedIndex++;
    }

    public void Draw(SpriteBatch spriteBatch) { }
}

public class ServerInfo
{
    public string Name { get; set; } = "";
    public string Host { get; set; } = "";
    public int Port { get; set; }
    public string Region { get; set; } = "";
    public ServerStatus Status { get; set; }
    public int PlayerCount { get; set; }
    public int Ping { get; set; }
}

public enum ServerStatus { Online, Full, Maintenance, Offline }

public class ServerSelectedEventArgs : EventArgs
{
    public ServerInfo Server { get; set; } = null!;
}
