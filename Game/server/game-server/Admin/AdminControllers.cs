using Microsoft.AspNetCore.Mvc;

namespace FallenEmpire.Game.Admin;

[ApiController]
[Route("api/admin/[controller]")]
public class PlayersController : ControllerBase
{
    private readonly IAdminService _adminService;

    public PlayersController(IAdminService adminService)
    {
        _adminService = adminService;
    }

    [HttpGet]
    public async Task<IActionResult> GetPlayers([FromQuery] int page = 1, [FromQuery] int pageSize = 20)
    {
        var players = await _adminService.GetPlayersAsync(page, pageSize);
        return Ok(players);
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> GetPlayer(string id)
    {
        var player = await _adminService.GetPlayerAsync(id);
        if (player == null)
            return NotFound();
        return Ok(player);
    }

    [HttpPost("{id}/ban")]
    public async Task<IActionResult> BanPlayer(string id, [FromBody] BanRequest request)
    {
        await _adminService.BanPlayerAsync(id, request.Reason, request.Duration, request.Permanent);
        return Ok();
    }

    [HttpPost("{id}/unban")]
    public async Task<IActionResult> UnbanPlayer(string id)
    {
        await _adminService.UnbanPlayerAsync(id);
        return Ok();
    }

    [HttpPost("{id}/mute")]
    public async Task<IActionResult> MutePlayer(string id, [FromBody] MuteRequest request)
    {
        await _adminService.MutePlayerAsync(id, request.Duration, request.Reason);
        return Ok();
    }

    [HttpPost("{id}/teleport")]
    public async Task<IActionResult> TeleportPlayer(string id, [FromBody] TeleportRequest request)
    {
        await _adminService.TeleportPlayerAsync(id, request.ZoneId, request.X, request.Y);
        return Ok();
    }

    [HttpPost("{id}/edit-stats")]
    public async Task<IActionResult> EditPlayerStats(string id, [FromBody] EditStatsRequest request)
    {
        await _adminService.EditPlayerStatsAsync(id, request);
        return Ok();
    }

    [HttpPost("{id}/edit-inventory")]
    public async Task<IActionResult> EditPlayerInventory(string id, [FromBody] EditInventoryRequest request)
    {
        await _adminService.EditPlayerInventoryAsync(id, request);
        return Ok();
    }

    [HttpPost("{id}/reset")]
    public async Task<IActionResult> ResetPlayer(string id)
    {
        await _adminService.ResetPlayerAsync(id);
        return Ok();
    }

    [HttpPost("{id}/force-logout")]
    public async Task<IActionResult> ForceLogout(string id)
    {
        await _adminService.ForceLogoutAsync(id);
        return Ok();
    }
}

[ApiController]
[Route("api/admin/[controller]")]
public class ServerController : ControllerBase
{
    private readonly IServerManager _serverManager;

    public ServerController(IServerManager serverManager)
    {
        _serverManager = serverManager;
    }

    [HttpGet]
    public async Task<IActionResult> GetServers()
    {
        var servers = await _serverManager.GetServersAsync();
        return Ok(servers);
    }

    [HttpPost("{id}/start")]
    public async Task<IActionResult> StartServer(string id)
    {
        await _serverManager.StartServerAsync(id);
        return Ok();
    }

    [HttpPost("{id}/stop")]
    public async Task<IActionResult> StopServer(string id)
    {
        await _serverManager.StopServerAsync(id);
        return Ok();
    }

    [HttpPost("{id}/restart")]
    public async Task<IActionResult> RestartServer(string id)
    {
        await _serverManager.RestartServerAsync(id);
        return Ok();
    }

    [HttpPost("start-new")]
    public async Task<IActionResult> StartNewServer([FromBody] StartNewServerRequest request)
    {
        var serverId = await _serverManager.StartNewServerAsync(request.BiomeId, request.Difficulty);
        return Ok(new { serverId });
    }
}

[ApiController]
[Route("api/admin/[controller]")]
public class ZonesController : ControllerBase
{
    private readonly IZoneControlService _zoneService;

