const clp = (n) => '$' + Number(n).toLocaleString('es-CL');
const $ = (id) => document.getElementById(id);
let products = [];
let categoria = '';
const CATEGORIAS = { ropa: 'Ropa', accesorios: 'Accesorios', calzado: 'Calzado' };
const nombreCat = (c) => CATEGORIAS[c] || (c ? c[0].toUpperCase() + c.slice(1) : '');
let cart = JSON.parse(localStorage.getItem('oren-cart') || '{}'); // { productId: qty }

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function save() { localStorage.setItem('oren-cart', JSON.stringify(cart)); renderCart(); renderGrid(); }

function stockLabel(p) {
  if (p.stock <= 0) return '<span class="stock out">Agotado</span>';
  if (p.stock === 1) return '<span class="stock low">Última unidad</span>';
  return `<span class="stock ${p.stock <= 2 ? 'low' : ''}">Quedan ${p.stock}</span>`;
}

function renderFiltros() {
  const cats = [...new Set(products.map((p) => p.category || 'ropa'))];
  $('filtros').innerHTML = ['', ...cats].map((c) =>
    `<button class="link ${c === categoria ? 'on' : ''}" data-cat="${esc(c)}">${c ? esc(nombreCat(c)) : 'Todo'}</button>`).join('');
  document.querySelectorAll('.nav [data-cat]').forEach((a) => a.classList.toggle('on', a.dataset.cat === categoria && categoria !== ''));
}

