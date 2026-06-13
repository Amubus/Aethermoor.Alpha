"""
Aethermoor - Client Compiler Routes

Admin endpoints for compiling the Windows game client executable.
"""

from flask import Blueprint, request, jsonify, Response
from utils.security import require_auth, admin_required
from utils.error_handler import ValidationError, NotFoundError
import subprocess
import os
import sys
import json
import tempfile
import shutil
from datetime import datetime

compiler_bp = Blueprint("compiler", __name__, url_prefix="/api/admin/compiler")

# Paths
BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PROJECT_ROOT = os.path.dirname(BACKEND_DIR)
WEBSITE_DIR = os.path.join(PROJECT_ROOT, "website")
DOWNLOADS_DIR = os.path.join(WEBSITE_DIR, "downloads")
LAUNCHER_SOURCE = os.path.join(DOWNLOADS_DIR, "Aethermoor")
BUILD_OUTPUT_DIR = os.path.join(LAUNCHER_SOURCE, "dist")


def check_python() -> dict:
    """Check if Python and required tools are available."""
    result = {
        "python_version": None,
        "pyinstaller_available": False,
        "last_build": None
    }
    
    try:
        # Check Python version
        python_proc = subprocess.run(
            [sys.executable, "--version"],
            capture_output=True,
            text=True,
            timeout=5
        )
        result["python_version"] = python_proc.stdout.strip() or python_proc.stderr.strip()
    except Exception as e:
        result["python_error"] = str(e)
    
    try:
        # Check if PyInstaller is available
        subprocess.run(
            ["pyinstaller", "--version"],
            capture_output=True,
            timeout=5
        )
        result["pyinstaller_available"] = True
    except Exception:
        pass
    
    # Check for last build
    exe_path = os.path.join(BUILD_OUTPUT_DIR, "Aethermoor.exe")
    if os.path.exists(exe_path):
        result["last_build"] = datetime.fromtimestamp(os.path.getmtime(exe_path)).isoformat()
        result["last_build_size"] = os.path.getsize(exe_path)
    
    return result


def get_existing_builds() -> list:
    """Get list of existing compiled builds."""
    builds = []
    
    if not os.path.exists(BUILD_OUTPUT_DIR):
        return builds
    
    for filename in os.listdir(BUILD_OUTPUT_DIR):
        filepath = os.path.join(BUILD_OUTPUT_DIR, filename)
        if os.path.isfile(filepath):
            builds.append({
                "name": filename,
                "path": f"/downloads/Aethermoor/dist/{filename}",
                "size": format_file_size(os.path.getsize(filepath)),
                "modified": datetime.fromtimestamp(os.path.getmtime(filepath)).isoformat()
            })
    
    return builds


def format_file_size(size: int) -> str:
    """Format file size in human-readable format."""
    for unit in ['B', 'KB', 'MB', 'GB']:
        if size < 1024:
            return f"{size:.1f} {unit}"
        size /= 1024
    return f"{size:.1f} TB"


@compiler_bp.route("/status", methods=["GET"])
@require_auth
@admin_required
def get_status():
    """Get compiler status and available builds."""
    status = check_python()
    status["downloads"] = get_existing_builds()
    return jsonify(status)


