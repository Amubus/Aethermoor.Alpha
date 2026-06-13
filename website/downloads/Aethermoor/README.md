# Aethermoor Game Client
## Windows Download Package

**Version:** 0.1.0  
**Website:** https://aethermoor.tech  
**Support:** https://aethermoor.tech/support

---

## Quick Start (No Installation Required!)

### Option 1: Double-Click to Play
Simply double-click **`Play-Aethermoor.bat`** - the game opens in your browser!

### Option 2: Install the Full Client
1. Run **`Aethermoor-Setup-0.1.0.exe`** (if available)
2. Or compile your own: Run **`build.bat`**, then **`iscc aethermoor-installer.iss`**

---

## Files Included

| File | Description |
|------|-------------|
| `Play-Aethermoor.bat` | **Quick launcher** - Double-click to play! |
| `Aethermoor.exe` | Compiled executable (after running build.bat) |
| `aethermoor_simple.py` | Python source for the launcher |
| `aethermoor_config.json` | Configuration template |
| `build.bat` | Build script to compile the .exe |
| `aethermoor-installer.iss` | Inno Setup installer script |
| `version.txt` | Version information |
| `README.md` | This file |

---

## How to Create the .exe (Step-by-Step)

### Prerequisites
1. **Python 3.8+** - Download from https://python.org
   - During install: ✅ Check "Add Python to PATH"
2. **Inno Setup 6+** (optional, for installer) - https://jrsoftware.org/isinfo.php

### Build the .exe

1. **Open Command Prompt** in this folder
   - Press `Win + R`, type `cmd`, press Enter
   - Navigate: `cd path\to\Aethermoor`

2. **Run the build script:**
   ```
   build.bat
   ```

3. **Your executable is ready:**
   - Location: `dist\Aethermoor.exe`
   - Size: ~10-15 MB

### Create an Installer (Optional)

1. **Install Inno Setup** from https://jrsoftware.org/isinfo.php

2. **Compile the installer:**
   ```
   iscc aethermoor-installer.iss
   ```

3. **Your installer is ready:**
   - Location: `Output\Aethermoor-Setup-0.1.0.exe`

---

## For Self-Hosting / Custom Server

Edit `aethermoor_config.json` to change the server URL:

```json
{
    "server_url": "https://your-server.com",
    "launch_count": 0
}
```

Or run from command line:
```
Aethermoor.exe https://your-server.com
```

---

## System Requirements

| Component | Requirement |
|-----------|-------------|
| OS | Windows 7, 8, 10, or 11 |
| Browser | Chrome, Firefox, Edge, or Safari |
| Internet | Required for online play |
| Disk Space | ~50 MB for full installation |

---

## Troubleshooting

### Game won't launch?
- ✅ Double-click `Play-Aethermoor.bat`
- ✅ Open https://aethermoor.tech/game directly in your browser
- ✅ Check your internet connection

### Anti-virus flags the .exe?
- The .exe is compiled with PyInstaller from a simple Python script
- It's not malicious - some antivirus software has false positives
- Solution: Mark as safe or exclude the folder

### Need Python installed?
- The `Play-Aethermoor.bat` file works WITHOUT Python or any installation
- Just double-click it!

---

## Architecture

The game client is a **launcher**, not the game itself:
1. Opens the game URL in your default browser
2. All game data is loaded from the server
3. No game files are downloaded locally
4. Works with any modern browser

**Why a launcher?**  
- Tiny download (~15 KB vs hundreds of MB)
- Always up-to-date (no patches needed)
- Cross-platform (works on any OS with a browser)

---

## Version History

| Version | Date | Changes |
|---------|------|---------|
| 0.1.0 | 2024 | Initial release |

---

## License

Copyright © 2024 Aethermoor. All rights reserved.  
https://aethermoor.tech
