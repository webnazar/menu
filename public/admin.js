let token = localStorage.getItem('admin_token') || '';
let adminDishes = [];

if (!token) {
  window.location.href = '/admin/login';
}

const logoutBtn = document.getElementById('logoutBtn');
const toastEl = document.getElementById('toast');

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  setTimeout(() => toastEl.classList.add('hidden'), 2500);
}

async function api(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'x-admin-token': token,
      ...(options.headers || {})
    }
  });
  if (res.status === 401) {
    logout();
    throw new Error('Unauthorized');
  }
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

function logout() {
  token = '';
  localStorage.removeItem('admin_token');
  window.location.href = '/admin/login';
}

logoutBtn.addEventListener('click', async () => {
  try {
    await fetch('/api/admin/logout', {
      method: 'POST',
      headers: { 'x-admin-token': token }
    });
  } catch (_) {}
  logout();
});

// Tabs
document.querySelectorAll('.admin-tabs .tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.admin-tabs .tab-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    const target = btn.dataset.tab;
    document.getElementById('dishesTab').style.display = target === 'dishesTab' ? 'block' : 'none';
    document.getElementById('hotelTab').style.display = target === 'hotelTab' ? 'block' : 'none';
  });
});

async function loadAdminData() {
  try {
    const [hotel, dishes] = await Promise.all([
      api('/api/admin/hotel'),
      api('/api/admin/dishes')
    ]);
    document.getElementById('hName').value = hotel.name || '';
    document.getElementById('hType').value = hotel.type || 'Both';
    document.getElementById('hAddress').value = hotel.address || '';
    document.getElementById('hContact').value = hotel.contact_no || '';
    document.getElementById('hWhatsapp').value = hotel.whatsapp_no || '';

    adminDishes = dishes;
    renderAdminDishes();
  } catch (err) {
    if (err.message !== 'Unauthorized') showToast(err.message);
  }
}

document.getElementById('hotelForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await api('/api/admin/hotel', {
      method: 'PUT',
      body: JSON.stringify({
        name: document.getElementById('hName').value,
        type: document.getElementById('hType').value,
        address: document.getElementById('hAddress').value,
        contact_no: document.getElementById('hContact').value,
        whatsapp_no: document.getElementById('hWhatsapp').value
      })
    });
    showToast('Hotel settings saved!');
  } catch (err) {
    showToast(err.message);
  }
});

function renderAdminDishes() {
  const list = document.getElementById('adminDishesList');
  if (adminDishes.length === 0) {
    list.innerHTML = '<div class="empty-state">No dishes yet. Add one above!</div>';
    return;
  }
  list.innerHTML = adminDishes
    .map(
      (d) => `
      <div class="dish-card">
        <div class="dish-info">
          <div class="dish-title-row">
            <span class="veg-dot ${d.is_veg ? '' : 'nonveg'}"></span>
            <span class="dish-name">${escapeHtml(d.name)}</span>
            ${!d.available ? '<span style="font-size:0.75rem;color:#b91c1c;font-weight:600;">(Hidden)</span>' : ''}
          </div>
          <div class="dish-desc">${escapeHtml(d.category)} • ₹${Number(d.price).toFixed(2)}</div>
        </div>
        <div style="display:flex; gap:6px;">
          <button class="btn btn-secondary" style="padding:6px 10px;font-size:0.8rem;" onclick="editDish(${d.id})">Edit</button>
          <button class="btn btn-danger" style="padding:6px 10px;font-size:0.8rem;" onclick="deleteDish(${d.id})">Delete</button>
        </div>
      </div>
    `
    )
    .join('');
}

document.getElementById('dishForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('dishId').value;
  const payload = {
    name: document.getElementById('dishName').value,
    category: document.getElementById('dishCategory').value,
    price: document.getElementById('dishPrice').value,
    description: document.getElementById('dishDesc').value,
    is_veg: document.getElementById('dishVeg').checked,
    available: document.getElementById('dishAvailable').checked
  };

  try {
    if (id) {
      await api(`/api/admin/dishes/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
      showToast('Dish updated!');
    } else {
      await api('/api/admin/dishes', { method: 'POST', body: JSON.stringify(payload) });
      showToast('Dish added!');
    }
    resetDishForm();
    loadAdminData();
  } catch (err) {
    showToast(err.message);
  }
});

window.editDish = function (id) {
  const d = adminDishes.find((item) => item.id === id);
  if (!d) return;
  document.getElementById('dishId').value = d.id;
  document.getElementById('dishName').value = d.name;
  document.getElementById('dishCategory').value = d.category;
  document.getElementById('dishPrice').value = d.price;
  document.getElementById('dishDesc').value = d.description || '';
  document.getElementById('dishVeg').checked = d.is_veg;
  document.getElementById('dishAvailable').checked = d.available;
  document.getElementById('dishFormTitle').textContent = 'Edit Dish';
  document.getElementById('saveDishBtn').textContent = 'Update Dish';
  document.getElementById('cancelEditBtn').style.display = 'inline-block';
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

window.deleteDish = async function (id) {
  if (!confirm('Delete this dish?')) return;
  try {
    await api(`/api/admin/dishes/${id}`, { method: 'DELETE' });
    showToast('Dish deleted');
    loadAdminData();
  } catch (err) {
    showToast(err.message);
  }
};

function resetDishForm() {
  document.getElementById('dishId').value = '';
  document.getElementById('dishForm').reset();
  document.getElementById('dishCategory').value = 'Main Course';
  document.getElementById('dishVeg').checked = true;
  document.getElementById('dishAvailable').checked = true;
  document.getElementById('dishFormTitle').textContent = 'Add New Dish';
  document.getElementById('saveDishBtn').textContent = 'Add Dish';
  document.getElementById('cancelEditBtn').style.display = 'none';
}

document.getElementById('cancelEditBtn').addEventListener('click', resetDishForm);

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

if (token) {
  loadAdminData();
}