@compiler_bp.route("/build", methods=["POST"])
@require_auth
@admin_required
def build_executable():
    """
    Compile the Windows executable using PyInstaller.
    This is a streaming endpoint that yields progress updates.
    """
    from flask import stream_with_context
    
    data = request.get_json() or {}
    server_url = data.get("server_url", "https://aethermoor.tech")
    version = data.get("version", "0.1.0")
    
    def generate():
        yield json.dumps({"status": "starting", "message": "Initializing build..."}) + "\n"
        
        # Step 1: Prepare the launcher script with the correct server URL
        try:
            yield json.dumps({"status": "preparing", "message": "Preparing launcher script..."}) + "\n"
            
            # Create the launcher script content
            launcher_content = f'''"""
Aethermoor Game Client - Compiled Launcher
Version: {version}
Server: {server_url}
"""

import sys
import os
import json
import webbrowser
from pathlib import Path

CONFIG_FILE = "aethermoor_config.json"
VERSION = "{version}"

def get_config():
    """Load or create configuration."""
    config_path = Path(CONFIG_FILE)
    
    if config_path.exists():
        try:
            with open(config_path, 'r') as f:
                return json.load(f)
        except:
            pass
    
    return {{
        "server_url": "{server_url}",
        "launch_count": 0
    }}

def save_config(config):
    """Save configuration."""
    try:
        with open(CONFIG_FILE, 'w') as f:
            json.dump(config, f, indent=2)
    except Exception as e:
        print(f"Failed to save config: {{e}}")

def launch_game():
    """Launch the game in the default browser."""
    config = get_config()
    url = config.get('server_url', "{server_url}")
    if not url.startswith('http'):
        url = 'https://' + url
    if not url.endswith('/game'):
        url = url.rstrip('/') + '/game'
    
    config['launch_count'] = config.get('launch_count', 0) + 1
    save_config(config)
    
    print(f"Aethermoor v{{VERSION}}")
    print(f"Launching game at: {{url}}")
    
    webbrowser.open(url, new=2)

if __name__ == '__main__':
    args = sys.argv[1:]
    if args:
        config = get_config()
        config['server_url'] = args[0]
        save_config(config)
    launch_game()
'''
            
            # Write the launcher script
            launcher_path = os.path.join(LAUNCHER_SOURCE, "aethermoor_simple.py")
            with open(launcher_path, 'w') as f:
                f.write(launcher_content)
            
            yield json.dumps({"status": "prepared", "message": "Launcher script prepared"}) + "\n"
            
        except Exception as e:
            yield json.dumps({"status": "error", "error": f"Failed to prepare script: {str(e)}"}) + "\n"
            return
        
        # Step 2: Check for Python and PyInstaller
        yield json.dumps({"status": "checking", "message": "Checking Python and PyInstaller...", "progress": 10}) + "\n"
        
        try:
            subprocess.run([sys.executable, "--version"], capture_output=True, check=True, timeout=5)
        except Exception as e:
            yield json.dumps({"status": "error", "error": f"Python not found: {str(e)}"}) + "\n"
            return
        
        try:
            subprocess.run(["pyinstaller", "--version"], capture_output=True, check=True, timeout=5)
        except Exception:
            yield json.dumps({"status": "installing", "message": "Installing PyInstaller...", "progress": 15}) + "\n"
            try:
                subprocess.run(
                    [sys.executable, "-m", "pip", "install", "pyinstaller"],
                    capture_output=True,
                    timeout=120
                )
                yield json.dumps({"status": "installed", "message": "PyInstaller installed", "progress": 20}) + "\n"
            except Exception as e:
                yield json.dumps({"status": "error", "error": f"Failed to install PyInstaller: {str(e)}"}) + "\n"
                return
        
        # Step 3: Create version file
        yield json.dumps({"status": "creating", "message": "Creating version file...", "progress": 25}) + "\n"
        
        version_content = f'''VSVersionInfo(
    ffi=FixedFileInfo(
        filevers=({version.replace('.', ', ')}, 0),
        prodvers=({version.replace('.', ', ')}, 0),
        mask=0x3f,
        flags=0x0,
        OS=0x40004,
        fileType=0x1,
        subtype=0x0,
        date=(0, 0)
    ),
    kids=[
        StringFileInfo(
            [
                StringTable(
                    u'040904B0',
                    [
                        StringStruct(u'CompanyName', u'Aethermoor'),
                        StringStruct(u'FileDescription', u'Aethermoor Game Client'),
                        StringStruct(u'FileVersion', u'{version}'),
                        StringStruct(u'InternalName', u'Aethermoor'),
                        StringStruct(u'LegalCopyright', u'Copyright 2024 Aethermoor'),
                        StringStruct(u'OriginalFilename', u'Aethermoor.exe'),
                        StringStruct(u'ProductName', u'Aethermoor'),
                        StringStruct(u'ProductVersion', u'{version}'),
                    ]
                )
            ]
        ),
        VarFileInfo([VarStruct(u'Translation', [1033, 1200])])
    ]
)
'''
        version_path = os.path.join(LAUNCHER_SOURCE, "version.txt")
        with open(version_path, 'w') as f:
            f.write(version_content)
        
        # Step 4: Compile with PyInstaller
        yield json.dumps({"status": "building", "message": "Compiling executable...", "progress": 30}) + "\n"
        
        # Create output directory
        os.makedirs(BUILD_OUTPUT_DIR, exist_ok=True)
        
        # Run PyInstaller
        process = subprocess.Popen(
            [
                sys.executable, "-m", "PyInstaller",
                "--onefile",
                "--console",
                "--name=Aethermoor",
                f"--distpath={BUILD_OUTPUT_DIR}",
                f"--specpath={LAUNCHER_SOURCE}",
                f"--version-file={version_path}",
                "--noconfirm",
                launcher_path
            ],
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True
        )
        
        output_lines = []
        for line in iter(process.stdout.readline, ''):
            if line:
                output_lines.append(line.strip())
                
                # Parse progress from PyInstaller output
                if "copying" in line.lower():
                    yield json.dumps({"status": "building", "message": line.strip(), "progress": 50}) + "\n"
                elif "graphing" in line.lower():
                    yield json.dumps({"status": "building", "message": "Analyzing dependencies...", "progress": 60}) + "\n"
                elif "writing" in line.lower():
                    yield json.dumps({"status": "building", "message": "Writing executable...", "progress": 80}) + "\n"
                elif "completed" in line.lower():
                    yield json.dumps({"status": "building", "message": "Build completed!", "progress": 95}) + "\n"
        
        process.wait()
        
        if process.returncode != 0:
            error_output = "\n".join(output_lines[-10:])
            yield json.dumps({"status": "error", "error": f"Build failed with code {process.returncode}\n{error_output}"}) + "\n"
            return
        
        # Step 5: Verify the output
        yield json.dumps({"status": "verifying", "message": "Verifying build...", "progress": 98}) + "\n"
        
        exe_path = os.path.join(BUILD_OUTPUT_DIR, "Aethermoor.exe")
        if os.path.exists(exe_path):
            file_size = os.path.getsize(exe_path)
            
            # Copy to downloads root for easy access
            root_exe = os.path.join(DOWNLOADS_DIR, "Aethermoor.exe")
            shutil.copy2(exe_path, root_exe)
            
            yield json.dumps({
                "status": "complete",
                "message": "Build successful!",
                "progress": 100,
                "output_path": f"/downloads/Aethermoor/dist/Aethermoor.exe",
                "filename": "Aethermoor.exe",
                "file_size": format_file_size(file_size)
            }) + "\n"
        else:
            yield json.dumps({"status": "error", "error": "Executable not found after build"}) + "\n"
    
    return Response(
        stream_with_context(generate()),
        mimetype='application/json',
        headers={'Cache-Control': 'no-cache'}
    )