    public ZonesController(IZoneControlService zoneService)
    {
        _zoneService = zoneService;
    }

    [HttpGet]
    public async Task<IActionResult> GetZones()
    {
        var zones = await _zoneService.GetAllZonesAsync();
        return Ok(zones);
    }

    [HttpGet("{biomeId}")]
    public async Task<IActionResult> GetZone(int biomeId)
    {
        var zone = await _zoneService.GetZoneAsync(biomeId);
        if (zone == null)
            return NotFound();
        return Ok(zone);
    }

    [HttpPost("{biomeId}/event")]
    public async Task<IActionResult> TriggerEvent(int biomeId, [FromBody] ZoneEventRequest request)
    {
        await _zoneService.TriggerEventAsync(biomeId, request.EventType, request.Duration);
        return Ok();
    }

    [HttpPost("{biomeId}/spawn-rate")]
    public async Task<IActionResult> SetSpawnRate(int biomeId, [FromBody] SpawnRateRequest request)
    {
        await _zoneService.SetSpawnRateAsync(biomeId, request.Rate, request.EliteRate, request.RareRate);
        return Ok();
    }

    [HttpPost("{biomeId}/loot")]
    public async Task<IActionResult> SetLootRate(int biomeId, [FromBody] LootRateRequest request)
    {
        await _zoneService.SetLootRateAsync(biomeId, request.Quantity, request.QualityMultiplier);
        return Ok();
    }

    [HttpPost("{biomeId}/daynight")]
    public async Task<IActionResult> SetDayNight(int biomeId, [FromBody] DayNightRequest request)
    {
        await _zoneService.SetDayNightAsync(biomeId, request.CurrentTime, request.DayLength, request.NightLength);
        return Ok();
    }

    [HttpPost("{biomeId}/weather")]
    public async Task<IActionResult> SetWeather(int biomeId, [FromBody] WeatherRequest request)
    {
        await _zoneService.SetWeatherAsync(biomeId, request.WeatherType, request.Intensity);
        return Ok();
    }

    [HttpPost("{biomeId}/preset")]
    public async Task<IActionResult> SavePreset(int biomeId, [FromBody] SavePresetRequest request)
    {
        await _zoneService.SavePresetAsync(biomeId, request.PresetName);
        return Ok();
    }

    [HttpPost("apply-preset")]
    public async Task<IActionResult> ApplyPreset([FromBody] ApplyPresetRequest request)
    {
        await _zoneService.ApplyPresetAsync(request.PresetName, request.BiomeIds);
        return Ok();
    }

    [HttpPost("global-event")]
    public async Task<IActionResult> TriggerGlobalEvent([FromBody] GlobalEventRequest request)
    {
        await _zoneService.TriggerGlobalEventAsync(request.EventType, request.Duration);
        return Ok();
    }

    [HttpPost("global-loot")]
    public async Task<IActionResult> SetGlobalLoot([FromBody] GlobalLootRequest request)
    {
        await _zoneService.SetGlobalLootRateAsync(request.Multiplier);
        return Ok();
    }
}

[ApiController]
[Route("api/admin/[controller]")]
public class ChatController : ControllerBase
{
    private readonly IChatModerationService _chatService;

    public ChatController(IChatModerationService chatService)
    {
        _chatService = chatService;
    }

    [HttpGet("logs")]
    public async Task<IActionResult> GetChatLogs([FromQuery] DateTime? start, [FromQuery] DateTime? end, [FromQuery] string? playerId)
    {
        var logs = await _chatService.GetChatLogsAsync(start, end, playerId);
        return Ok(logs);
    }

    [HttpPost("{playerId}/mute")]
    public async Task<IActionResult> MutePlayer(string playerId, [FromBody] MuteRequest request)
    {
        await _chatService.MutePlayerAsync(playerId, request.Duration, request.Reason);
        return Ok();
    }

