using System;
using System.Collections.Generic;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Audio;
using Microsoft.Xna.Framework.Media;

namespace FallenEmpire.Client.Audio;

public class AudioManager : IDisposable
{
    private Dictionary<string, SoundEffect> _sounds;
    private Dictionary<string, Song> _music;
    private float _masterVolume = 1.0f;
    private float _musicVolume = 0.8f;
    private float _sfxVolume = 1.0f;
    private string? _currentMusic;
    private bool _isMuted;

    public float MasterVolume
    {
        get => _masterVolume;
        set => _masterVolume = Math.Clamp(value, 0, 1);
    }

    public float MusicVolume
    {
        get => _musicVolume;
        set => _musicVolume = Math.Clamp(value, 0, 1);
    }

    public float SFXVolume
    {
        get => _sfxVolume;
        set => _sfxVolume = Math.Clamp(value, 0, 1);
    }

    public bool IsMuted
    {
        get => _isMuted;
        set
        {
            _isMuted = value;
            if (_isMuted)
            {
                MediaPlayer.Volume = 0;
            }
            else
            {
                MediaPlayer.Volume = _masterVolume * _musicVolume;
            }
        }
    }

    public AudioManager()
    {
        _sounds = new Dictionary<string, SoundEffect>();
        _music = new Dictionary<string, Song>();
    }

    public void LoadSound(string name, string path)
    {
        try
        {
            using var stream = TitleContainer.OpenStream(path);
            var sound = SoundEffect.FromStream(stream);
            _sounds[name] = sound;
        }
        catch (Exception ex)
        {
            Console.WriteLine($"Failed to load sound {name}: {ex.Message}");
        }
    }

    public void LoadMusic(string name, string path)
    {
        try
        {
            _music[name] = Song.FromUri(path, new Uri(path, UriKind.Relative));
        }
        catch (Exception ex)
        {
            Console.WriteLine($"Failed to load music {name}: {ex.Message}");
        }
    }

    public void PlaySound(string name, float volume = 1.0f, float pitch = 0f, bool loop = false)
    {
        if (_isMuted || !_sounds.TryGetValue(name, out var sound))
            return;

        var instance = sound.CreateInstance();
        instance.Volume = volume * _masterVolume * _sfxVolume;
        instance.Pitch = pitch;
        instance.IsLooped = loop;
        instance.Play();
    }

    public void PlayMusic(string name, bool loop = true)
    {
        if (_isMuted || !_music.TryGetValue(name, out var song))
            return;

        if (_currentMusic == name)
            return;

        MediaPlayer.Stop();
        MediaPlayer.Play(song);
        MediaPlayer.Volume = _masterVolume * _musicVolume;
        
        _currentMusic = name;
    }

    public void StopMusic()
    {
        MediaPlayer.Stop();
        _currentMusic = null;
    }

    public void PauseMusic()
    {
        MediaPlayer.Pause();
    }

    public void ResumeMusic()
    {
        MediaPlayer.Resume();
    }

    public void SetMusicVolume(float volume)
    {
        MusicVolume = volume;
        if (!_isMuted)
        {
            MediaPlayer.Volume = _masterVolume * _musicVolume;
        }
    }

    public void Dispose()
    {
        foreach (var sound in _sounds.Values)
        {
            sound.Dispose();
        }
        _sounds.Clear();
        _music.Clear();
        MediaPlayer.Stop();
    }
}