@compiler_bp.route("/build-installer", methods=["POST"])
@require_auth
@admin_required
def build_installer():
    """
    Build a Windows installer package using NSIS.
    This creates a proper installer .exe that users can run.
    """
    from flask import stream_with_context
    
    data = request.get_json() or {}
    server_url = data.get("server_url", "https://aethermoor.tech")
    version = data.get("version", "0.1.0")
    
    def generate():
        yield json.dumps({"status": "starting", "message": "Initializing installer build..."}) + "\n"
        
        # Check if we have the base .exe
        exe_path = os.path.join(BUILD_OUTPUT_DIR, "Aethermoor.exe")
        exe_path_for_nsis = exe_path.replace('\\', '/')
        if not os.path.exists(exe_path):
            yield json.dumps({"status": "error", "error": "Base executable not found. Build the .exe first using Build Executable."}) + "\n"
            return
        
        yield json.dumps({"status": "preparing", "message": "Preparing installer script...", "progress": 20}) + "\n"
        
        try:
            # Create NSIS script
            nsis_script = f'''; Aethermoor Installer Script
; Version {version}

!include "MUI2.nsh"

; General
Name "Aethermoor"
OutFile "Aethermoor-Setup-{version}.exe"
InstallDir "${{PROGRAMFILES}}\\Aethermoor"
InstallDirRegKey HKLM "Software\\Aethermoor" "InstallDir"
RequestExecutionLevel admin

; Interface Settings
!define MUI_ABORTWARNING

; Pages
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

; Language
!insertmacro MUI_LANGUAGE "English"

; Installer Section
Section "Install"
    SetOutPath "$INSTDIR"
    
    ; Copy executable
    File "{exe_path_for_nsis}"
    
    ; Create config
    FileOpen $0 "$INSTDIR\\aethermoor_config.json" w
    FileWrite $0 '{{"server_url": "{server_url}", "launch_count": 0}}'
    FileClose $0
    
    ; Create uninstaller
    WriteUninstaller "$INSTDIR\\Uninstall.exe"
    
    ; Start Menu shortcuts
    CreateDirectory "$SMPROGRAMS\\Aethermoor"
    CreateShortCut "$SMPROGRAMS\\Aethermoor\\Aethermoor.lnk" "$INSTDIR\\Aethermoor.exe"
    CreateShortCut "$SMPROGRAMS\\Aethermoor\\Uninstall.lnk" "$INSTDIR\\Uninstall.exe"
    
    ; Desktop shortcut
    CreateShortCut "$DESKTOP\\Aethermoor.lnk" "$INSTDIR\\Aethermoor.exe"
    
    ; Registry keys for uninstall
    WriteRegStr HKLM "Software\\Aethermoor" "InstallDir" "$INSTDIR"
    WriteRegStr HKLM "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Aethermoor" "DisplayName" "Aethermoor"
    WriteRegStr HKLM "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Aethermoor" "UninstallString" '"$INSTDIR\\Uninstall.exe"'
    WriteRegStr HKLM "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Aethermoor" "DisplayIcon" "$INSTDIR\\Aethermoor.exe"
    WriteRegStr HKLM "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Aethermoor" "Publisher" "Aethermoor"
    WriteRegStr HKLM "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Aethermoor" "DisplayVersion" "{version}"
SectionEnd

; Uninstaller Section
Section "Uninstall"
    ; Remove files
    Delete "$INSTDIR\\Aethermoor.exe"
    Delete "$INSTDIR\\aethermoor_config.json"
    Delete "$INSTDIR\\Uninstall.exe"
    
    ; Remove shortcuts
    Delete "$SMPROGRAMS\\Aethermoor\\Aethermoor.lnk"
    Delete "$SMPROGRAMS\\Aethermoor\\Uninstall.lnk"
    RMDir "$SMPROGRAMS\\Aethermoor"
    Delete "$DESKTOP\\Aethermoor.lnk"
    
    ; Remove install directory
    RMDir "$INSTDIR"
    
    ; Remove registry keys
    DeleteRegKey HKLM "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Aethermoor"
    DeleteRegKey HKLM "Software\\Aethermoor"
SectionEnd
'''
            
            nsis_script_path = os.path.join(LAUNCHER_SOURCE, "installer.nsi")
            with open(nsis_script_path, 'w') as f:
                f.write(nsis_script)
            
            yield json.dumps({"status": "prepared", "message": "NSIS script created", "progress": 40}) + "\n"
            
        except Exception as e:
            yield json.dumps({"status": "error", "error": f"Failed to prepare installer script: {str(e)}"}) + "\n"
            return
        
        # Check for NSIS
        yield json.dumps({"status": "checking", "message": "Checking for NSIS...", "progress": 50}) + "\n"
        
        try:
            subprocess.run(["makensis", "--version"], capture_output=True, check=True, timeout=5)
        except FileNotFoundError:
            yield json.dumps({"status": "error", "error": "NSIS not found. Install NSIS to create installers."}) + "\n"
            return
        except Exception as e:
            yield json.dumps({"status": "error", "error": f"NSIS check failed: {str(e)}"}) + "\n"
            return
        
        # Build installer
        yield json.dumps({"status": "building", "message": "Building installer...", "progress": 60}) + "\n"
        
        os.makedirs(BUILD_OUTPUT_DIR, exist_ok=True)
        installer_output = os.path.join(BUILD_OUTPUT_DIR, f"Aethermoor-Setup-{version}.exe")
        
        process = subprocess.Popen(
            ["makensis", nsis_script_path],
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            cwd=LAUNCHER_SOURCE
        )
        
        for line in iter(process.stdout.readline, ''):
            if line:
                yield json.dumps({"status": "building", "message": line.strip(), "progress": 75}) + "\n"
        
        process.wait()
        
        if process.returncode != 0:
            yield json.dumps({"status": "error", "error": f"NSIS build failed with code {process.returncode}"}) + "\n"
            return
        
        yield json.dumps({"status": "verifying", "message": "Verifying installer...", "progress": 95}) + "\n"
        
        if os.path.exists(installer_output):
            file_size = os.path.getsize(installer_output)
            
            # Copy to downloads root
            root_installer = os.path.join(DOWNLOADS_DIR, f"Aethermoor-Setup-{version}.exe")
            shutil.copy2(installer_output, root_installer)
            
            yield json.dumps({
                "status": "complete",
                "message": "Installer build successful!",
                "progress": 100,
                "output_path": f"/downloads/Aethermoor/dist/Aethermoor-Setup-{version}.exe",
                "filename": f"Aethermoor-Setup-{version}.exe",
                "file_size": format_file_size(file_size)
            }) + "\n"
        else:
            yield json.dumps({"status": "error", "error": "Installer not found after build"}) + "\n"
    
    return Response(
        stream_with_context(generate()),
        mimetype='application/json',
        headers={'Cache-Control': 'no-cache'}
    )


@compiler_bp.route("/download/<path:filename>", methods=["GET"])
@require_auth
@admin_required
def download_file(filename):
    """Download a compiled executable."""
    # Prevent directory traversal
    filename = os.path.basename(filename)
    
    # Check multiple possible locations
    possible_paths = [
        os.path.join(BUILD_OUTPUT_DIR, filename),
        os.path.join(DOWNLOADS_DIR, filename),
        os.path.join(LAUNCHER_SOURCE, "dist", filename)
    ]
    
    for path in possible_paths:
        if os.path.exists(path) and os.path.isfile(path):
            return send_from_directory(os.path.dirname(path), filename, as_attachment=True)
    
    raise NotFoundError(f"File '{filename}' not found")


# Import at the end to avoid circular imports
from flask import send_from_directory
