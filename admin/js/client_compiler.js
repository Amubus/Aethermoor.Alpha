/**
 * Aethermoor Admin Panel - Client Compiler
 * 
 * Handles compilation of the Windows game client executable
 * using PyInstaller on the server side.
 */

class ClientCompiler {
    constructor() {
        this.isBuilding = false;
        this.buildCheckInterval = null;
    }

    init() {
        this.bindEvents();
        this.loadCompilerStatus();
        console.log('[ClientCompiler] Initialized');
    }

    bindEvents() {
        document.getElementById('buildExeBtn')?.addEventListener('click', () => this.startBuild());
        document.getElementById('buildInstallerBtn')?.addEventListener('click', () => this.buildInstaller());
        document.getElementById('refreshCompilerStatus')?.addEventListener('click', () => this.loadCompilerStatus());
    }

    async loadCompilerStatus() {
        this.updateStatus('Checking compiler status...', 10);
        
        try {
            const data = await window.adminApi('/compiler/status');
            if (data.available === false) {
                this.updateStatus('Compiler unavailable', 0);
                this.updateBuildLog(`Compiler not available on this hosting platform.\n\n${data.reason || ''}\n\nThe game launcher is a .bat file in downloads/ — no compilation needed.`);
                return;
            }
            this.updateStatus('Compiler ready', 100);
            this.updateBuildLog(`Compiler Status:\n- Python: ${data.python_version || 'Not found'}\n- PyInstaller: ${data.pyinstaller_available ? 'Available' : 'Not found'}\n- Last build: ${data.last_build || 'Never'}`);
            
            if (data.downloads && data.downloads.length > 0) {
                this.renderDownloads(data.downloads);
            }
        } catch (error) {
            console.error('Failed to check compiler status:', error);
            this.updateStatus('Connection error', 0);
            this.updateBuildLog('Error: Could not connect to compiler service');
        }
    }

    async startBuild() {
        if (this.isBuilding) {
            this.showToast('Build already in progress', 'warning');
            return;
        }

        const serverUrl = document.getElementById('compilerServerUrl')?.value || 'https://aethermoor.tech';
        const version = document.getElementById('compilerVersion')?.value || '0.1.0';

        this.isBuilding = true;
        document.getElementById('buildExeBtn').disabled = true;
        this.updateStatus('Starting build...', 5);
        this.updateBuildLog('=== Aethermoor Client Build ===\n');
        this.updateBuildLog(`Server URL: ${serverUrl}`);
        this.updateBuildLog(`Version: ${version}\n`);
        this.updateBuildLog('Initializing Python...');

        try {
            const response = await fetch('/api/admin/compiler/build', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${sessionStorage.getItem('adminToken')}`
                },
                body: JSON.stringify({
                    server_url: serverUrl,
                    version: version
                })
            });

            if (!response.ok) {
                throw new Error(`Build failed: ${response.statusText}`);
            }

            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let buildOutput = '';

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;

                const chunk = decoder.decode(value);
                buildOutput += chunk;
                this.updateBuildLog(chunk);
                
                // Try to parse progress from output
                const progressMatch = chunk.match(/(\d+)%/);
                if (progressMatch) {
                    this.updateStatus(`Building... ${progressMatch[1]}%`, parseInt(progressMatch[1]));
                }
            }

            const result = JSON.parse(buildOutput);
            
            if (result.success) {
                this.updateStatus('Build complete!', 100);
                this.updateBuildLog('\n=== Build Successful ===');
                this.updateBuildLog(`Output: ${result.output_path}`);
                this.updateBuildLog(`Size: ${result.file_size || 'Unknown'}`);
                this.renderDownloads([{
                    name: result.filename,
                    path: result.output_path,
                    size: result.file_size
                }]);
                this.showToast('Build completed successfully!', 'success');
            } else {
                this.updateStatus('Build failed', 0);
                this.updateBuildLog('\n=== Build Failed ===');
                this.updateBuildLog(result.error || 'Unknown error');
                this.showToast('Build failed: ' + (result.error || 'Unknown error'), 'error');
            }
        } catch (error) {
            console.error('Build error:', error);
            this.updateStatus('Build error', 0);
            this.updateBuildLog('\n=== Build Error ===');
            this.updateBuildLog(error.message);
            this.showToast('Build error: ' + error.message, 'error');
        } finally {
            this.isBuilding = false;
            document.getElementById('buildExeBtn').disabled = false;
        }
    }

    async buildInstaller() {
        if (this.isBuilding) {
            this.showToast('Build already in progress', 'warning');
            return;
        }

        const serverUrl = document.getElementById('compilerServerUrl')?.value || 'https://aethermoor.tech';
        const version = document.getElementById('compilerVersion')?.value || '0.1.0';

        this.isBuilding = true;
        document.getElementById('buildInstallerBtn').disabled = true;
        this.updateStatus('Starting installer build...', 5);
        this.updateBuildLog('=== Aethermoor Installer Build ===\n');
        this.updateBuildLog(`Server URL: ${serverUrl}`);
        this.updateBuildLog(`Version: ${version}\n`);
        this.updateBuildLog('Checking for base executable...');

        try {
            const response = await fetch('/api/admin/compiler/build-installer', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${sessionStorage.getItem('adminToken')}`
                },
                body: JSON.stringify({
                    server_url: serverUrl,
                    version: version
                })
            });

