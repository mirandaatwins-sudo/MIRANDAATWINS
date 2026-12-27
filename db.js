// Base de datos de la tienda: productos, stock y pedidos.
// El stock se descuenta dentro de una transacción con la condición "stock >= cantidad",
// así nunca se puede vender más de lo que hay, aunque dos personas compren al mismo tiempo.
const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const path = require('node:path');

class StockError extends Error {
  constructor(message, productId, available) {
    super(message);
    this.name = 'StockError';
    this.productId = productId;
    this.available = available;
  }
}

function openDb(file) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      price INTEGER NOT NULL CHECK (price >= 0),
      stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
      image TEXT NOT NULL DEFAULT '',
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      total INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'pendiente',
      payment_method TEXT NOT NULL,
      payment_ref TEXT NOT NULL DEFAULT '',
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      expires_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS order_items (
      order_id INTEGER NOT NULL REFERENCES orders(id),
      product_id INTEGER NOT NULL REFERENCES products(id),
      name TEXT NOT NULL,
      qty INTEGER NOT NULL CHECK (qty > 0),
      unit_price INTEGER NOT NULL
    );
  `);
  // Migración: galería de fotos extra por producto (lista JSON de rutas).
  const cols = db.prepare('PRAGMA table_info(products)').all().map((c) => c.name);
  if (!cols.includes('gallery')) db.exec("ALTER TABLE products ADD COLUMN gallery TEXT NOT NULL DEFAULT '[]'");
  // Migración: categoría de cada pieza (ropa, accesorios, calzado…).
  if (!cols.includes('category')) db.exec("ALTER TABLE products ADD COLUMN category TEXT NOT NULL DEFAULT 'ropa'");
  return db;
}

function withGallery(p) {
  if (!p) return p;
  let g = [];
  try { g = JSON.parse(p.gallery || '[]'); } catch { g = []; }
  return { ...p, gallery: Array.isArray(g) ? g : [] };
}

function createStore(file) {
  const db = openDb(file);

  function tx(fn) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = fn();
      db.exec('COMMIT');
      return result;
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  const q = {
    listPublic: db.prepare('SELECT id, name, description, price, stock, image, gallery, category FROM products WHERE active = 1 ORDER BY stock = 0, created_at DESC, id DESC'),
    listAll: db.prepare('SELECT * FROM products ORDER BY id DESC'),
    get: db.prepare('SELECT * FROM products WHERE id = ?'),
    insert: db.prepare('INSERT INTO products (name, description, price, stock, image, active, gallery, category) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'),
    take: db.prepare('UPDATE products SET stock = stock - ? WHERE id = ? AND active = 1 AND stock >= ?'),
    give: db.prepare('UPDATE products SET stock = stock + ? WHERE id = ?'),
    insertOrder: db.prepare(`INSERT INTO orders (customer_name, email, phone, address, total, payment_method, expires_at)
                             VALUES (?, ?, ?, ?, ?, ?, datetime('now', ?))`),
    insertItem: db.prepare('INSERT INTO order_items (order_id, product_id, name, qty, unit_price) VALUES (?, ?, ?, ?, ?)'),
    getOrder: db.prepare('SELECT * FROM orders WHERE id = ?'),
    items: db.prepare('SELECT * FROM order_items WHERE order_id = ?'),
    listOrders: db.prepare('SELECT * FROM orders ORDER BY id DESC LIMIT 200'),
    setStatus: db.prepare('UPDATE orders SET status = ?, note = ? WHERE id = ?'),
    setRef: db.prepare('UPDATE orders SET payment_ref = ? WHERE id = ?'),
    overdue: db.prepare("SELECT id FROM orders WHERE status = 'pendiente' AND expires_at <= datetime('now')"),
  };

  const store = {
    db,
    StockError,

    listProducts: () => q.listPublic.all().map(withGallery),
    listAllProducts: () => q.listAll.all().map(withGallery),
    getProduct: (id) => withGallery(q.get.get(id)),

    addProduct({ name, description = '', price, stock, image = '', active = true, gallery = [], category = 'ropa' }) {
      const r = q.insert.run(name, description, price, stock, image, active ? 1 : 0, JSON.stringify(gallery), category);
      return withGallery(q.get.get(Number(r.lastInsertRowid)));
    },

    updateProduct(id, fields) {
      const allowed = ['name', 'description', 'price', 'stock', 'image', 'active', 'gallery', 'category'];
      const sets = [];
      const values = [];
      for (const key of allowed) {
        if (fields[key] === undefined) continue;
        sets.push(`${key} = ?`);
        values.push(key === 'active' ? (fields[key] ? 1 : 0) : key === 'gallery' ? JSON.stringify(fields[key]) : fields[key]);
      }
      if (sets.length) db.prepare(`UPDATE products SET ${sets.join(', ')} WHERE id = ?`).run(...values, id);
      return withGallery(q.get.get(id));
    },

    // Crea un pedido y reserva el stock. Si algún producto no alcanza, no se reserva nada.
    createOrder({ customer, items, paymentMethod, reserveMinutes }) {
      const merged = new Map();
      for (const it of items) {
        const id = Number(it.productId);
        const qty = Number(it.qty);
        if (!Number.isInteger(id) || !Number.isInteger(qty) || qty < 1) throw new Error('Producto o cantidad inválida');
        merged.set(id, (merged.get(id) || 0) + qty);
      }
      if (!merged.size) throw new Error('El carro está vacío');

      return tx(() => {
        let total = 0;
        const lines = [];
        for (const [id, qty] of merged) {
          const p = q.get.get(id);
          if (!p || !p.active) throw new StockError('Este producto ya no está disponible', id, 0);
          const r = q.take.run(qty, id, qty);
          if (r.changes === 0) {
            const msg = p.stock === 0 ? `"${p.name}" está agotado` : `De "${p.name}" solo quedan ${p.stock}`;
            throw new StockError(msg, id, p.stock);
          }
          total += p.price * qty;
          lines.push({ p, qty });
        }
        const o = q.insertOrder.run(customer.name, customer.email, customer.phone || '', customer.address || '',
          total, paymentMethod, `+${Math.max(1, Math.round(reserveMinutes))} minutes`);
        const orderId = Number(o.lastInsertRowid);
        for (const { p, qty } of lines) q.insertItem.run(orderId, p.id, p.name, qty, p.price);
        return store.getOrder(orderId);
      });
    },

    getOrder(id) {
      const o = q.getOrder.get(id);
      if (!o) return null;
      return { ...o, items: q.items.all(id) };
    },

    listOrders: () => q.listOrders.all().map((o) => ({ ...o, items: q.items.all(o.id) })),

    setPaymentRef: (id, ref) => q.setRef.run(ref, id),

    // Marca un pedido como pagado. Si la reserva ya había vencido, intenta volver a tomar el stock;
    // si ya no hay, lo deja como "pagado_sin_stock" para devolver el dinero a mano.
    markPaid(id, note = '') {
      return tx(() => {
        const o = q.getOrder.get(id);
        if (!o) throw new Error('Pedido no existe');
        if (o.status === 'pagado') return store.getOrder(id);
        if (o.status === 'pendiente') {
          q.setStatus.run('pagado', note, id);
          return store.getOrder(id);
        }
        // cancelado o vencido: el stock se devolvió, hay que volver a tomarlo
        const items = q.items.all(id);
        const ok = items.every((it) => q.get.get(it.product_id)?.stock >= it.qty);
        if (ok) {
          for (const it of items) q.give.run(-it.qty, it.product_id);
          q.setStatus.run('pagado', note || `Pagado después de ${o.status}`, id);
        } else {
          q.setStatus.run('pagado_sin_stock', note || 'Pago recibido pero ya no hay stock: devolver dinero', id);
        }
        return store.getOrder(id);
      });
    },

    // Cancela un pedido pendiente y devuelve las unidades al stock.
    releaseOrder(id, status = 'cancelado', note = '') {
      return tx(() => {
        const o = q.getOrder.get(id);
        if (!o || o.status !== 'pendiente') return o ? store.getOrder(id) : null;
        for (const it of q.items.all(id)) q.give.run(it.qty, it.product_id);
        q.setStatus.run(status, note, id);
        return store.getOrder(id);
      });
    },

    // Libera las reservas de pedidos que no se pagaron a tiempo.
    expireOverdue() {
      const ids = q.overdue.all().map((r) => r.id);
      for (const id of ids) store.releaseOrder(id, 'vencido', 'Reserva vencida sin pago');
      return ids.length;
    },
  };
  return store;
}

module.exports = { createStore, StockError };
