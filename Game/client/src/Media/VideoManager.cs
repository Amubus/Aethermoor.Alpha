using System;
using System.Collections.Generic;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;

namespace FallenEmpire.Client.Media;

public class VideoManager
{
    private static VideoManager? _instance;
    public static VideoManager Instance => _instance ??= new VideoManager();

    private readonly Dictionary<string, CutsceneData> _cutscenes = new();
    private bool _initialized;

    public event EventHandler? VideoStarted;
    public event EventHandler? VideoEnded;

    public bool IsPlaying { get; private set; }
    public string? CurrentVideo { get; private set; }
    public float CurrentVideoTime { get; private set; }

    private VideoManager() { }

    public void Initialize(GraphicsDevice graphicsDevice)
    {
        if (_initialized) return;
        GenerateDefaultCutscenes();
        _initialized = true;
    }

    private void GenerateDefaultCutscenes()
    {
        _cutscenes["intro"] = new CutsceneData { Name = "The Fallen Empire", Duration = 30f };
        _cutscenes["victory"] = new CutsceneData { Name = "Victory", Duration = 10f };
        _cutscenes["defeat"] = new CutsceneData { Name = "Defeat", Duration = 10f };
    }

    public void PlayCutscene(string name)
    {
        if (!_cutscenes.TryGetValue(name, out _)) return;
        CurrentVideo = name;
        CurrentVideoTime = 0;
        IsPlaying = true;
        VideoStarted?.Invoke(this, EventArgs.Empty);
    }

    public void StopCutscene()
    {
        IsPlaying = false;
        CurrentVideo = null;
        CurrentVideoTime = 0;
        VideoEnded?.Invoke(this, EventArgs.Empty);
    }

    public void Update(float deltaTime)
    {
        if (!IsPlaying || CurrentVideo == null) return;
        CurrentVideoTime += deltaTime;
        if (_cutscenes.TryGetValue(CurrentVideo, out var cutscene) && CurrentVideoTime >= cutscene.Duration)
            StopCutscene();
    }

    public CutsceneData? GetCutscene(string name) => _cutscenes.TryGetValue(name, out var cutscene) ? cutscene : null;
    public string? GetCurrentText() => null;
    public Texture2D? GetCurrentFrame() => null;
    public void AddCutscene(string name, CutsceneData cutscene) => _cutscenes[name] = cutscene;
    public IEnumerable<string> GetAvailableCutscenes() => _cutscenes.Keys;
}

public class VideoData
{
    public string Name { get; set; } = "";
    public string FilePath { get; set; } = "";
    public float Duration { get; set; }
    public int Width { get; set; }
    public int Height { get; set; }
    public bool IsLooped { get; set; }
}

public class CutsceneData
{
    public string Name { get; set; } = "";
    public float Duration { get; set; }
    public Texture2D? Frame { get; set; }
    public string MusicTrack { get; set; } = "";
    public List<CutsceneText> Text { get; set; } = new();
}

public class CutsceneText
{
    public float Time { get; set; }
    public string Text { get; set; } = "";
    public float Duration { get; set; }
}

public class VideoPlayer
{
    private VideoManager _videoManager;
    private bool _isActive;
    private Texture2D? _currentFrame;
    private string? _currentText;

    public bool IsActive => _isActive;
    public Texture2D? CurrentFrame => _currentFrame;
    public string? CurrentText => _currentText;

    public VideoPlayer() => _videoManager = VideoManager.Instance;

    public void Play(string cutsceneName)
    {
        _videoManager.PlayCutscene(cutsceneName);
        _isActive = true;
    }

    public void Stop()
    {
        _videoManager.StopCutscene();
        _isActive = false;
        _currentFrame = null;
        _currentText = null;
    }

    public void Update(float deltaTime)
    {
        if (!_isActive) return;
        _videoManager.Update(deltaTime);
        _currentFrame = _videoManager.GetCurrentFrame();
        _currentText = _videoManager.GetCurrentText();
        if (!_videoManager.IsPlaying) _isActive = false;
    }

    public void Draw(SpriteBatch spriteBatch, Rectangle destination)
    {
        if (_currentFrame != null && _isActive)
            spriteBatch.Draw(_currentFrame, destination, Color.White);
    }

    public void DrawWithText(SpriteBatch spriteBatch, Rectangle destination, SpriteFont font, Color textColor)
    {
        if (_currentFrame != null && _isActive)
        {
            spriteBatch.Draw(_currentFrame, destination, Color.White);
            if (!string.IsNullOrEmpty(_currentText))
            {
                var textSize = font.MeasureString(_currentText);
                var textPosition = new Vector2(
                    destination.X + (destination.Width - textSize.X) / 2,
                    destination.Y + destination.Height - textSize.Y - 50
                );
                spriteBatch.DrawString(font, _currentText, textPosition, textColor);
            }
        }
    }
}
