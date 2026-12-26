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
    </div>`;
  $('ficha').hidden = false; $('ficha').scrollTop = 0; document.body.style.overflow = 'hidden';
}
function closeProduct() { cerrarZoom(true); $('ficha').hidden = true; document.body.style.overflow = ''; }

// Zoom de fotos: la foto crece desde donde está hasta llenar la pantalla
let zoom = null;
function abrirZoom(img) {
  if (zoom) return;
  const fotos = [...$('ficha').querySelectorAll('.cuadro img')];
  zoom = { fotos, i: fotos.indexOf(img) };
  const capa = document.createElement('div'); capa.className = 'zoom'; capa.setAttribute('role', 'dialog'); capa.setAttribute('aria-label', 'Foto ampliada');
  capa.innerHTML = '<button class="link zoom-cerrar" aria-label="Cerrar foto">Cerrar</button><button class="zoom-flecha ant" aria-label="Foto anterior">‹</button><button class="zoom-flecha sig" aria-label="Foto siguiente">›</button>';
  const grande = document.createElement('img'); grande.className = 'zoom-img'; capa.appendChild(grande);
  document.body.appendChild(capa); zoom.capa = capa; zoom.img = grande;
  capa.querySelectorAll('.zoom-flecha').forEach((b) => { b.hidden = fotos.length < 2; });
  mostrarZoom(img, true);
  capa.addEventListener('click', (e) => {
    if (e.target.closest('.ant')) return pasarZoom(-1);
    if (e.target.closest('.sig')) return pasarZoom(1);
    if (e.target === grande) { if (zoom.movido) return; return lupa(!zoom.lupa, e); }
    cerrarZoom();
  });
  // Lupa: con la foto abierta, un toque la acerca y la foto sigue al puntero o al dedo
  grande.addEventListener('pointermove', (e) => { if (zoom?.lupa) moverLupa(e); });
  // Arrastre: deslizar a los lados cambia de foto, hacia abajo cierra; la foto sigue al dedo
  let ini = null;
  grande.addEventListener('pointerdown', (e) => { if (!zoom || zoom.lupa) return; ini = { x: e.clientX, y: e.clientY }; zoom.movido = false; grande.setPointerCapture(e.pointerId); grande.style.transition = 'none'; });
  grande.addEventListener('pointermove', (e) => {
    if (!ini || !zoom || zoom.lupa) return;
    const dx = e.clientX - ini.x, dy = Math.max(0, e.clientY - ini.y);
    if (Math.abs(dx) + dy > 6) zoom.movido = true;
    grande.style.translate = `${dx}px ${dy}px`; grande.style.rotate = `${dx / 40}deg`;
    capa.style.setProperty('--velo', String(Math.max(.35, 1 - dy / 500)));
  });
  const soltar = (e) => {
    if (!ini || !zoom) { ini = null; return; }
    const dx = e.clientX - ini.x, dy = e.clientY - ini.y; ini = null;
    grande.style.transition = ''; grande.style.translate = ''; grande.style.rotate = ''; capa.style.removeProperty('--velo');
    if (dy > 120 && Math.abs(dy) > Math.abs(dx)) return cerrarZoom();
    if (Math.abs(dx) > 70) pasarZoom(dx < 0 ? 1 : -1);
    setTimeout(() => { if (zoom) zoom.movido = false; }, 0);
  };
  grande.addEventListener('pointerup', soltar); grande.addEventListener('pointercancel', soltar);
}
function lupa(on, e) {
  if (!zoom) return; zoom.lupa = on; const g = zoom.img;
  zoom.capa.classList.toggle('lupa', on);
  if (on) { g.style.scale = '2.4'; moverLupa(e); } else { g.style.scale = ''; g.style.translate = ''; }
}
function moverLupa(e) {
  const g = zoom.img, w = g.offsetWidth, h = g.offsetHeight;
  const r = g.getBoundingClientRect(); const s = 2.4;
  const px = Math.min(1, Math.max(0, (e.clientX - parseFloat(g.style.left)) / w)), py = Math.min(1, Math.max(0, (e.clientY - parseFloat(g.style.top)) / h));
  g.style.translate = `${-px * w * (s - 1)}px ${-py * h * (s - 1)}px`;
}
function rectDestino(img) {
  const vw = innerWidth, vh = innerHeight, m = vw < 760 ? 12 : 48;
  const r = (img.naturalWidth || 4) / (img.naturalHeight || 5);
  let w = vw - m * 2, h = w / r; if (h > vh - m * 2) { h = vh - m * 2; w = h * r; }
  return { left: (vw - w) / 2, top: (vh - h) / 2, width: w, height: h };
}
function mostrarZoom(origen, animar) {
  const g = zoom.img; g.src = origen.currentSrc || origen.src; g.alt = origen.alt;
  const fin = rectDestino(origen); Object.assign(g.style, { left: fin.left + 'px', top: fin.top + 'px', width: fin.width + 'px', height: fin.height + 'px' });
  if (!animar || matchMedia('(prefers-reduced-motion: reduce)').matches) { zoom.capa.classList.add('on'); return; }
  const ini = origen.getBoundingClientRect();
  g.style.transition = 'none';
  g.style.transform = `translate(${ini.left - fin.left}px, ${ini.top - fin.top}px) scale(${ini.width / fin.width}, ${ini.height / fin.height})`;
  g.getBoundingClientRect();
  requestAnimationFrame(() => { g.style.transition = ''; g.style.transform = 'none'; zoom.capa.classList.add('on'); });
}
function pasarZoom(d) {
  if (!zoom || zoom.fotos.length < 2) return;
  if (zoom.lupa) lupa(false);
  zoom.i = (zoom.i + d + zoom.fotos.length) % zoom.fotos.length;
  const g = zoom.img; g.classList.add('cambia');
  setTimeout(() => { mostrarZoom(zoom.fotos[zoom.i], false); g.classList.remove('cambia'); }, 180);
}
function cerrarZoom(ya) {
  if (!zoom) return;
  if (zoom.lupa) lupa(false);
  const { capa, img: g, fotos, i } = zoom; zoom = null;
  if (ya || matchMedia('(prefers-reduced-motion: reduce)').matches) { capa.remove(); return; }
  const ini = fotos[i].getBoundingClientRect(), fin = g.getBoundingClientRect();
  g.style.transform = `translate(${ini.left - fin.left}px, ${ini.top - fin.top}px) scale(${ini.width / fin.width}, ${ini.height / fin.height})`;
  capa.classList.remove('on');
  setTimeout(() => capa.remove(), 420);
}
$('ficha').addEventListener('click', (e) => { const im = e.target.closest('.cuadro img'); if (im) abrirZoom(im); });
// Las fotos de la ficha se inclinan siguiendo al puntero, como una lámina que se levanta
$('ficha').addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  const f = e.target.closest('.cuadro'); $('ficha').querySelectorAll('.cuadro.inclina').forEach((c) => { if (c !== f) { c.classList.remove('inclina'); c.style.transform = ''; } });
  if (!f) return; const r = f.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
  f.classList.add('inclina'); f.style.transform = `perspective(900px) rotateY(${x * 8}deg) rotateX(${-y * 8}deg) translateY(-4px)`;
});
$('ficha').addEventListener('pointerleave', () => $('ficha').querySelectorAll('.cuadro.inclina').forEach((c) => { c.classList.remove('inclina'); c.style.transform = ''; }));

document.addEventListener('keydown', (e) => {
  if (zoom) { if (e.key === 'Escape') cerrarZoom(); if (e.key === 'ArrowRight') pasarZoom(1); if (e.key === 'ArrowLeft') pasarZoom(-1); return; }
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