function renderGrid() {
  renderFiltros();
  const lista = categoria ? products.filter((p) => (p.category || 'ropa') === categoria) : products;
  const disponibles = lista.filter((p) => p.stock > 0).length;
  $('countLabel').textContent = lista.length ? `${disponibles} de ${lista.length} disponibles` : '';
  if (!lista.length) { $('grid').innerHTML = `<p class="empty label">${categoria ? 'Pronto subiremos ' + esc(nombreCat(categoria).toLowerCase()) + '.' : 'Pronto subiremos nuevas piezas.'}</p>`; return; }
  $('grid').innerHTML = lista.map((p) => {
    const inCart = cart[p.id] || 0;
    const canAdd = p.stock > inCart;
    return `<article class="card ${p.stock <= 0 ? 'soldout' : ''}">
      <div class="meta"><h2>${esc(p.name)}<small>${esc(nombreCat(p.category || 'ropa'))}</small></h2><span class="price">${clp(p.price)}</span></div>
      <div class="ph" data-open="${p.id}" role="button" tabindex="0" aria-label="Ver ${esc(p.name)}">
        <img src="${esc(p.image || '/img/ejemplo.svg')}" alt="${esc(p.name)}" loading="lazy">
        ${p.gallery?.length ? `<img class="alt" src="${esc(p.gallery[0])}" alt="" loading="lazy">` : ''}
        ${p.stock === 1 ? '<span class="badge">Última</span>' : ''}
      </div>
      ${p.description ? `<p class="desc">${esc(p.description)}</p>` : ''}
      <div class="info">
        ${stockLabel(p)}
        <button class="link" data-add="${p.id}" ${canAdd ? '' : 'disabled'}>
          ${p.stock <= 0 ? 'Se fue' : canAdd ? 'Agregar +' : 'Ya las tienes todas'}
        </button>
      </div>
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
  localStorage.setItem('oren-cart', JSON.stringify(cart));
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
  const primera = !products.length;
  products = prods;
  if (cfg.whatsapp) { $('waLink').href = 'https://wa.me/' + String(cfg.whatsapp).replace(/\D/g, ''); $('waLink').hidden = false; }
  $('method').innerHTML = (cfg.mercadoPago ? '<option value="mercadopago">Mercado Pago (tarjeta, débito, crédito)</option>' : '') +
    '<option value="transferencia">Transferencia bancaria</option>';
  if (primera && location.hash.slice(1) in CATEGORIAS) categoria = location.hash.slice(1);
  renderCart(); renderGrid();
  if (primera && categoria) document.querySelector('#piezas .section-head').scrollIntoView();
}

// Ficha de la prenda: hoja de cuaderno de estudio (papel, máquina de escribir, notas a mano y sellos)
function openProduct(id) {
  const p = products.find((x) => x.id === Number(id)); if (!p) return;
  const inCart = cart[p.id] || 0; const canAdd = p.stock > inCart;
  const fotos = [p.image || '/img/ejemplo.svg', ...(p.gallery || [])];
  const n = String(p.id).padStart(2, '0');
  const quedan = p.stock <= 0 ? 'agotado' : p.stock === 1 ? 'la última' : `${p.stock} unidades`;
  $('ficha').innerHTML = `
    <div class="ficha-fotos">
      <figure class="cuadro principal"><img src="${esc(fotos[0])}" alt="${esc(p.name)}"></figure>
      ${fotos.length > 1 ? `<div class="tira">${fotos.slice(1).map((f, i) => `<figure class="cuadro"><img src="${esc(f)}" alt="${esc(p.name)}, foto ${i + 2}" loading="lazy"><figcaption>pieza_${n} / ${String(i + 2).padStart(2, '0')}</figcaption></figure>`).join('')}</div>` : ''}
    </div>
    <div class="ficha-info">
      <button class="link cerrar" data-close>Cerrar</button>
      <header class="hoja-cab">
        <span class="maquina">Estudio de prenda</span>
        <span class="sub">/ cuaderno hattori</span>
      </header>
      <div class="caja fila">
        <span class="campo">pieza:</span><h2 class="maquina">${esc(p.name)}</h2>
        <span class="campo">nº:</span><span class="mano grande">${n}</span>
      </div>
      <div class="notas">
        <span class="campo">notas:</span>
        ${p.description ? `<p class="mano">${esc(p.description)}</p>` : '<p class="mano">—</p>'}
      </div>
      <div class="pie-hoja">
        <div class="caja tabla">
          <div><span class="campo">precio:</span><span class="mano">${clp(p.price)}</span></div>
          <div><span class="campo">quedan:</span><span class="mano">${quedan}</span></div>
          <div><span class="campo">tipo:</span><span class="mano">${esc(nombreCat(p.category || 'ropa'))}</span></div>
        </div>
        <img class="mancha" src="/marca/mancha-tinta.png" alt="">
      </div>
      <div class="sellos" aria-label="Sin reposición. Elegida a mano.">
        <span class="sello">Sin reposición</span><span class="sello rojo">Elegida a mano</span>
      </div>
      <button class="btn maquina" data-add="${p.id}" ${canAdd ? '' : 'disabled'}>${p.stock <= 0 ? 'Agotado' : canAdd ? 'Agregar al carro' : 'Ya las tienes todas'}</button>
      <p class="indice">hattori_2026 &nbsp; pieza_${n} &nbsp; ${esc((p.category || 'ropa'))} &nbsp; 3_o_4_por_modelo &nbsp; cuando_se_van_se_van</p>
    </div>`;
  $('ficha').hidden = false; $('ficha').scrollTop = 0; document.body.style.overflow = 'hidden';
}
function closeProduct() { $('ficha').hidden = true; document.body.style.overflow = ''; }
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeProduct();
  if (e.key === 'Enter' && e.target.dataset?.open) openProduct(e.target.dataset.open);
});

function elegirCategoria(c, scroll) {
  categoria = c in CATEGORIAS || products.some((p) => p.category === c) ? c : '';
  renderGrid();
  if (scroll) document.querySelector('#piezas .section-head').scrollIntoView({ behavior: 'smooth' });
}
function desdeHash() {
  const h = location.hash.slice(1);
  if (h === 'piezas') elegirCategoria('', false);
  else if (h in CATEGORIAS) elegirCategoria(h, true);
}
addEventListener('hashchange', desdeHash);

document.addEventListener('click', (e) => {
  const f = e.target.closest('#filtros [data-cat]');
  if (f) { history.replaceState(null, '', f.dataset.cat ? '#' + f.dataset.cat : '#piezas'); elegirCategoria(f.dataset.cat, false); return; }
  const ph = e.target.closest('[data-open]'); if (ph) { openProduct(ph.dataset.open); return; }
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.close !== undefined) { closeProduct(); return; }
  if (t.dataset.add && !$('ficha').hidden) closeProduct();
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
    cart = {}; localStorage.removeItem('oren-cart');
    if (data.redirectUrl) { location.href = data.redirectUrl; return; }
    sessionStorage.setItem('oren-order-' + data.orderId, JSON.stringify(data));
    location.href = '/pedido.html?id=' + data.orderId;
  } finally {
    $('pay').disabled = false; $('pay').textContent = 'Comprar';
  }
});

load();
setInterval(load, 60000);
