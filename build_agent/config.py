"""
Aethermoor Build Agent — Configuration
Edit this file or set environment variables before running.
"""

import os

# ─── Server connection ────────────────────────────────────────────────────────

SERVER_URL  = os.environ.get('AM_SERVER_URL',  'https://aethermoor.tech')
AGENT_KEY   = os.environ.get('AM_AGENT_KEY',   '')   # set this! from Admin → Builds → Agents
AGENT_NAME  = os.environ.get('AM_AGENT_NAME',  'Windows Build Agent')

# ─── Build environment ────────────────────────────────────────────────────────

# Root of the Aethermoor source checkout (where launcher/ lives)
PROJECT_ROOT = os.environ.get('AM_PROJECT_ROOT', os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))
LAUNCHER_DIR = os.path.join(PROJECT_ROOT, 'launcher')

# Where to store releases/ before uploading
RELEASES_DIR = os.path.join(PROJECT_ROOT, 'releases')

# ─── Polling ─────────────────────────────────────────────────────────────────

POLL_INTERVAL_SEC  = int(os.environ.get('AM_POLL_INTERVAL',  '60'))   # seconds between queue polls
BUILD_TIMEOUT_SEC  = int(os.environ.get('AM_BUILD_TIMEOUT',  '1800')) # 30 min max per build

# ─── Upload ───────────────────────────────────────────────────────────────────

# If the server serves files from a releases/ subdir of public_html, set this
# to the public URL prefix. Agents upload via SSH/SFTP or cPanel File Manager;
# the agent records the expected URL but does not upload by HTTP (file is large).
# For local testing the agent copies to PROJECT_ROOT/releases/.
RELEASES_PUBLIC_URL = os.environ.get('AM_RELEASES_URL', f'{SERVER_URL}/releases')

# FTP/SFTP upload (optional — set to upload artifacts automatically)
SFTP_HOST     = os.environ.get('AM_SFTP_HOST',  '')
SFTP_PORT     = int(os.environ.get('AM_SFTP_PORT', '22'))
SFTP_USER     = os.environ.get('AM_SFTP_USER',  '')
SFTP_PASS     = os.environ.get('AM_SFTP_PASS',  '')
SFTP_ROOT     = os.environ.get('AM_SFTP_ROOT',  '/public_html/releases')

# ─── Retry / resilience ───────────────────────────────────────────────────────

MAX_RETRIES       = int(os.environ.get('AM_MAX_RETRIES',  '3'))
RETRY_DELAY_SEC   = int(os.environ.get('AM_RETRY_DELAY',  '10'))
LOG_CHUNK_SIZE    = int(os.environ.get('AM_LOG_CHUNK',    '50'))   # lines per log upload batch