            if (!response.ok) {
                throw new Error(`Build failed: ${response.statusText}`);
            }

            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let buildOutput = '';

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;

                const chunk = decoder.decode(value);
                buildOutput += chunk;
                this.updateBuildLog(chunk);
                
                // Try to parse progress from output
                const progressMatch = chunk.match(/(\d+)%/);
                if (progressMatch) {
                    this.updateStatus(`Building installer... ${progressMatch[1]}%`, parseInt(progressMatch[1]));
                }
            }

            const result = JSON.parse(buildOutput);
            
            if (result.success || result.status === 'complete') {
                this.updateStatus('Installer build complete!', 100);
                this.updateBuildLog('\n=== Installer Build Successful ===');
                this.updateBuildLog(`Output: ${result.output_path}`);
                this.updateBuildLog(`Size: ${result.file_size || 'Unknown'}`);
                this.renderDownloads([{
                    name: result.filename,
                    path: result.output_path,
                    size: result.file_size
                }]);
                this.showToast('Installer build completed successfully!', 'success');
            } else {
                this.updateStatus('Installer build failed', 0);
                this.updateBuildLog('\n=== Installer Build Failed ===');
                this.updateBuildLog(result.error || result.message || 'Unknown error');
                this.showToast('Installer build failed: ' + (result.error || result.message || 'Unknown error'), 'error');
            }
        } catch (error) {
            console.error('Installer build error:', error);
            this.updateStatus('Installer build error', 0);
            this.updateBuildLog('\n=== Installer Build Error ===');
            this.updateBuildLog(error.message);
            this.showToast('Installer build error: ' + error.message, 'error');
        } finally {
            this.isBuilding = false;
            document.getElementById('buildInstallerBtn').disabled = false;
        }
    }

    updateStatus(status, progress) {
        const statusEl = document.getElementById('buildStatus');
        const progressBar = document.getElementById('buildProgressBar');
        
        if (statusEl) {
            statusEl.textContent = status;
        }
        
        if (progressBar) {
            progressBar.style.width = `${progress}%`;
            progressBar.style.background = progress >= 100 ? '#27ae60' : 
                                          progress >= 50 ? '#f39c12' : '#3498db';
        }
    }

    updateBuildLog(text) {
        const logEl = document.getElementById('buildLog');
        if (logEl) {
            const pre = logEl.querySelector('pre');
            if (pre) {
                pre.textContent += text;
                logEl.scrollTop = logEl.scrollHeight;
            }
        }
    }

    renderDownloads(downloads) {
        const container = document.getElementById('downloadLinks');
        if (!container || !downloads || downloads.length === 0) return;

        let html = '<div class="download-items">';
        
        for (const file of downloads) {
            html += `
                <div class="download-item">
                    <div class="download-info">
                        <i class="fas fa-file-code"></i>
                        <span class="download-name">${file.name}</span>
                        <span class="download-size">${file.size || 'Unknown size'}</span>
                    </div>
                    <div class="download-actions">
                        <a href="${file.path}" class="btn btn-primary btn-sm" download>
                            <i class="fas fa-download"></i> Download
                        </a>
                    </div>
                </div>
            `;
        }
        
        html += '</div>';
        container.innerHTML = html;
    }

    showToast(message, type = 'info') {
        if (window.showToast) {
            window.showToast(message, type);
        } else {
            alert(message);
        }
    }
}

// Initialize compiler when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.ClientCompiler = new ClientCompiler();
    window.ClientCompiler.init();
});
