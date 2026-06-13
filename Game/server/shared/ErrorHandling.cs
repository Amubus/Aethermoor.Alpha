using System;
using System.IO;
using System.Collections.Generic;

namespace FallenEmpire.Server.Shared
{
    public enum ServerLogLevel
    {
        Debug,
        Information,
        Warning,
        Error,
        Critical
    }

    public class GlobalExceptionHandler
    {
        private static readonly string _logDirectory;
        private static readonly object _lock = new();

        static GlobalExceptionHandler()
        {
            _logDirectory = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "logs", "server_errors");
            Directory.CreateDirectory(_logDirectory);
        }

        public async Task InvokeAsync(string url, string method)
        {
            try
            {
            }
            catch (Exception ex)
            {
                LogToFile(ex, url, method);
            }
        }

        private void LogToFile(Exception ex, string url, string method)
        {
            lock (_lock)
            {
                try
                {
                    var logFile = Path.Combine(_logDirectory, $"server_{DateTime.Now:yyyyMMdd}.log");
                    var logEntry = $"\n[{DateTime.Now:yyyy-MM-dd HH:mm:ss.fff}] " +
                                 $"URL: {url} " +
                                 $"Method: {method}\n" +
                                 $"Exception: {ex.GetType().Name}\n" +
                                 $"Message: {ex.Message}\n" +
                                 $"StackTrace: {ex.StackTrace}\n";

                    File.AppendAllText(logFile, logEntry);
                }
                catch { }
            }
        }
    }

    public static class GlobalExceptionHandlerExtensions
    {
        public static void UseGlobalExceptionHandler() { }
    }

    public class InputValidation
    {
        private static readonly Dictionary<string, Func<string, bool>> _validators = new()
        {
            { "username", s => !string.IsNullOrWhiteSpace(s) && s.Length >= 3 && s.Length <= 20 },
            { "email", s => !string.IsNullOrWhiteSpace(s) && s.Contains("@") },
            { "password", s => !string.IsNullOrWhiteSpace(s) && s.Length >= 8 },
            { "character_name", s => !string.IsNullOrWhiteSpace(s) && s.Length >= 2 && s.Length <= 30 },
            { "chat_message", s => !string.IsNullOrWhiteSpace(s) && s.Length <= 500 }
        };

        public static bool Validate(string field, string value)
        {
            if (_validators.TryGetValue(field, out var validator))
            {
                return validator(value);
            }
            return true;
        }

        public static string? GetValidationError(string field, string value)
        {
            if (!_validators.TryGetValue(field, out var validator))
            {
                return null;
            }

            if (!validator(value))
            {
                return field switch
                {
                    "username" => "Username must be 3-20 characters",
                    "email" => "Invalid email format",
                    "password" => "Password must be at least 8 characters",
                    "character_name" => "Character name must be 2-30 characters",
                    "chat_message" => "Message too long (max 500 chars)",
                    _ => "Invalid input"
                };
            }

            return null;
        }
    }

    public class RateLimiter
    {
        private readonly Dictionary<string, List<DateTime>> _requestHistory = new();
        private readonly int _maxRequests;
        private readonly int _timeWindowSeconds;
        private readonly object _lock = new();

        public RateLimiter(int maxRequests = 100, int timeWindowSeconds = 60)
        {
            _maxRequests = maxRequests;
            _timeWindowSeconds = timeWindowSeconds;
        }

        public bool IsAllowed(string identifier)
        {
            lock (_lock)
            {
                var now = DateTime.UtcNow;
                var cutoff = now.AddSeconds(-_timeWindowSeconds);

                if (!_requestHistory.ContainsKey(identifier))
                {
                    _requestHistory[identifier] = new List<DateTime>();
                }

                _requestHistory[identifier].RemoveAll(t => t < cutoff);

                if (_requestHistory[identifier].Count >= _maxRequests)
                {
                    return false;
                }

                _requestHistory[identifier].Add(now);
                return true;
            }
        }

        public void Clear(string identifier)
        {
            lock (_lock)
            {
                _requestHistory.Remove(identifier);
            }
        }
    }

    public class ServerLogger
    {
        private static readonly string _logDirectory;
        private static readonly object _lock = new();

        static ServerLogger()
        {
            _logDirectory = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "logs");
            Directory.CreateDirectory(_logDirectory);
        }

        public static void Log(string category, string message, ServerLogLevel level = ServerLogLevel.Information)
        {
            var logFile = Path.Combine(_logDirectory, $"server_{DateTime.Now:yyyyMMdd}.log");
            var logEntry = $"[{DateTime.Now:yyyy-MM-dd HH:mm:ss}] [{level}] [{category}] {message}\n";

            lock (_lock)
            {
                try
                {
                    File.AppendAllText(logFile, logEntry);
                }
                catch { }
            }
        }

        public static void LogError(string category, string message, Exception? ex = null)
        {
            var messageWithEx = ex != null ? $"{message}\n{ex.Message}\n{ex.StackTrace}" : message;
            Log(category, messageWithEx, ServerLogLevel.Error);
        }

        public static void LogWarning(string category, string message)
        {
            Log(category, message, ServerLogLevel.Warning);
        }

        public static void LogDebug(string category, string message)
        {
            Log(category, message, ServerLogLevel.Debug);
        }
    }
}
