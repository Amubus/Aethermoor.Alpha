using System;
using System.Collections.Generic;
using Microsoft.Xna.Framework.Audio;
using Microsoft.Xna.Framework.Media;

namespace FallenEmpire.Client.Audio;

public class EnhancedAudioManager : IDisposable
{
    private static EnhancedAudioManager? _instance;
    public static EnhancedAudioManager Instance => _instance ??= new EnhancedAudioManager();

    private float _masterVolume = 1.0f;
    private float _musicVolume = 0.7f;
    private float _sfxVolume = 1.0f;
    private bool _isMuted;
    private bool _initialized;

    public float MasterVolume { get => _masterVolume; set => _masterVolume = Math.Clamp(value, 0f, 1f); }
    public float MusicVolume { get => _musicVolume; set => _musicVolume = Math.Clamp(value, 0f, 1f); }
    public float SFXVolume { get => _sfxVolume; set => _sfxVolume = Math.Clamp(value, 0f, 1f); }
    public bool IsMuted { get => _isMuted; set { _isMuted = value; MediaPlayer.Volume = _isMuted ? 0 : _masterVolume * _musicVolume; } }
    public string? CurrentMusic { get; private set; }

    private EnhancedAudioManager() { }

    public void Initialize() => _initialized = true;

    public void PlaySound(string name, float volume = 1.0f, float pitch = 0f, float pan = 0f) { }
    public void PlayMusic(string name, bool loop = true) { }
    public void PlayAmbient(string name, float volume = 0.5f) { }
    public void StopMusic() => MediaPlayer.Stop();
    public void StopAmbient() { }
    public void StopAllSounds() => MediaPlayer.Stop();
    public void PauseMusic() { if (MediaPlayer.State == MediaState.Playing) MediaPlayer.Pause(); }
    public void ResumeMusic() { if (MediaPlayer.State == MediaState.Paused) MediaPlayer.Resume(); }
    public void SetMusicVolume(float volume) => MusicVolume = volume;
    public void SetSFXVolume(float volume) => SFXVolume = volume;
    public void FadeOutMusic(float duration) { }
    public void FadeInMusic(string name, float duration) => PlayMusic(name);

    public void Dispose() => MediaPlayer.Stop();
}
