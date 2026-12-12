const clp = (n) => '$' + Number(n).toLocaleString('es-CL');
const $ = (id) => document.getElementById(id);
let products = [];
let cart = JSON.parse(localStorage.getItem('mgntr-cart') || '{}'); // { productId: qty }

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function save() { localStorage.setItem('mgntr-cart', JSON.stringify(cart)); renderCart(); renderGrid(); }

function stockLabel(p) {
  if (p.stock <= 0) return '<span class="stock out">Agotado</span>';
  if (p.stock === 1) return '<span class="stock low">¡Última unidad!</span>';
  return `<span class="stock ${p.stock <= 2 ? 'low' : ''}">Quedan ${p.stock}</span>`;
}

function renderGrid() {
  if (!products.length) { $('grid').innerHTML = '<p class="empty">Pronto subiremos nuevas piezas.</p>'; return; }
  $('grid').innerHTML = products.map((p) => {
    const inCart = cart[p.id] || 0;
    const canAdd = p.stock > inCart;
    return `<article class="card ${p.stock <= 0 ? 'soldout' : ''}">
      <img src="${esc(p.image || '/img/ejemplo.svg')}" alt="${esc(p.name)}" loading="lazy">
      <h2>${esc(p.name)}</h2>
      ${p.description ? `<p>${esc(p.description)}</p>` : ''}
      <div class="price">${clp(p.price)}</div>
      ${stockLabel(p)}
      <button class="btn" data-add="${p.id}" ${canAdd ? '' : 'disabled'}>
        ${p.stock <= 0 ? 'Agotado' : canAdd ? 'Agregar al carro' : 'Ya tienes todas las disponibles'}
      </button>
    </article>`;
  }).join('');
}

function renderCart() {
  // Ajusta el carro al stock real (por si alguien compró mientras tanto)
  for (const id of Object.keys(cart)) {
    const p = products.find((x) => x.id === Number(id));
    if (!p || p.stock <= 0) delete cart[id];
    else if (cart[id] > p.stock) cart[id] = p.stock;
  }
  localStorage.setItem('mgntr-cart', JSON.stringify(cart));
  const entries = Object.entries(cart);
  $('cartCount').textContent = entries.reduce((s, [, q]) => s + q, 0);
  $('lines').innerHTML = entries.length ? entries.map(([id, qty]) => {
    const p = products.find((x) => x.id === Number(id));
    return `<div class="line">
      <img src="${esc(p.image || '/img/ejemplo.svg')}" alt="">
      <div><div>${esc(p.name)}</div><small>${clp(p.price)} c/u</small></div>
      <div class="qty"><button data-dec="${id}" aria-label="Quitar uno">−</button>${qty}<button data-inc="${id}" aria-label="Agregar uno" ${qty >= p.stock ? 'disabled' : ''}>+</button></div>
    </div>`;
  }).join('') : '<p class="empty">Tu carro está vacío.</p>';
  $('total').textContent = clp(entries.reduce((s, [id, q]) => s + products.find((x) => x.id === Number(id)).price * q, 0));
  $('pay').disabled = !entries.length;
}

async function load() {
  const [prods, cfg] = await Promise.all([fetch('/api/products').then((r) => r.json()), fetch('/api/config').then((r) => r.json())]);
  products = prods;
  $('method').innerHTML = (cfg.mercadoPago ? '<option value="mercadopago">Mercado Pago (tarjeta, débito, crédito)</option>' : '') +
    '<option value="transferencia">Transferencia bancaria</option>';
  renderCart(); renderGrid();
}

document.addEventListener('click', (e) => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.add) { const id = t.dataset.add; cart[id] = (cart[id] || 0) + 1; save(); $('drawer').classList.add('open'); }
  if (t.dataset.inc) { cart[t.dataset.inc]++; save(); }
  if (t.dataset.dec) { if (--cart[t.dataset.dec] <= 0) delete cart[t.dataset.dec]; save(); }
});
$('openCart').onclick = () => $('drawer').classList.add('open');
$('closeCart').onclick = () => $('drawer').classList.remove('open');

$('checkout').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('error').hidden = true; $('pay').disabled = true; $('pay').textContent = 'Procesando…';
  try {
    const r = await fetch('/api/orders', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer: { name: $('name').value, email: $('email').value, phone: $('phone').value, address: $('address').value },
        items: Object.entries(cart).map(([productId, qty]) => ({ productId: Number(productId), qty })),
        paymentMethod: $('method').value,
      }),
    });
    const data = await r.json();
    if (!r.ok) {
      $('error').textContent = data.error || 'No se pudo completar la compra';
      $('error').hidden = false;
      await load(); // refresca stock real
      return;
    }
    cart = {}; localStorage.removeItem('mgntr-cart');
    if (data.redirectUrl) { location.href = data.redirectUrl; return; }
    sessionStorage.setItem('mgntr-order-' + data.orderId, JSON.stringify(data));
    location.href = '/pedido.html?id=' + data.orderId;
  } finally {
    $('pay').disabled = false; $('pay').textContent = 'Comprar';
  }
});

load();
setInterval(load, 60000);
