let hotel = {};
let dishes = [];
let cart = {}; // { dishId: quantity }
let activeCategory = 'All';
let searchQuery = '';

const hotelNameEl = document.getElementById('hotelName');
const hotelTypeEl = document.getElementById('hotelType');
const hotelAddressEl = document.getElementById('hotelAddress');
const hotelContactEl = document.getElementById('hotelContact');
const categoryTabsEl = document.getElementById('categoryTabs');
const menuListEl = document.getElementById('menuList');
const searchInputEl = document.getElementById('searchInput');
const cartBarEl = document.getElementById('cartBar');
const cartCountEl = document.getElementById('cartCount');
const cartTotalEl = document.getElementById('cartTotal');
const orderModalEl = document.getElementById('orderModal');
const orderItemsListEl = document.getElementById('orderItemsList');
const modalTotalEl = document.getElementById('modalTotal');

async function loadMenu() {
  try {
    const res = await fetch('/api/menu');
    const data = await res.json();
    hotel = data.hotel || {};
    dishes = data.dishes || [];

    document.title = hotel.name ? `${hotel.name} - Menu` : 'Online Menu';
    hotelNameEl.textContent = hotel.name || 'Hotel Menu';
    hotelTypeEl.textContent = hotel.type || 'Both';
    hotelAddressEl.textContent = hotel.address ? `📍 ${hotel.address}` : '';
    hotelContactEl.textContent = hotel.contact_no ? `📞 ${hotel.contact_no}` : '';

    renderCategories();
    renderDishes();
  } catch (err) {
    menuListEl.innerHTML = '<div class="empty-state">Failed to load menu. Please refresh.</div>';
  }
}

function renderCategories() {
  const uniqueCats = [...new Set(dishes.map((d) => d.category))];
  const orderedCats = uniqueCats.includes('Main Course')
    ? ['Main Course', ...uniqueCats.filter((c) => c !== 'Main Course')]
    : uniqueCats;
  const categories = ['All', ...orderedCats];
  categoryTabsEl.innerHTML = categories
    .map(
      (cat) =>
        `<button class="tab-btn ${cat === activeCategory ? 'active' : ''}" data-cat="${cat}">${cat}</button>`
    )
    .join('');

  categoryTabsEl.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeCategory = btn.dataset.cat;
      renderCategories();
      renderDishes();
    });
  });
}

function renderDishes() {
  const filtered = dishes.filter((d) => {
    const matchCat = activeCategory === 'All' || d.category === activeCategory;
    const matchSearch =
      !searchQuery ||
      d.name.toLowerCase().includes(searchQuery) ||
      (d.description && d.description.toLowerCase().includes(searchQuery));
    return matchCat && matchSearch;
  });

  if (filtered.length === 0) {
    menuListEl.innerHTML = '<div class="empty-state">No dishes found.</div>';
    return;
  }

  menuListEl.innerHTML = filtered
    .map((dish) => {
      const qty = cart[dish.id] || 0;
      const vegClass = dish.is_veg ? '' : 'nonveg';
      return `
        <article class="dish-card">
          <div class="dish-info">
            <div class="dish-title-row">
              <span class="veg-dot ${vegClass}" title="${dish.is_veg ? 'Veg' : 'Non-Veg'}"></span>
              <h3 class="dish-name">${escapeHtml(dish.name)}</h3>
            </div>
            ${dish.description ? `<p class="dish-desc">${escapeHtml(dish.description)}</p>` : ''}
            <div class="dish-price">₹${Number(dish.price).toFixed(2)}</div>
          </div>
          <div class="qty-box">
            ${
              qty === 0
                ? `<button class="add-btn" onclick="updateQty(${dish.id}, 1)">+ ADD</button>`
                : `<div class="stepper">
                     <button onclick="updateQty(${dish.id}, -1)" aria-label="Decrease">−</button>
                     <span>${qty}</span>
                     <button onclick="updateQty(${dish.id}, 1)" aria-label="Increase">+</button>
                   </div>`
            }
            <button class="wa-quick-btn" onclick="orderSingleDish(${dish.id})" title="Order on WhatsApp" aria-label="Order ${escapeHtml(dish.name)} on WhatsApp">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.77 14.01c-.24.68-1.4 1.3-1.94 1.38-.5.07-1.13.1-1.82-.12-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.17-4.94-4.36-.14-.19-1.18-1.57-1.18-3 0-1.43.75-2.13 1.02-2.42.27-.29.59-.36.79-.36.2 0 .4 0 .57.01.18.01.43-.07.67.51.24.59.83 2.03.9 2.18.07.15.12.32.02.51-.1.19-.15.31-.29.48-.15.17-.31.38-.44.51-.15.15-.3.31-.13.61.17.3.76 1.25 1.63 2.03 1.12 1 2.06 1.31 2.36 1.46.3.15.47.12.64-.07.17-.19.74-.86.94-1.16.2-.3.4-.25.67-.15.27.1 1.72.81 2.02.96.3.15.5.22.57.34.07.12.07.7-.17 1.38z"/>
              </svg>
            </button>
          </div>
        </article>
      `;
    })
    .join('');
}

