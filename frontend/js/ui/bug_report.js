/** Aethermoor - Bug Report UI */
class BugReportUI {
    constructor() { this.reports = []; }
    init() { this.bindForm(); this.loadReports(); }
    bindForm() {
        document.getElementById('bug-report-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            this.submitReport();
        });
    }
    async submitReport() {
        const data = {
            category: document.getElementById('bug-category')?.value,
            severity: document.getElementById('bug-severity')?.value,
            title: document.getElementById('bug-title')?.value,
            description: document.getElementById('bug-description')?.value,
            steps: document.getElementById('bug-steps')?.value,
            expected: document.getElementById('bug-expected')?.value,
            actual: document.getElementById('bug-actual')?.value,
            character: document.getElementById('bug-character')?.value
        };
        if (!data.category || !data.severity || !data.title) {
            if (window.showNotification) window.showNotification('Please fill in required fields', 'warning');
            return;
        }
        try {
            if (window.GameAPI) {
                const result = await window.GameAPI.reportBug(data);
                this.reports.push({ ...data, id: result.reportId, status: 'open', timestamp: Date.now() });
                this.saveReports();
                this.renderReports();
                if (window.showNotification) window.showNotification('Bug report submitted!', 'success');
                document.getElementById('bug-report-form').reset();
            }
        } catch (e) {
            if (window.showNotification) window.showNotification('Failed to submit report', 'error');
        }
    }
    loadReports() {
        try {
            const data = localStorage.getItem('aethermoor_bug_reports');
            if (data) this.reports = JSON.parse(data);
        } catch (e) {}
        this.renderReports();
    }
    saveReports() {
        try { localStorage.setItem('aethermoor_bug_reports', JSON.stringify(this.reports)); } catch (e) {}
    }
    renderReports() {
        const el = document.getElementById('bug-reports-list');
        if (!el) return;
        el.innerHTML = this.reports.slice(-5).reverse().map(r => `
            <div class="bug-report-item" style="padding:0.35rem 0;border-bottom:1px solid #4a0e4e;font-size:0.8rem;">
                <span style="color:#ffd700">${r.title}</span> - <span style="color:#808080">${r.status}</span>
            </div>
        `).join('');
    }
}
window.BugReportUI = new BugReportUI();
