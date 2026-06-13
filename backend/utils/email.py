"""
Aethermoor - Email Utility

Handles sending emails for:
- Account verification
- Password reset
- 2FA codes
- Admin notifications
"""

import os
import smtplib
import logging
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from datetime import datetime, timedelta

logger = logging.getLogger(__name__)


class EmailConfig:
    """Email configuration from environment or config file."""
    
    _instance = None
    
    def __init__(self):
        self.enabled = os.environ.get('EMAIL_ENABLED', 'false').lower() == 'true'
        self.smtp_host = os.environ.get('SMTP_HOST', 'smtp.gmail.com')
        self.smtp_port = int(os.environ.get('SMTP_PORT', '587'))
        self.smtp_user = os.environ.get('SMTP_USER', '')
        self.smtp_password = os.environ.get('SMTP_PASSWORD', '')
        self.smtp_use_tls = os.environ.get('SMTP_USE_TLS', 'true').lower() == 'true'
        self.from_email = os.environ.get('EMAIL_FROM', self.smtp_user)
        self.from_name = os.environ.get('EMAIL_FROM_NAME', 'Aethermoor')
        self.reply_to = os.environ.get('EMAIL_REPLY_TO', self.smtp_user)
    
    @classmethod
    def get_instance(cls):
        if cls._instance is None:
            cls._instance = cls()
        return cls._instance
    
    def is_configured(self):
        """Check if email is properly configured."""
        return self.enabled and bool(self.smtp_user and self.smtp_password)


def load_email_config():
    """Load email config from environment variables or config file."""
    config = EmailConfig.get_instance()
    
    # Check for config file in backend/data directory
    backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    email_config_file = os.path.join(backend_dir, 'data', 'email_config.json')
    
    if os.path.exists(email_config_file):
        import json
        with open(email_config_file, 'r') as f:
            cfg = json.load(f)
            config.enabled = cfg.get('enabled', config.enabled)
            config.smtp_host = cfg.get('smtp_host', config.smtp_host)
            config.smtp_port = cfg.get('smtp_port', config.smtp_port)
            config.smtp_user = cfg.get('smtp_user', config.smtp_user)
            config.smtp_password = cfg.get('smtp_password', config.smtp_password)
            config.smtp_use_tls = cfg.get('smtp_use_tls', config.smtp_use_tls)
            config.from_email = cfg.get('from_email', config.from_email)
            config.from_name = cfg.get('from_name', config.from_name)
            if 'reply_to' in cfg:
                config.reply_to = cfg['reply_to']
    
    return config


def send_email(to_email, subject, html_body, text_body=None):
    """
    Send an email.
    
    Args:
        to_email: Recipient email address
        subject: Email subject
        html_body: HTML content of the email
        text_body: Plain text fallback (optional)
    
    Returns:
        bool: True if sent successfully, False otherwise
    """
    config = load_email_config()
    
    if not config.is_configured():
        logger.warning(f"Email not configured. Would send to {to_email}: {subject}")
        return False
    
    try:
        # Create message
        msg = MIMEMultipart('alternative')
        msg['Subject'] = subject
        msg['From'] = f"{config.from_name} <{config.from_email}>"
        msg['To'] = to_email
        msg['Reply-To'] = config.reply_to
        
        # Add plain text version
        if text_body:
            msg.attach(MIMEText(text_body, 'plain'))
        
        # Add HTML version
        msg.attach(MIMEText(html_body, 'html'))
        
        # Send via SMTP
        with smtplib.SMTP(config.smtp_host, config.smtp_port) as server:
            if config.smtp_use_tls:
                server.starttls()
            
            if config.smtp_user and config.smtp_password:
                server.login(config.smtp_user, config.smtp_password)
            
            server.sendmail(config.from_email, [to_email], msg.as_string())
        
        logger.info(f"Email sent successfully to {to_email}: {subject}")
        return True
        
    except Exception as e:
        logger.error(f"Failed to send email to {to_email}: {e}")
        return False


def send_verification_email(to_email, username, token):
    """Send account verification email."""
    config = load_email_config()
    base_url = os.environ.get('BASE_URL', 'https://aethermoor.tech')
    
    verify_url = f"{base_url}/verify?token={token}"
    
    subject = "Verify Your Aethermoor Account"
    
    html_body = f"""
    <!DOCTYPE html>
    <html>
    <head>
        <style>
            body {{ font-family: Arial, sans-serif; background: #1a0a2e; color: #e0e0e0; padding: 20px; }}
            .container {{ max-width: 600px; margin: 0 auto; background: #16213e; border-radius: 10px; padding: 30px; }}
            h1 {{ color: #ffd700; }}
            .btn {{ display: inline-block; background: #4a90d9; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; margin: 20px 0; }}
            .footer {{ color: #888; font-size: 12px; margin-top: 20px; }}
        </style>
    </head>
    <body>
        <div class="container">
            <h1>AETHERMOOR</h1>
            <p>Hello {username},</p>
            <p>Thank you for registering! Please verify your email address by clicking the button below:</p>
            <a href="{verify_url}" class="btn">Verify Email</a>
            <p>Or copy this link into your browser:</p>
            <p style="word-break: break-all; color: #4a90d9;">{verify_url}</p>
            <p>This link expires in 24 hours.</p>
            <div class="footer">
                <p>If you didn't create an account, you can ignore this email.</p>
            </div>
        </div>
    </body>
    </html>
    """
    
    text_body = f"""
    AETHERMOOR
    
    Hello {username},
    
    Please verify your email by visiting this link:
    {verify_url}
    
    This link expires in 24 hours.
    
    If you didn't create an account, you can ignore this email.
    """
    
    return send_email(to_email, subject, html_body, text_body)


