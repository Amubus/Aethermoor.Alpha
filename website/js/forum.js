/** Aethermoor - Forum JS */
document.addEventListener('DOMContentLoaded', () => {
    // FAQ toggle
    document.querySelectorAll('.faq-question').forEach(btn => {
        btn.addEventListener('click', () => {
            const item = btn.closest('.faq-item');
            item.classList.toggle('active');
        });
    });

    // Spoiler toggle
    document.querySelectorAll('.spoiler button').forEach(btn => {
        btn.addEventListener('click', () => {
            const content = btn.nextElementSibling;
            if (content) content.classList.toggle('hidden');
        });
    });

    // New thread form
    const threadForm = document.getElementById('new-thread-form');
    if (threadForm) {
        threadForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const data = {
                title: document.getElementById('thread-title')?.value,
                category: document.getElementById('thread-category')?.value,
                tags: document.getElementById('thread-tags')?.value,
                content: document.getElementById('thread-content')?.value
            };

            try {
                const response = await fetch('https://localhost:5002/api/forum/threads', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${localStorage.getItem('aethermoor_session')}` },
                    body: JSON.stringify(data)
                });

                if (response.ok) {
                    window.location.href = 'category.html';
                } else {
                    alert('Failed to create thread. Please try again.');
                }
            } catch (e) {
                alert('Failed to create thread. Please try again.');
            }
        });
    }

    // Poll toggle
    document.getElementById('thread-poll')?.addEventListener('change', function() {
        document.getElementById('poll-options')?.classList.toggle('hidden', !this.checked);
    });

    // Pagination
    document.querySelectorAll('.page-num').forEach(page => {
        page.addEventListener('click', () => {
            // Navigate to page (simplified)
            console.log('Navigate to page:', page.textContent);
        });
    });
});
