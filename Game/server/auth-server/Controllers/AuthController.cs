using System;
using System.Collections.Generic;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Mvc;
using Microsoft.IdentityModel.Tokens;
using FallenEmpire.Shared.Models;

namespace FallenEmpire.Auth.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuthController : ControllerBase
{
    private readonly IAuthService _authService;
    private readonly ITokenService _tokenService;
    private readonly IGeoIPService _geoIPService;
    private readonly IEmailService _emailService;

    public AuthController(
        IAuthService authService, 
        ITokenService tokenService,
        IGeoIPService geoIPService,
        IEmailService emailService)
    {
        _authService = authService;
        _tokenService = tokenService;
        _geoIPService = geoIPService;
        _emailService = emailService;
    }

    [HttpPost("register")]
    public async Task<IActionResult> Register([FromBody] RegisterRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Email) || string.IsNullOrWhiteSpace(request.Password))
            return BadRequest("Email and password are required");

        if (request.Password.Length < 8)
            return BadRequest("Password must be at least 8 characters");

        if (!IsEmailValid(request.Email))
            return BadRequest("Invalid email format");

        var ipAddress = HttpContext.Connection.RemoteIpAddress?.ToString();
        if (!_geoIPService.IsAllowed(ipAddress))
            return StatusCode(403, "Access denied from your region");

        if (await _authService.IsEmailTaken(request.Email))
            return BadRequest("Email already registered");

        var user = await _authService.CreateUserAsync(request.Email, request.Username, request.Password);
        
        var token = _tokenService.GenerateToken(user);
        
        return Ok(new AuthResponse { Token = token, UserId = user.Id, Username = user.Username });
    }

    [HttpPost("login")]
    public async Task<IActionResult> Login([FromBody] LoginRequest request)
    {
        var ipAddress = HttpContext.Connection.RemoteIpAddress?.ToString();
        
        if (await _authService.IsAccountLocked(request.Email))
            return StatusCode(423, "Account is temporarily locked");

        var user = await _authService.ValidateCredentialsAsync(request.Email, request.Password);
        
        if (user == null)
        {
            await _authService.RecordFailedLogin(request.Email, ipAddress);
            return Unauthorized("Invalid credentials");
        }

        await _authService.RecordSuccessfulLogin(user.Id, ipAddress);
        
        var token = _tokenService.GenerateToken(user);
        
        return Ok(new AuthResponse { Token = token, UserId = user.Id, Username = user.Username });
    }

    [HttpPost("logout")]
    public async Task<IActionResult> Logout([FromBody] LogoutRequest request)
    {
        await _tokenService.InvalidateToken(request.Token);
        return Ok();
    }

    [HttpPost("refresh-token")]
    public async Task<IActionResult> RefreshToken([FromBody] RefreshRequest request)
    {
        var user = await _tokenService.ValidateTokenAsync(request.Token);
        
        if (user == null)
            return Unauthorized("Invalid token");
        
        var newToken = _tokenService.GenerateToken(user);
        
        return Ok(new AuthResponse { Token = newToken, UserId = user.Id, Username = user.Username });
    }

    [HttpPost("password-reset-request")]
    public async Task<IActionResult> RequestPasswordReset([FromBody] PasswordResetRequest request)
    {
        var user = await _authService.GetUserByEmailAsync(request.Email);
        
        if (user == null)
            return Ok();
        
        var resetToken = _authService.GeneratePasswordResetToken(user.Id);
        await _emailService.SendPasswordResetEmail(user.Email, resetToken);
        
        return Ok();
    }

    [HttpPost("password-reset")]
    public async Task<IActionResult> ResetPassword([FromBody] PasswordResetConfirmRequest request)
    {
        var userId = _authService.ValidatePasswordResetToken(request.Token);
        
        if (userId == null)
            return BadRequest("Invalid or expired token");
        
        await _authService.ResetPasswordAsync(userId.Value, request.NewPassword);
        
        return Ok();
    }

    [HttpPost("2fa/setup")]
    public async Task<IActionResult> Setup2FA([FromBody] Setup2FARequest request)
    {
        var user = await _tokenService.ValidateTokenAsync(request.Token);
        
        if (user == null)
            return Unauthorized();
        
        var secret = Generate2FASecret();
        var qrCodeUrl = Generate2FASecretQR(user.Username, secret);
        
        await _authService.Store2FASecretAsync(user.Id, secret);
        
        return Ok(new TwoFASetupResponse { Secret = secret, QRCodeUrl = qrCodeUrl });
    }

    [HttpPost("2fa/verify")]
    public async Task<IActionResult> Verify2FA([FromBody] Verify2FARequest request)
    {
        var user = await _tokenService.ValidateTokenAsync(request.Token);
        
        if (user == null)
            return Unauthorized();
        
        var isValid = await _authService.Verify2FATokenAsync(user.Id, request.Code);
        
        if (!isValid)
            return BadRequest("Invalid code");
        
        await _authService.Enable2FAAsync(user.Id);
        
        return Ok();
    }

    [HttpGet("validate")]
    public async Task<IActionResult> Validate([FromHeader] string Authorization)
    {
        if (string.IsNullOrEmpty(Authorization))
            return Unauthorized();
        
        var token = Authorization.Replace("Bearer ", "");
        var user = await _tokenService.ValidateTokenAsync(token);
        
        if (user == null)
            return Unauthorized();
        
        return Ok(new { user.Id, user.Username, user.TwoFactorEnabled });
    }

    private bool IsEmailValid(string email)
    {
        try
        {
            var addr = new System.Net.Mail.MailAddress(email);
            return addr.Address == email;
        }
        catch
        {
            return false;
        }
    }

    private string Generate2FASecret()
    {
        var bytes = new byte[20];
        using var rng = RandomNumberGenerator.Create();
        rng.GetBytes(bytes);
        return Convert.ToBase64String(bytes);
    }

    private string Generate2FASecretQR(string username, string secret)
    {
        return $"otpauth://totp/FallenEmpire:{username}?secret={secret}&issuer=FallenEmpire";
    }
}