def send_password_reset_email(to_email, username, token):
    """Send password reset email."""
    base_url = os.environ.get('BASE_URL', 'https://aethermoor.tech')
    reset_url = f"{base_url}/reset-password?token={token}"
    
    subject = "Reset Your Aethermoor Password"
    
    html_body = f"""
    <!DOCTYPE html>
    <html>
    <head>
        <style>
            body {{ font-family: Arial, sans-serif; background: #1a0a2e; color: #e0e0e0; padding: 20px; }}
            .container {{ max-width: 600px; margin: 0 auto; background: #16213e; border-radius: 10px; padding: 30px; }}
            h1 {{ color: #ffd700; }}
            .btn {{ display: inline-block; background: #e74c3c; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; margin: 20px 0; }}
            .footer {{ color: #888; font-size: 12px; margin-top: 20px; }}
        </style>
    </head>
    <body>
        <div class="container">
            <h1>AETHERMOOR</h1>
            <p>Hello {username},</p>
            <p>We received a request to reset your password. Click the button below to set a new password:</p>
            <a href="{reset_url}" class="btn">Reset Password</a>
            <p>Or copy this link into your browser:</p>
            <p style="word-break: break-all; color: #4a90d9;">{reset_url}</p>
            <p>This link expires in 1 hour.</p>
            <div class="footer">
                <p>If you didn't request a password reset, you can safely ignore this email.</p>
            </div>
        </div>
    </body>
    </html>
    """
    
    text_body = f"""
    AETHERMOOR
    
    Hello {username},
    
    Reset your password by visiting this link:
    {reset_url}
    
    This link expires in 1 hour.
    
    If you didn't request a password reset, you can safely ignore this email.
    """
    
    return send_email(to_email, subject, html_body, text_body)


def send_2fa_code(to_email, username, code):
    """Send 2FA verification code."""
    subject = "Your Aethermoor 2FA Code"
    
    html_body = f"""
    <!DOCTYPE html>
    <html>
    <head>
        <style>
            body {{ font-family: Arial, sans-serif; background: #1a0a2e; color: #e0e0e0; padding: 20px; }}
            .container {{ max-width: 600px; margin: 0 auto; background: #16213e; border-radius: 10px; padding: 30px; text-align: center; }}
            h1 {{ color: #ffd700; }}
            .code {{ font-size: 32px; font-weight: bold; letter-spacing: 8px; color: #4a90d9; margin: 30px 0; }}
            .footer {{ color: #888; font-size: 12px; margin-top: 20px; }}
        </style>
    </head>
    <body>
        <div class="container">
            <h1>AETHERMOOR</h1>
            <p>Hello {username},</p>
            <p>Your verification code is:</p>
            <div class="code">{code}</div>
            <p>This code expires in 10 minutes.</p>
            <div class="footer">
                <p>If you didn't request this code, your account may be compromised. Please change your password immediately.</p>
            </div>
        </div>
    </body>
    </html>
    """
    
    text_body = f"""
    AETHERMOOR
    
    Hello {username},
    
    Your verification code is: {code}
    
    This code expires in 10 minutes.
    
    If you didn't request this code, your account may be compromised.
    """
    
    return send_email(to_email, subject, html_body, text_body)


def send_admin_notification(subject, message):
    """Send notification to admin(s)."""
    config = load_email_config()
    
    # Could be sent to multiple admins
    admin_emails = os.environ.get('ADMIN_EMAILS', config.from_email)
    
    html_body = f"""
    <!DOCTYPE html>
    <html>
    <head>
        <style>
            body {{ font-family: Arial, sans-serif; background: #1a0a2e; color: #e0e0e0; padding: 20px; }}
            .container {{ max-width: 600px; margin: 0 auto; background: #16213e; border-radius: 10px; padding: 30px; }}
            h1 {{ color: #ffd700; }}
            .alert {{ background: rgba(231, 76, 60, 0.2); border-left: 4px solid #e74c3c; padding: 15px; margin: 20px 0; }}
            .footer {{ color: #888; font-size: 12px; margin-top: 20px; }}
        </style>
    </head>
    <body>
        <div class="container">
            <h1>AETHERMOOR - Admin Notification</h1>
            <h2>{subject}</h2>
            <div class="alert">{message}</div>
            <div class="footer">
                <p>Sent from Aethermoor server at {os.environ.get('BASE_URL', 'unknown')}</p>
            </div>
        </div>
    </body>
    </html>
    """
    
    text_body = f"""
    AETHERMOOR - Admin Notification
    
    {subject}
    
    {message}
    
    Sent from Aethermoor server.
    """
    
    return send_email(admin_emails, f"[ADMIN] {subject}", html_body, text_body)
