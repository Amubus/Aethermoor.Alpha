using System;
using System.IO;
using System.Collections.Generic;

namespace FallenEmpire.Client.Systems
{
    public class ErrorHandler
    {
        private static ErrorHandler? _instance;
        public static ErrorHandler Instance => _instance ??= new ErrorHandler();

        private readonly string _logDirectory;
        private readonly string _errorLogFile;
        private readonly object _lock = new();

        public ErrorHandler()
        {
            _logDirectory = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "logs", "errors");
            Directory.CreateDirectory(_logDirectory);
            _errorLogFile = Path.Combine(_logDirectory, $"errors_{DateTime.Now:yyyyMMdd}.log");
        }

        public void LogError(string source, Exception ex, Dictionary<string, object>? context = null)
        {
            lock (_lock)
            {
                var timestamp = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss.fff");
                var logEntry = $"\n[{timestamp}] ERROR in {source}\n" +
                             $"  Exception: {ex.GetType().Name}\n" +
                             $"  Message: {ex.Message}\n" +
                             $"  Stack Trace:\n{ex.StackTrace}\n";

                if (context != null)
                {
                    logEntry += "  Context:\n";
                    foreach (var kvp in context)
                    {
                        logEntry += $"    {kvp.Key}: {kvp.Value}\n";
                    }
                }

                try
                {
                    File.AppendAllText(_errorLogFile, logEntry);
                }
                catch { }
            }
        }

        public void LogWarning(string source, string message, Dictionary<string, object>? context = null)
        {
            lock (_lock)
            {
                var timestamp = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss.fff");
                var logEntry = $"\n[{timestamp}] WARNING in {source}\n" +
                             $"  Message: {message}\n";

                if (context != null)
                {
                    logEntry += "  Context:\n";
                    foreach (var kvp in context)
                    {
                        logEntry += $"    {kvp.Key}: {kvp.Value}\n";
                    }
                }

                try
                {
                    File.AppendAllText(_errorLogFile, logEntry);
                }
                catch { }
            }
        }

        public void LogInfo(string source, string message)
        {
            var logDir = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "logs");
            Directory.CreateDirectory(logDir);
            var logFile = Path.Combine(logDir, $"game_{DateTime.Now:yyyyMMdd}.log");
            
            lock (_lock)
            {
                try
                {
                    File.AppendAllText(logFile, $"[{DateTime.Now:HH:mm:ss}] {source}: {message}\n");
                }
                catch { }
            }
        }

        public T SafeExecute<T>(Func<T> action, string source, T defaultValue = default!)
        {
            try
            {
                return action();
            }
            catch (Exception ex)
            {
                LogError(source, ex);
                return defaultValue;
            }
        }

        public void SafeExecute(Action action, string source)
        {
            try
            {
                action();
            }
            catch (Exception ex)
            {
                LogError(source, ex);
            }
        }

        public T? SafeExecute<T>(Func<T?> action, string source) where T : class
        {
            try
            {
                return action();
            }
            catch (Exception ex)
            {
                LogError(source, ex);
                return null;
            }
        }

        public int SafeExecute(Func<int> action, string source, int defaultValue = -1)
        {
            try
            {
                return action();
            }
            catch (Exception ex)
            {
                LogError(source, ex);
                return defaultValue;
            }
        }

        public bool SafeExecute(Func<bool> action, string source, bool defaultValue = false)
        {
            try
            {
                return action();
            }
            catch (Exception ex)
            {
                LogError(source, ex);
                return defaultValue;
            }
        }
    }

    public class NetworkErrorHandler
    {
        private readonly ErrorHandler _errorHandler = ErrorHandler.Instance;

        public void HandleConnectionError(Exception ex, string serverAddress)
        {
            _errorHandler.LogError("Network", ex, new Dictionary<string, object>
            {
                { "Server", serverAddress },
                { "Action", "Connection" }
            });
        }

        public void HandlePacketError(Exception ex, string packetType)
        {
            _errorHandler.LogWarning("Network", $"Packet error: {packetType}", new Dictionary<string, object>
            {
                { "PacketType", packetType }
            });
        }

        public void HandleTimeout(string operation)
        {
            _errorHandler.LogWarning("Network", $"Operation timeout: {operation}");
        }
    }

    public class GameErrorHandler
    {
        private readonly ErrorHandler _errorHandler = ErrorHandler.Instance;

        public void HandlePlayerError(Exception ex, int playerId)
        {
            _errorHandler.LogError("Player", ex, new Dictionary<string, object>
            {
                { "PlayerId", playerId }
            });
        }

        public void HandleCombatError(Exception ex, string combatAction)
        {
            _errorHandler.LogError("Combat", ex, new Dictionary<string, object>
            {
                { "Action", combatAction }
            });
        }

        public void HandleSaveError(Exception ex, string saveType)
        {
            _errorHandler.LogError("Save", ex, new Dictionary<string, object>
            {
                { "SaveType", saveType }
            });
        }

        public void HandleLoadError(Exception ex, string loadType)
        {
            _errorHandler.LogError("Load", ex, new Dictionary<string, object>
            {
                { "LoadType", loadType }
            });
        }

        public void HandleRenderError(Exception ex, string renderOperation)
        {
            _errorHandler.LogError("Render", ex, new Dictionary<string, object>
            {
                { "Operation", renderOperation }
            });
        }
    }

    public class ServerErrorHandler
    {
        private readonly ErrorHandler _errorHandler = ErrorHandler.Instance;

        public void HandleDatabaseError(Exception ex, string operation)
        {
            _errorHandler.LogError("Database", ex, new Dictionary<string, object>
            {
                { "Operation", operation }
            });
        }

        public void HandleAuthenticationError(Exception ex, string username)
        {
            _errorHandler.LogWarning("Auth", $"Auth error for user: {username}", new Dictionary<string, object>
            {
                { "Username", username }
            });
        }

        public void HandleValidationError(string field, string message)
        {
            _errorHandler.LogWarning("Validation", $"Validation failed: {field} - {message}");
        }

        public void HandleAntiCheatViolation(int playerId, string violation)
        {
            _errorHandler.LogWarning("AntiCheat", $"Violation: {violation}", new Dictionary<string, object>
            {
                { "PlayerId", playerId },
                { "Violation", violation }
            });
        }

        public void HandleRateLimit(int playerId, string action)
        {
            _errorHandler.LogWarning("RateLimit", $"Rate limit exceeded", new Dictionary<string, object>
            {
                { "PlayerId", playerId },
                { "Action", action }
            });
        }
    }
}
