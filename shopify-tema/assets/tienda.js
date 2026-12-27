const $ = (id) => document.getElementById(id);
// Zoom de fotos: la foto crece desde donde está hasta llenar la pantalla
let zoom = null;
function abrirZoom(img) {
  if (zoom) return;
  const fotos = [...$('ficha').querySelectorAll('.cuadro img')];
  zoom = { fotos, i: Math.max(0, fotos.findIndex((f) => f.src === img.src)) };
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

if ($('ficha')) $('ficha').addEventListener('click', (e) => { const im = e.target.closest('.cuadro img'); if (im) abrirZoom(im); });
document.addEventListener('keydown', (e) => {
  if (zoom) { if (e.key === 'Escape') cerrarZoom(); if (e.key === 'ArrowRight') pasarZoom(1); if (e.key === 'ArrowLeft') pasarZoom(-1); }
});

// Cómo comprar: se abre como página aparte cuando la dirección termina en #como-comprar
function desdeHash() {
  const como = document.getElementById('como-comprar'); if (!como) return;
  const abrir = location.hash === '#como-comprar';
  como.classList.toggle('abierta', abrir); como.setAttribute('aria-hidden', String(!abrir));
  document.body.classList.toggle('sin-scroll', abrir);
  if (abrir) como.scrollTop = 0;
}
addEventListener('hashchange', desdeHash); desdeHash();
addEventListener('keydown', (e) => { if (e.key === 'Escape' && location.hash === '#como-comprar') location.hash = 'piezas'; });

// Portada: cambia el fondo cada 2 segundos (quieto si la persona prefiere menos movimiento)
(() => {
  const fondos = document.querySelectorAll('.hero-fondos i');
  if (fondos.length < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let i = 0;
  setInterval(() => {
    if (document.hidden) return;
    fondos[i].classList.remove('on');
    i = (i + 1) % fondos.length;
    fondos[i].classList.add('on');
  }, 2000);
})();
