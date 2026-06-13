/** Aethermoor - Support JS */
const API_BASE = '/api';

document.addEventListener('DOMContentLoaded', () => {
    // FAQ toggle
    document.querySelectorAll('.faq-question').forEach(btn => {
        btn.addEventListener('click', () => {
            const item = btn.closest('.faq-item');
            item.classList.toggle('active');
        });
    });

    // FAQ search
    const faqSearch = document.getElementById('faq-search');
    if (faqSearch) {
        faqSearch.addEventListener('input', function() {
            const query = this.value.toLowerCase();
            document.querySelectorAll('.faq-item').forEach(item => {
                const text = item.textContent.toLowerCase();
                item.style.display = text.includes(query) ? '' : 'none';
            });
        });
    }

    // Get auth token
    function getToken() {
        try {
            const session = JSON.parse(localStorage.getItem('aethermoor_session'));
            return session?.session_token || session?.token || '';
        } catch {
            return '';
        }
    }

    // Ticket form
    const ticketForm = document.getElementById('ticket-form');
    if (ticketForm) {
        ticketForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const errorEl = document.getElementById('ticket-error');
            const successEl = document.getElementById('ticket-success');
            
            const email = document.getElementById('email')?.value?.trim();
            const category = document.getElementById('category')?.value || 'general';
            const priority = document.getElementById('priority')?.value || 'normal';
            const subject = document.getElementById('subject')?.value?.trim();
            const description = document.getElementById('description')?.value?.trim();

            if (!email || !subject || !description) {
                if (errorEl) { errorEl.textContent = 'Please fill in all required fields'; errorEl.classList.remove('hidden'); }
                return;
            }

            try {
                const response = await fetch(`${API_BASE}/auth/check-email`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email })
                });
                const emailCheck = await response.json();
                
                if (!emailCheck.available && emailCheck.message !== 'Email is available') {
                    // Continue anyway if email is already registered
                }
            } catch (e) {
                // Continue anyway
            }

            try {
                const response = await fetch(`${API_BASE}/support/tickets`, {
                    method: 'POST',
                    headers: { 
                        'Content-Type': 'application/json',
                        'X-Session-Token': getToken()
                    },
                    body: JSON.stringify({ email, category, priority, subject, description })
                });

                const data = await response.json();

                if (response.ok && data.success) {
                    if (successEl) { 
                        successEl.textContent = `Ticket #${data.ticket_number} created successfully!`; 
                        successEl.classList.remove('hidden'); 
                    }
                    if (errorEl) errorEl.classList.add('hidden');
                    ticketForm.reset();
                    setTimeout(() => window.location.href = 'view-ticket.html', 2000);
                } else {
                    throw new Error(data.error || 'Failed to create ticket');
                }
            } catch (error) {
                if (errorEl) { errorEl.textContent = error.message; errorEl.classList.remove('hidden'); }
            }
        });
    }

    // Bug report form
    const bugForm = document.getElementById('bug-report-form');
    if (bugForm) {
        bugForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const errorEl = document.getElementById('bug-error');
            const successEl = document.getElementById('bug-success');
            
            const data = {
                email: document.getElementById('email')?.value?.trim(),
                character_name: document.getElementById('character_name')?.value?.trim(),
                zone: document.getElementById('zone')?.value?.trim(),
                severity: document.getElementById('severity')?.value || 'medium',
                title: document.getElementById('title')?.value?.trim(),
                description: document.getElementById('description')?.value?.trim(),
                steps_to_reproduce: document.getElementById('steps_to_reproduce')?.value?.trim(),
                expected_behavior: document.getElementById('expected_behavior')?.value?.trim(),
                actual_behavior: document.getElementById('actual_behavior')?.value?.trim(),
                client_version: document.getElementById('client_version')?.value?.trim()
            };

            if (!data.email || !data.title || !data.description) {
                if (errorEl) { errorEl.textContent = 'Please fill in all required fields'; errorEl.classList.remove('hidden'); }
                return;
            }

            try {
                const response = await fetch(`${API_BASE}/bugs/report`, {
                    method: 'POST',
                    headers: { 
                        'Content-Type': 'application/json',
                        'X-Session-Token': getToken()
                    },
                    body: JSON.stringify(data)
                });

                const result = await response.json();

                if (response.ok && result.success) {
                    if (successEl) { 
                        successEl.textContent = 'Bug report submitted successfully! Thank you for helping improve Aethermoor.'; 
                        successEl.classList.remove('hidden'); 
                    }
                    if (errorEl) errorEl.classList.add('hidden');
                    bugForm.reset();
                    setTimeout(() => window.location.href = 'index.html', 3000);
                } else {
                    throw new Error(result.error || 'Failed to submit bug report');
                }
            } catch (error) {
                if (errorEl) { errorEl.textContent = error.message; errorEl.classList.remove('hidden'); }
            }
        });
    }

    // View ticket
    const ticketNumberInput = document.getElementById('ticket-number');
    const viewTicketBtn = document.getElementById('view-ticket-btn');
    if (viewTicketBtn && ticketNumberInput) {
        viewTicketBtn.addEventListener('click', async () => {
            const ticketNumber = ticketNumberInput.value.trim();
            if (!ticketNumber) return;
            
            try {
                const response = await fetch(`${API_BASE}/support/tickets/${ticketNumber}`);
                const data = await response.json();
                
                if (response.ok && data.success) {
                    displayTicket(data.ticket, data.replies);
                } else {
                    alert('Ticket not found');
                }
            } catch (e) {
                alert('Failed to load ticket');
            }
        });
    }

    function displayTicket(ticket, replies) {
        const container = document.getElementById('ticket-display');
        if (!container) return;
        
        container.innerHTML = `
            <div class="ticket-header">
                <h2>#${ticket.ticket_number} - ${escapeHtml(ticket.subject)}</h2>
                <span class="badge badge-${getStatusColor(ticket.status)}">${ticket.status}</span>
            </div>
            <div class="ticket-meta">
                <span>Category: ${ticket.category}</span>
                <span>Priority: ${ticket.priority}</span>
                <span>Created: ${new Date(ticket.created_at).toLocaleString()}</span>
            </div>
            <div class="ticket-description">
                ${escapeHtml(ticket.description)}
            </div>
            <div class="ticket-replies">
                <h3>Replies</h3>
                ${replies.map(r => `
                    <div class="reply ${r.is_staff_reply ? 'staff-reply' : ''}">
                        <div class="reply-header">
                            <span class="reply-author">${r.is_staff_reply ? 'Support Staff' : 'You'}</span>
                            <span class="reply-date">${new Date(r.created_at).toLocaleString()}</span>
                        </div>
                        <div class="reply-message">${escapeHtml(r.message)}</div>
                    </div>
                `).join('')}
            </div>
        `;
    }

    function getStatusColor(status) {
        const colors = {
            'open': 'warning',
            'in_progress': 'info',
            'resolved': 'success',
            'closed': 'secondary'
        };
        return colors[status] || 'secondary';
    }

    function escapeHtml(str) {
        if (!str) return '';
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    // Known issues status legend
    const statusColors = {
        investigating: '#f39c12',
        confirmed: '#e74c3c',
        fixed: '#2ecc71'
    };
});
