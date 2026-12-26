const { Pool } = require('pg');

const isProduction = process.env.NODE_ENV === 'production' ||
  (process.env.DATABASE_URL && process.env.DATABASE_URL.includes('render.com'));

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: isProduction ? { rejectUnauthorized: false } : false,
});

async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS hotel_settings (
      id INTEGER PRIMARY KEY DEFAULT 1,
      name VARCHAR(150) NOT NULL DEFAULT 'Grand Spice Hotel',
      type VARCHAR(20) NOT NULL DEFAULT 'Both',
      address TEXT NOT NULL DEFAULT '123 Main Street, City Center',
      contact_no VARCHAR(30) NOT NULL DEFAULT '+91 98765 43210',
      whatsapp_no VARCHAR(30) NOT NULL DEFAULT '919876543210',
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS dishes (
      id SERIAL PRIMARY KEY,
      name VARCHAR(150) NOT NULL,
      category VARCHAR(80) NOT NULL DEFAULT 'Main Course',
      price NUMERIC(10, 2) NOT NULL,
      is_veg BOOLEAN NOT NULL DEFAULT true,
      description TEXT DEFAULT '',
      available BOOLEAN NOT NULL DEFAULT true,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Seed default hotel settings if none exist
  const { rows: settingsRows } = await pool.query('SELECT id FROM hotel_settings WHERE id = 1');
  if (settingsRows.length === 0) {
    await pool.query(`
      INSERT INTO hotel_settings (id, name, type, address, contact_no, whatsapp_no)
      VALUES (1, 'Grand Spice Hotel', 'Both', '123 Main Street, City Center', '+91 98765 43210', '919876543210')
    `);
  }

  // Seed sample dishes if table is empty
  const { rows: dishRows } = await pool.query('SELECT id FROM dishes LIMIT 1');
  if (dishRows.length === 0) {
    await pool.query(`
      INSERT INTO dishes (name, category, price, is_veg, description, available) VALUES
      ('Paneer Tikka', 'Starters', 220.00, true, 'Char-grilled cottage cheese cubes marinated in spiced yogurt.', true),
      ('Chicken 65', 'Starters', 260.00, false, 'Crispy spicy deep-fried chicken bites with curry leaves.', true),
      ('Butter Paneer Masala', 'Main Course', 280.00, true, 'Rich and creamy tomato gravy with soft paneer cubes.', true),
      ('Chicken Biryani', 'Main Course', 320.00, false, 'Aromatic basmati rice cooked with spiced chicken and herbs.', true),
      ('Garlic Naan', 'Breads', 60.00, true, 'Soft tandoori flatbread topped with garlic and butter.', true),
      ('Fresh Lime Soda', 'Beverages', 80.00, true, 'Refreshing sweet & salted sparkling lime drink.', true)
    `);
  }
}

module.exports = { pool, initDb };