    [HttpPost("{playerId}/ban")]
    public async Task<IActionResult> BanPlayer(string playerId, [FromBody] BanRequest request)
    {
        await _chatService.BanPlayerAsync(playerId, request.Reason, request.Permanent);
        return Ok();
    }

    [HttpPost("broadcast")]
    public async Task<IActionResult> BroadcastMessage([FromBody] BroadcastRequest request)
    {
        await _chatService.BroadcastMessageAsync(request.Message, request.Type);
        return Ok();
    }

    [HttpPost("filter-rules")]
    public async Task<IActionResult> UpdateFilterRules([FromBody] FilterRulesRequest request)
    {
        await _chatService.UpdateFilterRulesAsync(request.Rules);
        return Ok();
    }
}

[ApiController]
[Route("api/admin/[controller]")]
public class ErrorsController : ControllerBase
{
    private readonly IErrorTrackingService _errorService;

    public ErrorsController(IErrorTrackingService errorService)
    {
        _errorService = errorService;
    }

    [HttpGet]
    public async Task<IActionResult> GetErrors([FromQuery] DateTime? start, [FromQuery] DateTime? end, [FromQuery] string? severity)
    {
        var errors = await _errorService.GetErrorsAsync(start, end, severity);
        return Ok(errors);
    }

    [HttpGet("summary")]
    public async Task<IActionResult> GetErrorSummary()
    {
        var summary = await _errorService.GetErrorSummaryAsync();
        return Ok(summary);
    }

    [HttpPost("{errorId}/mark-fixed")]
    public async Task<IActionResult> MarkErrorFixed(string errorId, [FromBody] MarkFixedRequest request)
    {
        await _errorService.MarkErrorFixedAsync(errorId, request.FixedBy, request.FixNotes);
        return Ok();
    }

    [HttpPost("{errorId}/assign")]
    public async Task<IActionResult> AssignError(string errorId, [FromBody] AssignErrorRequest request)
    {
        await _errorService.AssignErrorAsync(errorId, request.Assignee);
        return Ok();
    }
}

[ApiController]
[Route("api/admin/[controller]")]
public class DashboardController : ControllerBase
{
    private readonly IAdminDashboardService _dashboardService;

    public DashboardController(IAdminDashboardService dashboardService)
    {
        _dashboardService = dashboardService;
    }

    [HttpGet]
    public async Task<IActionResult> GetDashboard()
    {
        var dashboard = await _dashboardService.GetDashboardDataAsync();
        return Ok(dashboard);
    }

    [HttpGet("metrics")]
    public async Task<IActionResult> GetMetrics([FromQuery] string? timeRange)
    {
        var metrics = await _dashboardService.GetMetricsAsync(timeRange);
        return Ok(metrics);
    }

