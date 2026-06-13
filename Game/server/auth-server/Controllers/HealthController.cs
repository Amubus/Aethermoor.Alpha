using Microsoft.AspNetCore.Mvc;

namespace FallenEmpire.AuthServer.Controllers;

[ApiController]
[Route("")]
public class HealthController : ControllerBase
{
    [HttpGet("health")]
    public IActionResult Health()
    {
        return Ok(new { status = "healthy", service = "auth-server", timestamp = DateTime.UtcNow });
    }

    [HttpGet("")]
    public IActionResult Root()
    {
        return Ok(new { 
            service = "Fallen Empire Auth Server",
            version = "1.0.0",
            endpoints = new[] { "/health", "/api/auth/register", "/api/auth/login" }
        });
    }
}