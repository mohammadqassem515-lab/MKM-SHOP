// ==========================================
// 1. Imports & Environment Configuration
// ==========================================
const express = require('express');
const cors = require('cors');
const mysql = require('mysql2');
const crypto = require('crypto');
require('dotenv').config();

// ==========================================
// 2. Express App & Global Middlewares
// ==========================================
const app = express();
const PORT = process.env.PORT || 5000;

const ALLOWED_ORDER_STATUSES = [
  'pending',
  'confirmed',
  'shipped',
  'delivered',
  'cancelled'
];

app.use(cors());
app.use(express.json());
app.use('/assets', express.static('assets'));

// ==========================================
// 3. MySQL Database Connection
// ==========================================
const db = mysql.createConnection({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'mkm-shop',
  port: process.env.DB_PORT || 3306
});

db.connect((err) => {
  if (err) {
    console.error('Failed to connect to MySQL:', err.message);
    process.exit(1);
  }
  console.log('Connected to mkm-shop MySQL database!');
});

// ==========================================
// 4. Resend Email API (Order Confirmation)
// ==========================================
async function sendOrderConfirmationEmail({
  orderId,
  customer_name,
  customer_email,
  customer_address,
  total_amount,
  items
}) {
  if (!process.env.RESEND_API_KEY) {
    console.warn('RESEND_API_KEY not configured; skipping email.');
    return;
  }

  const productIds = [
    ...new Set(
      items
        .map((item) => Number(item.product_id || item.id))
        .filter((id) => Number.isInteger(id) && id > 0)
    )
  ];

  const getNameMap = () =>
    new Promise((resolve) => {
      if (productIds.length === 0) return resolve({});
      db.query('SELECT id, title FROM products WHERE id IN (?)', [productIds], (queryErr, rows) => {
        if (queryErr) {
          console.error('Could not fetch product titles for email:', queryErr.message);
          return resolve({});
        }
        const nameMap = {};
        rows.forEach((row) => {
          nameMap[row.id] = row.title;
        });
        resolve(nameMap);
      });
    });

  const nameMap = await getNameMap();

  const itemsRows = items
    .map((item) => {
      const pid = Number(item.product_id || item.id);
      const itemLabel = item.title || item.name || nameMap[pid] || `Product #${pid}`;
      return `
        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #e5e7eb;">${itemLabel}</td>
          <td style="padding: 8px; border-bottom: 1px solid #e5e7eb; text-align: center;">${item.quantity}</td>
          <td style="padding: 8px; border-bottom: 1px solid #e5e7eb; text-align: right;">$${Number(item.price).toFixed(2)}</td>
        </tr>
      `;
    })
    .join('');

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: process.env.MAIL_FROM || 'MKM-SHOP <onboarding@resend.dev>',
        to: [customer_email],
        subject: `Order Confirmation #${orderId} - MKM-SHOP`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #232a34;">
            <h2 style="color: #2c3545; border-bottom: 2px solid #c59b6d; padding-bottom: 8px;">
              Thank you for your order, ${customer_name}!
            </h2>
            <p>Your order <strong>#${orderId}</strong> has been received and is currently being processed.</p>
            <p><strong>Delivery Address:</strong> ${customer_address}</p>
            <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
              <thead>
                <tr style="background-color: #f4f5f7; text-align: left;">
                  <th style="padding: 8px;">Item</th>
                  <th style="padding: 8px; text-align: center;">Qty</th>
                  <th style="padding: 8px; text-align: right;">Price</th>
                </tr>
              </thead>
              <tbody>${itemsRows}</tbody>
            </table>
            <p style="font-size: 16px;">
              <strong>Total Paid / Due:</strong> <span style="color: #c59b6d; font-weight: bold;">$${Number(total_amount).toFixed(2)}</span>
            </p>
            <p style="font-size: 13px; color: #6b7280;">MKM-SHOP Team</p>
          </div>
        `
      })
    });

    const data = await response.json();
    if (!response.ok) {
      console.error('Resend API error:', data);
      return;
    }
    console.log('Confirmation email sent via Resend:', data.id);
  } catch (err) {
    console.error('Failed to send confirmation email:', err.message);
  }
}

// ==========================================
// 5. Password Hashing & Verification Helpers
// ==========================================
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) {
    return password === storedHash;
  }
  const [salt, key] = storedHash.split(':');
  const keyBuffer = Buffer.from(key, 'hex');
  const derivedBuffer = crypto.scryptSync(password, salt, 64);
  if (keyBuffer.length !== derivedBuffer.length) return false;
  return crypto.timingSafeEqual(keyBuffer, derivedBuffer);
}

// ==========================================
// 6. RBAC Middleware (Admin Verification)
// ==========================================
function requireAdmin(req, res, next) {
  const userId =
    req.headers['x-user-id'] ||
    req.body?.admin_user_id ||
    req.query?.admin_user_id;

  const numericUserId = Number(userId);
  if (!userId || !Number.isInteger(numericUserId) || numericUserId <= 0) {
    return res.status(401).json({ error: 'Authentication required (missing or invalid x-user-id)' });
  }

  db.query('SELECT id, role FROM users WHERE id = ?', [numericUserId], (err, rows) => {
    if (err) {
      console.error('RBAC check failed:', err.message);
      return res.status(500).json({ error: 'Authorization check failed' });
    }
    if (rows.length === 0) {
      return res.status(401).json({ error: 'User not found' });
    }
    if (rows[0].role !== 'admin') {
      return res.status(403).json({ error: 'Forbidden: Admin access required' });
    }
    req.adminUser = rows[0];
    next();
  });
}

// ==========================================
// 7. Health Check Route
// ==========================================
app.get('/', (req, res) => {
  res.json({ status: 'MKM-SHOP backend is running' });
});

// ==========================================
// 8. Products CRUD Routes
// ==========================================
app.get('/api/products', (req, res) => {
  db.query('SELECT * FROM products ORDER BY id ASC', (err, results) => {
    if (err) {
      console.error('Error fetching products:', err.message);
      return res.status(500).json({ error: 'Database query failed' });
    }
    res.json(results);
  });
});

app.get('/api/products/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid product ID' });
  }
  db.query('SELECT * FROM products WHERE id = ?', [id], (err, rows) => {
    if (err) return res.status(500).json({ error: 'Database query failed' });
    if (rows.length === 0) return res.status(404).json({ error: 'Product not found' });
    res.json(rows[0]);
  });
});

app.post('/api/products', requireAdmin, (req, res) => {
  const { title, price, category, image, description } = req.body;
  if (!title || price === undefined || Number.isNaN(Number(price)) || Number(price) < 0) {
    return res.status(400).json({ error: 'Valid title and non-negative price are required' });
  }

  const sql = `
    INSERT INTO products (title, price, category, image, description)
    VALUES (?, ?, ?, ?, ?)
  `;
  const values = [
    String(title).trim(),
    Number(price),
    String(category || 'General').trim(),
    String(image || '/assets/default.jpg').trim(),
    String(description || '').trim()
  ];

  db.query(sql, values, (err, result) => {
    if (err) {
      console.error('Error creating product:', err.message);
      return res.status(500).json({ error: 'Failed to create product' });
    }
    res.status(201).json({
      message: 'Product created successfully',
      product: {
        id: result.insertId,
        title: values[0],
        price: values[1],
        category: values[2],
        image: values[3],
        description: values[4]
      }
    });
  });
});

app.put('/api/products/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const { title, price, category, image, description } = req.body;

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid product ID' });
  }
  if (!title || price === undefined || Number.isNaN(Number(price)) || Number(price) < 0) {
    return res.status(400).json({ error: 'Valid title and non-negative price are required' });
  }

  const sql = `
    UPDATE products
    SET title = ?, price = ?, category = ?, image = ?, description = ?
    WHERE id = ?
  `;
  const values = [
    String(title).trim(),
    Number(price),
    String(category || 'General').trim(),
    String(image || '/assets/default.jpg').trim(),
    String(description || '').trim(),
    id
  ];

  db.query(sql, values, (err, result) => {
    if (err) {
      console.error('Error updating product:', err.message);
      return res.status(500).json({ error: 'Failed to update product' });
    }
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }
    res.json({ message: 'Product updated successfully' });
  });
});

app.delete('/api/products/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid product ID' });
  }

  db.query('DELETE FROM products WHERE id = ?', [id], (err, result) => {
    if (err) {
      console.error('Error deleting product:', err.message);
      return res.status(500).json({ error: 'Failed to delete product' });
    }
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }
    res.json({ message: 'Product deleted successfully' });
  });
});

// ==========================================
// 9. Contact Messages Routes
// ==========================================
app.post('/api/contact', (req, res) => {
  const { name, email, message } = req.body;
  if (!name || !email || !message) {
    return res.status(400).json({ error: 'Name, email, and message are required' });
  }

  db.query(
    'INSERT INTO contact_messages (name, email, message) VALUES (?, ?, ?)',
    [name.trim(), email.trim(), message.trim()],
    (err, result) => {
      if (err) {
        console.error('Error saving contact message:', err.message);
        return res.status(500).json({ error: 'Database insert failed' });
      }
      res.status(201).json({ message: 'Message received successfully', id: result.insertId });
    }
  );
});

const listContactMessages = (req, res) => {
  db.query('SELECT * FROM contact_messages ORDER BY id DESC', (err, rows) => {
    if (err) {
      console.error('Error fetching messages:', err.message);
      return res.status(500).json({ error: 'Database query failed' });
    }
    res.json(rows);
  });
};

app.get('/api/contact', requireAdmin, listContactMessages);
app.get('/api/messages', requireAdmin, listContactMessages);

// ==========================================
// 10. Orders Routes (Transactional + Admin + Customer)
// ==========================================
app.post('/api/orders', (req, res) => {
  const { user_id, customer_name, customer_email, customer_address, total_amount, items } = req.body;

  if (!customer_name || !customer_email || !customer_address || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Customer details and order items are required' });
  }

  const computedTotal =
    total_amount !== undefined && total_amount !== null
      ? Number(total_amount)
      : items.reduce((sum, item) => sum + Number(item.price) * Number(item.quantity), 0);

  db.beginTransaction((err) => {
    if (err) return res.status(500).json({ error: 'Failed to start order transaction' });

    const orderSql = `
      INSERT INTO orders (user_id, customer_name, customer_email, customer_address, total_amount, status)
      VALUES (?, ?, ?, ?, ?, 'pending')
    `;

    db.query(
      orderSql,
      [user_id || null, customer_name, customer_email, customer_address, computedTotal],
      (orderErr, orderResult) => {
        if (orderErr) {
          return db.rollback(() => res.status(500).json({ error: 'Failed to create order' }));
        }

        const orderId = orderResult.insertId;
        const itemSql = 'INSERT INTO order_items (order_id, product_id, quantity, price) VALUES ?';
        const itemValues = items.map((item) => [
          orderId,
          item.product_id || item.id,
          Number(item.quantity) || 1,
          Number(item.price)
        ]);

        db.query(itemSql, [itemValues], (itemErr) => {
          if (itemErr) {
            return db.rollback(() => res.status(500).json({ error: 'Failed to save order items' }));
          }

          db.commit((commitErr) => {
            if (commitErr) {
              return db.rollback(() => res.status(500).json({ error: 'Failed to finalize order' }));
            }

            sendOrderConfirmationEmail({
              orderId,
              customer_name,
              customer_email,
              customer_address,
              total_amount: computedTotal,
              items
            });

            res.status(201).json({ message: 'Order placed successfully', orderId });
          });
        });
      }
    );
  });
});

app.get('/api/orders', requireAdmin, (req, res) => {
  db.query('SELECT * FROM orders ORDER BY id DESC', (err, rows) => {
    if (err) {
      console.error('Error fetching orders:', err.message);
      return res.status(500).json({ error: 'Database query failed' });
    }
    res.json(rows);
  });
});

app.get('/api/orders/:id/items', (req, res) => {
  const orderId = Number(req.params.id);
  const userId = Number(req.headers['x-user-id']);

  if (!Number.isInteger(orderId) || orderId <= 0) {
    return res.status(400).json({ error: 'Invalid order ID' });
  }
  if (!Number.isInteger(userId) || userId <= 0) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const checkSql = `
    SELECT o.user_id, u.role
    FROM orders o
    JOIN users u ON u.id = ?
    WHERE o.id = ?
    LIMIT 1
  `;

  db.query(checkSql, [userId, orderId], (err, rows) => {
    if (err) return res.status(500).json({ error: 'Database query failed' });
    if (rows.length === 0) return res.status(404).json({ error: 'Order or user not found' });

    const { user_id: orderOwnerId, role } = rows[0];
    if (role !== 'admin' && Number(orderOwnerId) !== userId) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const itemsSql = `
      SELECT oi.id, oi.product_id, oi.quantity, oi.price, p.title, p.image
      FROM order_items oi
      LEFT JOIN products p ON p.id = oi.product_id
      WHERE oi.order_id = ?
    `;

    db.query(itemsSql, [orderId], (itemErr, items) => {
      if (itemErr) {
        console.error('Error fetching order items:', itemErr.message);
        return res.status(500).json({ error: 'Failed to load order items' });
      }
      res.json(Array.isArray(items) ? items : []);
    });
  });
});

app.get('/api/my-orders', (req, res) => {
  const userId = Number(req.headers['x-user-id']);
  if (!Number.isInteger(userId) || userId <= 0) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  db.query('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC', [userId], (err, rows) => {
    if (err) {
      console.error('Error fetching customer orders:', err.message);
      return res.status(500).json({ error: 'Database query failed' });
    }
    res.json(Array.isArray(rows) ? rows : []);
  });
});

app.patch('/api/orders/:id/status', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const status = typeof req.body?.status === 'string' ? req.body.status.trim().toLowerCase() : '';

  if (!Number.isInteger(id) || id <= 0 || !ALLOWED_ORDER_STATUSES.includes(status)) {
    return res.status(400).json({
      error: 'Invalid order ID or status',
      allowed: ALLOWED_ORDER_STATUSES
    });
  }

  db.query('UPDATE orders SET status = ? WHERE id = ?', [status, id], (err, result) => {
    if (err) {
      console.error('Error updating order status:', err.message);
      return res.status(500).json({ error: 'Failed to update order status' });
    }
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Order not found' });
    res.json({ message: 'Order status updated', id, status });
  });
});

// ==========================================
// 11. Authentication Routes (Register & Login)
// ==========================================
app.post('/api/auth/register', (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password || String(password).length < 6) {
    return res.status(400).json({ error: 'Name, email, and password (min 6 chars) are required' });
  }

  db.query('SELECT id FROM users WHERE email = ?', [email.trim()], (checkErr, existing) => {
    if (checkErr) return res.status(500).json({ error: 'Database query failed' });
    if (existing.length > 0) return res.status(409).json({ error: 'Email is already registered' });

    const passwordHash = hashPassword(password);
    db.query(
      "INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, 'customer')",
      [name.trim(), email.trim(), passwordHash],
      (insertErr, result) => {
        if (insertErr) return res.status(500).json({ error: 'Failed to register user' });
        res.status(201).json({
          message: 'Account created successfully',
          user: { id: result.insertId, name: name.trim(), email: email.trim(), role: 'customer' }
        });
      }
    );
  });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  db.query('SELECT id, name, email, password, role FROM users WHERE email = ?', [email.trim()], (err, rows) => {
    if (err) return res.status(500).json({ error: 'Database query failed' });
    if (rows.length === 0) return res.status(401).json({ error: 'Invalid email or password' });

    const user = rows[0];
    if (!verifyPassword(password, user.password)) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    res.json({
      message: 'Login successful',
      user: { id: user.id, name: user.name, email: user.email, role: user.role }
    });
  });
});

// ==========================================
// 12. Start HTTP Server
// ==========================================
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});