public class RegisterRequest
{
    public string Email { get; set; } = "";
    public string Username { get; set; } = "";
    public string Password { get; set; } = "";
}

public class LoginRequest
{
    public string Email { get; set; } = "";
    public string Password { get; set; } = "";
}

public class LogoutRequest
{
    public string Token { get; set; } = "";
}

public class RefreshRequest
{
    public string Token { get; set; } = "";
}

public class PasswordResetRequest
{
    public string Email { get; set; } = "";
}

public class PasswordResetConfirmRequest
{
    public string Token { get; set; } = "";
    public string NewPassword { get; set; } = "";
}

public class Setup2FARequest
{
    public string Token { get; set; } = "";
}

public class Verify2FARequest
{
    public string Token { get; set; } = "";
    public string Code { get; set; } = "";
}

public class AuthResponse
{
    public string Token { get; set; } = "";
    public Guid UserId { get; set; }
    public string Username { get; set; } = "";
}

public class TwoFASetupResponse
{
    public string Secret { get; set; } = "";
    public string QRCodeUrl { get; set; } = "";
}

public interface IAuthService
{
    Task<User> CreateUserAsync(string email, string username, string password);
    Task<User?> ValidateCredentialsAsync(string email, string password);
    Task<User?> GetUserByEmailAsync(string email);
    Task<bool> IsEmailTaken(string email);
    Task<bool> IsAccountLocked(string email);
    Task RecordFailedLogin(string email, string? ipAddress);
    Task RecordSuccessfulLogin(Guid userId, string? ipAddress);
    string GeneratePasswordResetToken(Guid userId);
    Guid? ValidatePasswordResetToken(string token);
    Task ResetPasswordAsync(Guid userId, string newPassword);
    Task Store2FASecretAsync(Guid userId, string secret);
    Task<bool> Verify2FATokenAsync(Guid userId, string code);
    Task Enable2FAAsync(Guid userId);
}

public interface ITokenService
{
    string GenerateToken(User user);
    Task<User?> ValidateTokenAsync(string token);
    Task InvalidateToken(string token);
}

public interface IGeoIPService
{
    bool IsAllowed(string? ipAddress);
}

public interface IEmailService
{
    Task SendPasswordResetEmail(string email, string token);
    Task Send2FACode(string email, string code);
    Task SendLoginAlert(string email, string ipAddress);
}