const test = require('node:test');
const assert = require('node:assert');
const os = require('node:os');
const path = require('node:path');
const fs = require('node:fs');
const { createStore, StockError } = require('../db');
const { createApp } = require('../server');

const customer = { name: 'Ana', email: 'ana@example.com' };

function freshStore() {
  return createStore(':memory:');
}

test('no se puede vender más de lo disponible', () => {
  const s = freshStore();
  const p = s.addProduct({ name: 'Chaqueta', price: 20000, stock: 3 });
  assert.throws(() => s.createOrder({ customer, items: [{ productId: p.id, qty: 4 }], paymentMethod: 'transferencia', reserveMinutes: 60 }),
    (e) => e instanceof StockError && e.available === 3);
  assert.strictEqual(s.getProduct(p.id).stock, 3);
});

test('vender todo deja el producto agotado y el siguiente pedido falla', () => {
  const s = freshStore();
  const p = s.addProduct({ name: 'Bolso', price: 15000, stock: 4 });
  s.createOrder({ customer, items: [{ productId: p.id, qty: 3 }], paymentMethod: 'transferencia', reserveMinutes: 60 });
  s.createOrder({ customer, items: [{ productId: p.id, qty: 1 }], paymentMethod: 'transferencia', reserveMinutes: 60 });
  assert.strictEqual(s.getProduct(p.id).stock, 0);
  assert.throws(() => s.createOrder({ customer, items: [{ productId: p.id, qty: 1 }], paymentMethod: 'transferencia', reserveMinutes: 60 }), /agotado/);
});

test('si un producto del carro no alcanza, no se reserva ninguno', () => {
  const s = freshStore();
  const a = s.addProduct({ name: 'A', price: 1000, stock: 3 });
  const b = s.addProduct({ name: 'B', price: 1000, stock: 1 });
  assert.throws(() => s.createOrder({ customer, items: [{ productId: a.id, qty: 2 }, { productId: b.id, qty: 2 }], paymentMethod: 'transferencia', reserveMinutes: 60 }));
  assert.strictEqual(s.getProduct(a.id).stock, 3);
  assert.strictEqual(s.getProduct(b.id).stock, 1);
});

test('cancelar o vencer un pedido devuelve el stock', () => {
  const s = freshStore();
  const p = s.addProduct({ name: 'Polera', price: 9990, stock: 3 });
  const o1 = s.createOrder({ customer, items: [{ productId: p.id, qty: 2 }], paymentMethod: 'transferencia', reserveMinutes: 60 });
  s.releaseOrder(o1.id);
  assert.strictEqual(s.getProduct(p.id).stock, 3);

  const o2 = s.createOrder({ customer, items: [{ productId: p.id, qty: 3 }], paymentMethod: 'transferencia', reserveMinutes: 60 });
  s.db.prepare("UPDATE orders SET expires_at = datetime('now', '-1 minutes') WHERE id = ?").run(o2.id);
  assert.strictEqual(s.expireOverdue(), 1);
  assert.strictEqual(s.getOrder(o2.id).status, 'vencido');
  assert.strictEqual(s.getProduct(p.id).stock, 3);
});

test('pagar un pedido lo confirma y no devuelve stock', () => {
  const s = freshStore();
  const p = s.addProduct({ name: 'Gorro', price: 5000, stock: 3 });
  const o = s.createOrder({ customer, items: [{ productId: p.id, qty: 1 }], paymentMethod: 'transferencia', reserveMinutes: 60 });
  s.markPaid(o.id);
  s.releaseOrder(o.id);
  assert.strictEqual(s.getOrder(o.id).status, 'pagado');
  assert.strictEqual(s.getProduct(p.id).stock, 2);
});

test('pago que llega tarde, cuando ya se vendió a otra persona, queda marcado para devolver', () => {
  const s = freshStore();
  const p = s.addProduct({ name: 'Anillo', price: 30000, stock: 1 });
  const o1 = s.createOrder({ customer, items: [{ productId: p.id, qty: 1 }], paymentMethod: 'mercadopago', reserveMinutes: 30 });
  s.releaseOrder(o1.id, 'vencido');
  s.createOrder({ customer, items: [{ productId: p.id, qty: 1 }], paymentMethod: 'transferencia', reserveMinutes: 60 });
  assert.strictEqual(s.markPaid(o1.id).status, 'pagado_sin_stock');
  assert.strictEqual(s.getProduct(p.id).stock, 0);
});

test('API: compras simultáneas nunca superan el stock', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mgntr-'));
  const s = createStore(path.join(dir, 't.db'));
  const p = s.addProduct({ name: 'Lentes', price: 12000, stock: 4 });
  const app = createApp(s, { dataDir: dir, adminPassword: 'x', reserveTransferMinutes: 60, reserveMpMinutes: 30 });
  const server = app.listen(0);
  const url = `http://127.0.0.1:${server.address().port}`;
  try {
    const attempts = await Promise.all(Array.from({ length: 10 }, () => fetch(`${url}/api/orders`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ customer, items: [{ productId: p.id, qty: 1 }], paymentMethod: 'transferencia' }),
    })));
    const ok = attempts.filter((r) => r.ok).length;
    assert.strictEqual(ok, 4);
    assert.strictEqual(attempts.filter((r) => r.status === 409).length, 6);
    const list = await (await fetch(`${url}/api/products`)).json();
    assert.strictEqual(list[0].stock, 0);
    assert.strictEqual((await fetch(`${url}/api/admin/products`)).status, 401);
  } finally {
    server.close();
  }
});