window.orderSingleDish = function (dishId) {
  const dish = dishes.find((d) => d.id === dishId);
  if (!dish) return;
  const whatsappNo = (hotel.whatsapp_no || '').replace(/[^\d]/g, '');
  if (!whatsappNo) {
    alert('WhatsApp number is not configured by the hotel yet.');
    return;
  }
  const qty = cart[dishId] || 1;
  const sub = qty * Number(dish.price);
  const lines = [
    `*${hotel.name || 'Hotel Menu'}*`,
    '*New Order*',
    '',
    `• ${qty} × ${dish.name} — ₹${sub.toFixed(2)}`,
    '',
    `*Total: ₹${sub.toFixed(2)}*`
  ];
  window.open(`https://wa.me/${whatsappNo}?text=${encodeURIComponent(lines.join('\n'))}`, '_blank');
};

window.updateQty = function (dishId, delta) {
  const next = (cart[dishId] || 0) + delta;
  if (next <= 0) {
    delete cart[dishId];
  } else {
    cart[dishId] = next;
  }
  renderDishes();
  renderCartBar();
};

function renderCartBar() {
  const items = getCartItems();
  const totalQty = items.reduce((sum, item) => sum + item.qty, 0);
  const totalPrice = items.reduce((sum, item) => sum + item.qty * Number(item.dish.price), 0);

  if (totalQty === 0) {
    cartBarEl.classList.add('hidden');
  } else {
    cartBarEl.classList.remove('hidden');
    cartCountEl.textContent = `${totalQty} ${totalQty === 1 ? 'item' : 'items'}`;
    cartTotalEl.textContent = `₹${totalPrice.toFixed(2)}`;
  }
}

function getCartItems() {
  return Object.entries(cart)
    .map(([id, qty]) => {
      const dish = dishes.find((d) => d.id === Number(id));
      return dish ? { dish, qty } : null;
    })
    .filter(Boolean);
}

searchInputEl.addEventListener('input', (e) => {
  searchQuery = e.target.value.trim().toLowerCase();
  renderDishes();
});

document.getElementById('openOrderBtn').addEventListener('click', () => {
  const items = getCartItems();
  if (items.length === 0) return;

  let total = 0;
  orderItemsListEl.innerHTML = items
    .map(({ dish, qty }) => {
      const sub = qty * Number(dish.price);
      total += sub;
      return `
        <div class="order-item-row">
          <span>${qty} × ${escapeHtml(dish.name)}</span>
          <span>₹${sub.toFixed(2)}</span>
        </div>
      `;
    })
    .join('');

  modalTotalEl.textContent = `₹${total.toFixed(2)}`;
  orderModalEl.classList.remove('hidden');
});

document.getElementById('closeModalBtn').addEventListener('click', () => {
  orderModalEl.classList.add('hidden');
});

orderModalEl.addEventListener('click', (e) => {
  if (e.target === orderModalEl) orderModalEl.classList.add('hidden');
});

document.getElementById('sendWhatsappBtn').addEventListener('click', () => {
  const items = getCartItems();
  if (items.length === 0) return;

  const whatsappNo = (hotel.whatsapp_no || '').replace(/[^\d]/g, '');
  if (!whatsappNo) {
    alert('WhatsApp number is not configured by the hotel yet.');
    return;
  }

  const name = document.getElementById('customerName').value.trim();
  const note = document.getElementById('customerNote').value.trim();

  let total = 0;
  let lines = [`*${hotel.name || 'Hotel Menu'}*`, '*New Order*', ''];
  items.forEach(({ dish, qty }) => {
    const sub = qty * Number(dish.price);
    total += sub;
    lines.push(`• ${qty} × ${dish.name} — ₹${sub.toFixed(2)}`);
  });
  lines.push('');
  lines.push(`*Total: ₹${total.toFixed(2)}*`);

  if (name) lines.push(`Name: ${name}`);
  if (note) lines.push(`Note / Address: ${note}`);

  const url = `https://wa.me/${whatsappNo}?text=${encodeURIComponent(lines.join('\n'))}`;
  window.open(url, '_blank');
});

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

loadMenu();
