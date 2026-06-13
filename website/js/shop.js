/** Aethermoor - Shop JS */
document.addEventListener('DOMContentLoaded', () => {
    const cart = [];

    // Tab switching
    document.querySelectorAll('.shop-tabs .tab').forEach(tab => {
        tab.addEventListener('click', () => {
            document.querySelectorAll('.shop-tabs .tab').forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            // Filter items by category (simplified)
        });
    });

    // Purchase buttons
    document.querySelectorAll('.shop-item .btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const item = btn.closest('.shop-item');
            const name = item.querySelector('h3')?.textContent;
            const priceText = item.querySelector('.shop-item-price')?.textContent;
            const price = parseInt(priceText) || 0;

            cart.push({ name, price });
            updateCart();
        });
    });

    function updateCart() {
        const cartItemsEl = document.getElementById('cart-items');
        const cartTotalEl = document.getElementById('cart-total');
        const checkoutBtn = document.getElementById('checkout-btn');

        if (cartItemsEl) {
            if (cart.length === 0) {
                cartItemsEl.innerHTML = '<p style="color:#808080">Cart is empty</p>';
            } else {
                cartItemsEl.innerHTML = cart.map((item, i) => `
                    <div style="display:flex;justify-content:space-between;padding:0.5rem 0;border-bottom:1px solid #4a0e4e">
                        <span>${item.name}</span>
                        <span style="color:#ffd700">${item.price} AC</span>
                        <button class="btn btn-xs btn-danger" onclick="window.ShopCart.remove(${i})">Remove</button>
                    </div>
                `).join('');
            }
        }

        const total = cart.reduce((sum, item) => sum + item.price, 0);
        if (cartTotalEl) cartTotalEl.textContent = `${total} Aether Coins`;
        if (checkoutBtn) checkoutBtn.disabled = cart.length === 0;
    }

    window.ShopCart = {
        remove(index) {
            cart.splice(index, 1);
            updateCart();
        }
    };

    // Checkout
    document.getElementById('checkout-btn')?.addEventListener('click', async () => {
        if (cart.length === 0) return;

        try {
            const response = await fetch('https://localhost:5002/api/shop/checkout', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${localStorage.getItem('aethermoor_session')}` },
                body: JSON.stringify({ items: cart })
            });

            if (response.ok) {
                alert('Purchase successful! Items will appear in-game.');
                cart.length = 0;
                updateCart();
            } else {
                alert('Purchase failed. Please check your Aether Coin balance.');
            }
        } catch (e) {
            alert('Failed to process purchase. Please try again.');
        }
    });
});