    [HttpPost("announcement")]
    public async Task<IActionResult> CreateAnnouncement([FromBody] AnnouncementRequest request)
    {
        await _dashboardService.CreateAnnouncementAsync(request.Message, request.Type, request.Duration);
        return Ok();
    }
}

// Request classes
public class BanRequest { public string Reason { get; set; } = ""; public int Duration { get; set; } public bool Permanent { get; set; } }
public class MuteRequest { public int Duration { get; set; } public string Reason { get; set; } = ""; }
public class TeleportRequest { public int ZoneId { get; set; } public float X { get; set; } public float Y { get; set; } }
public class EditStatsRequest { public int? Level { get; set; } public long? Gold { get; set; } public Dictionary<string, float>? Stats { get; set; } }
public class EditInventoryRequest { public string? AddItem { get; set; } public string? RemoveItem { get; set; } }
public class StartNewServerRequest { public int BiomeId { get; set; } public int Difficulty { get; set; } }
public class ZoneEventRequest { public string EventType { get; set; } = ""; public int Duration { get; set; } }
public class SpawnRateRequest { public float Rate { get; set; } public float EliteRate { get; set; } public float RareRate { get; set; } }
public class LootRateRequest { public float Quantity { get; set; } public float QualityMultiplier { get; set; } }
public class DayNightRequest { public string CurrentTime { get; set; } = ""; public int DayLength { get; set; } public int NightLength { get; set; } }
public class WeatherRequest { public string WeatherType { get; set; } = ""; public float Intensity { get; set; } }
public class SavePresetRequest { public string PresetName { get; set; } = ""; }
public class ApplyPresetRequest { public string PresetName { get; set; } = ""; public List<int>? BiomeIds { get; set; } }
public class GlobalEventRequest { public string EventType { get; set; } = ""; public int Duration { get; set; } }
public class GlobalLootRequest { public float Multiplier { get; set; } }
public class BroadcastRequest { public string Message { get; set; } = ""; public string Type { get; set; } = ""; }
public class FilterRulesRequest { public List<string> Rules { get; set; } = new(); }
public class MarkFixedRequest { public string FixedBy { get; set; } = ""; public string FixNotes { get; set; } = ""; }
public class AssignErrorRequest { public string Assignee { get; set; } = ""; }
public class AnnouncementRequest { public string Message { get; set; } = ""; public string Type { get; set; } = ""; public int Duration { get; set; } }

// Service interfaces
public interface IAdminService { Task<object> GetPlayersAsync(int page, int pageSize); Task<object> GetPlayerAsync(string id); Task BanPlayerAsync(string id, string reason, int duration, bool permanent); Task UnbanPlayerAsync(string id); Task MutePlayerAsync(string id, int duration, string reason); Task TeleportPlayerAsync(string id, int zoneId, float x, float y); Task EditPlayerStatsAsync(string id, EditStatsRequest request); Task EditPlayerInventoryAsync(string id, EditInventoryRequest request); Task ResetPlayerAsync(string id); Task ForceLogoutAsync(string id); }
public interface IServerManager { Task<object> GetServersAsync(); Task StartServerAsync(string id); Task StopServerAsync(string id); Task RestartServerAsync(string id); Task<string> StartNewServerAsync(int biomeId, int difficulty); }
public interface IZoneControlService { Task<object> GetAllZonesAsync(); Task<object> GetZoneAsync(int biomeId); Task TriggerEventAsync(int biomeId, string eventType, int duration); Task SetSpawnRateAsync(int biomeId, float rate, float eliteRate, float rareRate); Task SetLootRateAsync(int biomeId, float quantity, float qualityMultiplier); Task SetDayNightAsync(int biomeId, string currentTime, int dayLength, int nightLength); Task SetWeatherAsync(int biomeId, string weatherType, float intensity); Task SavePresetAsync(int biomeId, string presetName); Task ApplyPresetAsync(string presetName, List<int>? biomeIds); Task TriggerGlobalEventAsync(string eventType, int duration); Task SetGlobalLootRateAsync(float multiplier); }
public interface IChatModerationService { Task<object> GetChatLogsAsync(DateTime? start, DateTime? end, string? playerId); Task MutePlayerAsync(string playerId, int duration, string reason); Task BanPlayerAsync(string playerId, string reason, bool permanent); Task BroadcastMessageAsync(string message, string type); Task UpdateFilterRulesAsync(List<string> rules); }
public interface IErrorTrackingService { Task<object> GetErrorsAsync(DateTime? start, DateTime? end, string? severity); Task<object> GetErrorSummaryAsync(); Task MarkErrorFixedAsync(string errorId, string fixedBy, string fixNotes); Task AssignErrorAsync(string errorId, string assignee); }
public interface IAdminDashboardService { Task<object> GetDashboardDataAsync(); Task<object> GetMetricsAsync(string? timeRange); Task CreateAnnouncementAsync(string message, string type, int duration); }