require('dotenv').config();
const express = require('express');
const path = require('path');
const crypto = require('crypto');
const { pool, initDb } = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin';

// Simple in-memory session tokens for lightweight admin auth
const activeSessions = new Set();

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Auth middleware for admin API routes
function requireAdmin(req, res, next) {
  const token = req.headers['x-admin-token'];
  if (!token || !activeSessions.has(token)) {
    return res.status(401).json({ error: 'Unauthorized. Please log in.' });
  }
  next();
}

// --- Public API ---

// Get hotel settings + available dishes
app.get('/api/menu', async (req, res) => {
  try {
    const [hotelRes, dishesRes] = await Promise.all([
      pool.query('SELECT name, type, address, contact_no, whatsapp_no FROM hotel_settings WHERE id = 1'),
      pool.query('SELECT id, name, category, price, is_veg, description, available FROM dishes WHERE available = true ORDER BY category, name')
    ]);
    res.json({
      hotel: hotelRes.rows[0] || {},
      dishes: dishesRes.rows
    });
  } catch (err) {
    console.error('Error fetching menu:', err);
    res.status(500).json({ error: 'Failed to load menu' });
  }
});

// --- Admin Auth ---

app.post('/api/admin/login', (req, res) => {
  const { username, password } = req.body;
  if (username === ADMIN_USERNAME && password === ADMIN_PASSWORD) {
    const token = crypto.randomBytes(24).toString('hex');
    activeSessions.add(token);
    return res.json({ token });
  }
  res.status(401).json({ error: 'Invalid username or password' });
});

app.post('/api/admin/logout', (req, res) => {
  const token = req.headers['x-admin-token'];
  if (token) activeSessions.delete(token);
  res.json({ ok: true });
});

// --- Admin Hotel Settings ---

app.get('/api/admin/hotel', requireAdmin, async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM hotel_settings WHERE id = 1');
    res.json(rows[0] || {});
  } catch (err) {
    console.error('Error fetching hotel settings:', err);
    res.status(500).json({ error: 'Database error' });
  }
});

app.put('/api/admin/hotel', requireAdmin, async (req, res) => {
  try {
    const { name, type, address, contact_no, whatsapp_no } = req.body;
    if (!name || !type || !address || !contact_no || !whatsapp_no) {
      return res.status(400).json({ error: 'All hotel fields are required' });
    }
    const cleanWhatsapp = whatsapp_no.replace(/[^\d]/g, '');
    const { rows } = await pool.query(
      `UPDATE hotel_settings
       SET name = $1, type = $2, address = $3, contact_no = $4, whatsapp_no = $5, updated_at = CURRENT_TIMESTAMP
       WHERE id = 1
       RETURNING *`,
      [name.trim(), type, address.trim(), contact_no.trim(), cleanWhatsapp]
    );
    res.json(rows[0]);
  } catch (err) {
    console.error('Error updating hotel settings:', err);
    res.status(500).json({ error: 'Failed to update hotel settings' });
  }
});

// --- Admin Dishes CRUD ---

app.get('/api/admin/dishes', requireAdmin, async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM dishes ORDER BY category, name');
    res.json(rows);
  } catch (err) {
    console.error('Error fetching dishes:', err);
    res.status(500).json({ error: 'Database error' });
  }
});

app.post('/api/admin/dishes', requireAdmin, async (req, res) => {
  try {
    const { name, category, price, is_veg, description, available } = req.body;
    if (!name || price === undefined || price === '') {
      return res.status(400).json({ error: 'Dish name and price are required' });
    }
    const { rows } = await pool.query(
      `INSERT INTO dishes (name, category, price, is_veg, description, available)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        name.trim(),
        (category || 'Main Course').trim(),
        parseFloat(price),
        Boolean(is_veg),
        (description || '').trim(),
        available !== undefined ? Boolean(available) : true
      ]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    console.error('Error creating dish:', err);
    res.status(500).json({ error: 'Failed to create dish' });
  }
});

app.put('/api/admin/dishes/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, category, price, is_veg, description, available } = req.body;
    const { rows } = await pool.query(
      `UPDATE dishes
       SET name = $1, category = $2, price = $3, is_veg = $4, description = $5, available = $6
       WHERE id = $7
       RETURNING *`,
      [
        name.trim(),
        (category || 'Main Course').trim(),
        parseFloat(price),
        Boolean(is_veg),
        (description || '').trim(),
        Boolean(available),
        id
      ]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Dish not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error('Error updating dish:', err);
    res.status(500).json({ error: 'Failed to update dish' });
  }
});

app.delete('/api/admin/dishes/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { rowCount } = await pool.query('DELETE FROM dishes WHERE id = $1', [id]);
    if (rowCount === 0) return res.status(404).json({ error: 'Dish not found' });
    res.json({ ok: true });
  } catch (err) {
    console.error('Error deleting dish:', err);
    res.status(500).json({ error: 'Failed to delete dish' });
  }
});

// Serve admin pages
app.get('/admin/login', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin-login.html'));
});

app.get(['/admin', '/admin/'], (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

// Start server after DB init
initDb()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Failed to initialize database:', err);
    process.exit(1);
  });
