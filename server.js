// Servidor de la tienda HATTORI.
// Configuración por variables de entorno (ver README.md).
const express = require('express');
const multer = require('multer');
const crypto = require('node:crypto');
const path = require('node:path');
const fs = require('node:fs');
const { createStore, StockError } = require('./db');

const config = {
  port: Number(process.env.PORT || 3000),
  dataDir: process.env.DATA_DIR || path.join(__dirname, 'data'),
  adminPassword: process.env.ADMIN_PASSWORD || '',
  baseUrl: (process.env.BASE_URL || '').replace(/\/$/, ''),
  mpAccessToken: process.env.MP_ACCESS_TOKEN || '',
  whatsapp: process.env.WHATSAPP || '',
  transferInfo: process.env.DATOS_TRANSFERENCIA || '',
  reserveTransferMinutes: Number(process.env.RESERVA_TRANSFERENCIA_MIN || 24 * 60),
  reserveMpMinutes: Number(process.env.RESERVA_MERCADOPAGO_MIN || 30),
};

function createApp(store, cfg = config) {
  const app = express();
  const uploadsDir = path.join(cfg.dataDir, 'uploads');
  fs.mkdirSync(uploadsDir, { recursive: true });

  const upload = multer({
    storage: multer.diskStorage({
      destination: uploadsDir,
      filename: (_req, file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(4).toString('hex')}${path.extname(file.originalname).toLowerCase()}`),
    }),
    limits: { fileSize: 8 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => cb(null, /^image\/(jpeg|png|webp|gif)$/.test(file.mimetype)),
  });

  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: false }));

  // ---------- API pública ----------
  app.get('/api/config', (_req, res) => {
    res.json({
      mercadoPago: Boolean(cfg.mpAccessToken),
      transferencia: true,
      whatsapp: cfg.whatsapp,
    });
  });

  app.get('/api/products', (_req, res) => res.json(store.listProducts()));

  app.post('/api/orders', async (req, res) => {
    const { customer = {}, items = [], paymentMethod } = req.body || {};
    const name = String(customer.name || '').trim();
    const email = String(customer.email || '').trim();
    if (!name || !/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ error: 'Falta tu nombre o un correo válido' });
    const method = paymentMethod === 'mercadopago' && cfg.mpAccessToken ? 'mercadopago' : 'transferencia';
    if (!Array.isArray(items) || items.length > 50) return res.status(400).json({ error: 'Carro inválido' });

    let order;
    try {
      order = store.createOrder({
        customer: { name, email, phone: String(customer.phone || '').trim(), address: String(customer.address || '').trim() },
        items,
        paymentMethod: method,
        reserveMinutes: method === 'mercadopago' ? cfg.reserveMpMinutes : cfg.reserveTransferMinutes,
      });
    } catch (err) {
      if (err instanceof StockError) return res.status(409).json({ error: err.message, productId: err.productId, available: err.available });
      return res.status(400).json({ error: err.message });
    }

    if (method === 'mercadopago') {
      try {
        const pref = await createMpPreference(order, cfg);
        store.setPaymentRef(order.id, pref.id);
        return res.json({ orderId: order.id, total: order.total, paymentMethod: method, redirectUrl: pref.init_point });
      } catch (err) {
        console.error('Mercado Pago:', err.message);
        store.releaseOrder(order.id, 'cancelado', 'No se pudo crear el pago en Mercado Pago');
        return res.status(502).json({ error: 'No pudimos conectar con Mercado Pago. Intenta de nuevo o paga por transferencia.' });
      }
    }

    res.json({
      orderId: order.id,
      total: order.total,
      paymentMethod: method,
      expiresAt: order.expires_at,
      transferInfo: cfg.transferInfo,
      whatsapp: cfg.whatsapp,
    });
  });

  app.get('/api/orders/:id/status', (req, res) => {
    const o = store.getOrder(Number(req.params.id));
    if (!o) return res.status(404).json({ error: 'Pedido no existe' });
    res.json({ id: o.id, status: o.status, total: o.total });
  });

  // Aviso de Mercado Pago cuando cambia un pago. Siempre se confirma consultando la API de MP.
  app.post('/api/webhooks/mercadopago', async (req, res) => {
    res.sendStatus(200);
    if (!cfg.mpAccessToken) return;
    const type = req.query.type || req.query.topic || req.body?.type;
    const paymentId = req.query['data.id'] || req.query.id || req.body?.data?.id;
    if (type !== 'payment' || !paymentId) return;
    try {
      const r = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`, {
        headers: { Authorization: `Bearer ${cfg.mpAccessToken}` },
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const pay = await r.json();
      const orderId = Number(pay.external_reference);
      const order = orderId && store.getOrder(orderId);
      if (!order) return;
      if (pay.status === 'approved' && pay.transaction_amount >= order.total) {
        store.markPaid(orderId, `Mercado Pago ${pay.id}`);
      } else if (['rejected', 'cancelled'].includes(pay.status)) {
        store.releaseOrder(orderId, 'cancelado', `Mercado Pago ${pay.status}`);
      }
    } catch (err) {
      console.error('Webhook Mercado Pago:', err.message);
    }
  });

  // ---------- Administración (protegida con contraseña) ----------
  function requireAdmin(req, res, next) {
    const header = req.headers.authorization || '';
    const [, b64 = ''] = header.split(' ');
    const pass = Buffer.from(b64, 'base64').toString().split(':').slice(1).join(':');
    const ok = cfg.adminPassword && pass.length === cfg.adminPassword.length &&
      crypto.timingSafeEqual(Buffer.from(pass), Buffer.from(cfg.adminPassword));
    if (ok) return next();
    res.set('WWW-Authenticate', 'Basic realm="HATTORI admin"');
    res.status(401).send(cfg.adminPassword ? 'Acceso restringido' : 'Configura ADMIN_PASSWORD para usar el panel');
  }

  const admin = express.Router();
  admin.use(requireAdmin);
  admin.get('/products', (_req, res) => res.json(store.listAllProducts()));

  const photos = upload.fields([{ name: 'image', maxCount: 1 }, { name: 'gallery', maxCount: 8 }]);

  function productFields(body, files = {}) {
    const file = files.image?.[0];
    const f = {};
    if (body.name !== undefined) f.name = String(body.name).trim();
    if (body.description !== undefined) f.description = String(body.description).trim();
    if (body.price !== undefined) f.price = Math.max(0, Math.round(Number(body.price) || 0));
    if (body.stock !== undefined) f.stock = Math.max(0, Math.round(Number(body.stock) || 0));
    if (body.category !== undefined) f.category = String(body.category).trim().toLowerCase() || 'ropa';
    if (body.active !== undefined) f.active = body.active === true || body.active === 'true' || body.active === 'on' || body.active === '1';
    if (file) f.image = `/uploads/${file.filename}`;
    if (files.gallery?.length) f.gallery = files.gallery.map((g) => `/uploads/${g.filename}`);
    if (body.clearGallery === 'true') f.gallery = [];
    return f;
  }

  admin.post('/products', photos, (req, res) => {
    const f = productFields(req.body, req.files);
    if (!f.name || !f.price) return res.status(400).json({ error: 'Nombre y precio son obligatorios' });
    res.json(store.addProduct({ ...f, stock: f.stock ?? 0, active: f.active ?? true }));
  });

  admin.patch('/products/:id', photos, (req, res) => {
    const p = store.updateProduct(Number(req.params.id), productFields(req.body, req.files));
    if (!p) return res.status(404).json({ error: 'Producto no existe' });
    res.json(p);
  });

  admin.get('/orders', (_req, res) => res.json(store.listOrders()));
  admin.post('/orders/:id/paid', (req, res) => res.json(store.markPaid(Number(req.params.id), 'Marcado pagado en el panel')));
  admin.post('/orders/:id/cancel', (req, res) => res.json(store.releaseOrder(Number(req.params.id), 'cancelado', 'Cancelado en el panel')));

  app.use('/api/admin', admin);
  app.get('/admin', requireAdmin, (_req, res) => res.sendFile(path.join(__dirname, 'views', 'admin.html')));

  app.use('/uploads', express.static(uploadsDir, { maxAge: '7d' }));
  app.use(express.static(path.join(__dirname, 'public')));
  return app;
}

async function createMpPreference(order, cfg) {
  const base = cfg.baseUrl;
  const body = {
    items: order.items.map((it) => ({
      id: String(it.product_id),
      title: it.name,
      quantity: it.qty,
      unit_price: it.unit_price,
      currency_id: 'CLP',
    })),
    payer: { name: order.customer_name, email: order.email },
    external_reference: String(order.id),
    notification_url: `${base}/api/webhooks/mercadopago`,
    back_urls: {
      success: `${base}/pedido.html?id=${order.id}`,
      pending: `${base}/pedido.html?id=${order.id}`,
      failure: `${base}/pedido.html?id=${order.id}`,
    },
    auto_return: 'approved',
    expires: true,
    expiration_date_to: new Date(Date.parse(order.expires_at.replace(' ', 'T') + 'Z')).toISOString(),
  };
  const r = await fetch('https://api.mercadopago.com/checkout/preferences', {
    method: 'POST',
    headers: { Authorization: `Bearer ${cfg.mpAccessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}: ${await r.text()}`);
  return r.json();
}

function seedIfEmpty(store) {
  if (store.listAllProducts().length) return;
  const d = 'Producto de ejemplo: reemplázalo desde /admin.';
  store.addProduct({ name: 'Chaqueta vintage', description: d, price: 34990, stock: 4, image: '/img/chaqueta.svg', category: 'ropa' });
  store.addProduct({ name: 'Bolso de cuero', description: d, price: 24990, stock: 3, image: '/img/bolso.svg', category: 'accesorios' });
  store.addProduct({ name: 'Zapatillas retro', description: d, price: 29990, stock: 1, image: '/img/zapatilla.svg', category: 'calzado' });
  store.addProduct({ name: 'Lentes de sol', description: 'Así se ve un producto agotado.', price: 14990, stock: 0, image: '/img/lentes.svg', category: 'accesorios' });
  store.addProduct({
    name: 'Jeans deshilachados', price: 39990, stock: 3, category: 'ropa',
    description: 'Denim azul lavado con costuras deshilachadas, bolsillos curvos con broche y ojetillos. Corte ancho.',
    image: '/productos/deshilachado-frente.jpg',
    gallery: ['/productos/deshilachado-espalda.jpg', '/productos/deshilachado-detalle.jpg', '/productos/deshilachado-detalle-espalda.jpg'],
  });
  store.addProduct({
    name: 'Jeans negro bordado', price: 39990, stock: 3, category: 'ropa',
    description: 'Denim negro lavado con paneles deshilachados, bordado rojo en piernas y pretina elástica. Corte ancho.',
    image: '/productos/negro-frente.jpg',
    gallery: ['/productos/negro-espalda.jpg', '/productos/negro-detalle.jpg', '/productos/negro-detalle-espalda.jpg'],
  });
  store.addProduct({
    name: 'Pantalón pintado', price: 39990, stock: 3, category: 'ropa',
    description: 'Denim crudo teñido a mano con paneles de trama pintada en las piernas y pretina con presillas. Corte ancho.',
    image: '/productos/pintado-frente.jpg',
    gallery: ['/productos/pintado-espalda.jpg', '/productos/pintado-detalle.jpg'],
  });
}

if (require.main === module) {
  const store = createStore(path.join(config.dataDir, 'tienda.db'));
  seedIfEmpty(store);
  setInterval(() => {
    const n = store.expireOverdue();
    if (n) console.log(`Reservas vencidas liberadas: ${n}`);
  }, 60 * 1000).unref();
  store.expireOverdue();
  if (!config.adminPassword) console.warn('Aviso: ADMIN_PASSWORD no está configurada; el panel /admin está bloqueado.');
  createApp(store).listen(config.port, () => console.log(`HATTORI tienda en http://localhost:${config.port}`));
}

module.exports = { createApp, seedIfEmpty };
