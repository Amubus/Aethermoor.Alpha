namespace FallenEmpire.Client.Core;

public class GameConfiguration
{
    public string GameTitle { get; set; } = "The Fallen Empire";
    public int TargetFPS { get; set; } = 60;
    public int ResolutionWidth { get; set; } = 1920;
    public int ResolutionHeight { get; set; } = 1080;
    public bool Fullscreen { get; set; } = false;
    public bool VSync { get; set; } = true;
    public string ServerAddress { get; set; } = "localhost";
    public int ServerPort { get; set; } = 7000;
    public bool DebugMode { get; set; } = true;
    public float MasterVolume { get; set; } = 1.0f;
    public float MusicVolume { get; set; } = 0.8f;
    public float SFXVolume { get; set; } = 1.0f;
    public bool ShowFPS { get; set; } = true;
    public int IsometricTileWidth { get; set; } = 64;
    public int IsometricTileHeight { get; set; } = 32;
    public float DepthScale { get; set; } = 0.5f;
    public string Language { get; set; } = "en-US";
}