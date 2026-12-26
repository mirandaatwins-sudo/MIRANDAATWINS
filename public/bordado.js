// Portada: el logo hattori se borda puntada por puntada al cargar.
// Una aguja recorre el logo dejando hilo; al terminar, el bordado se funde con el logo real.
// Tocar el logo lo vuelve a bordar.
(() => {
  const hero = document.querySelector('.hero-panel');
  const img = document.querySelector('.hero-dog');
  if (!hero || !img) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const canvas = document.createElement('canvas');
  canvas.className = 'hero-particulas';
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0, puntadas = [], hechas = 0, anim = 0, aguja = null;

  const src = new Image();
  src.src = img.currentSrc || img.src;

  // Ruido determinista para que cada puntada tenga su pequeña irregularidad
  let semilla = 7;
  const azar = () => ((semilla = (semilla * 16807) % 2147483647) / 2147483647);

  function preparar() {
    const r = hero.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = r.width; H = r.height;
    canvas.width = W * dpr; canvas.height = H * dpr;
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const im = img.getBoundingClientRect();
    const ox = im.left - r.left, oy = im.top - r.top, w = im.width, h = im.height;
    const paso = W < 600 ? 2.4 : 3.2;
    const cols = Math.ceil(w / paso), rows = Math.ceil(h / paso);
    const off = document.createElement('canvas'); off.width = cols; off.height = rows;
    const o = off.getContext('2d'); o.drawImage(src, 0, 0, cols, rows);
    const d = o.getImageData(0, 0, cols, rows).data;

    // Puntadas satinadas: trazos diagonales cortos sobre la tinta del logo.
    // Se bordan por columnas de izquierda a derecha, subiendo y bajando como lo haría la máquina.
    semilla = 7; puntadas = [];
    const largo = paso * 2.6;
    for (let x = 0; x < cols; x++) {
      const col = [];
      for (let y = 0; y < rows; y++) {
        const i = (y * cols + x) * 4;
        const lum = (d[i] + d[i + 1] + d[i + 2]) / 765;
        const a = d[i + 3] / 255 * (1 - lum * .85);
        if (a < .22) continue;
        const cx = ox + x * paso + paso / 2, cy = oy + y * paso + paso / 2;
        const ang = -1.05 + (azar() - .5) * .18;
        const l = largo * (.75 + azar() * .4);
        const jx = (azar() - .5) * paso * .6, jy = (azar() - .5) * paso * .6;
        const x1 = cx + jx - Math.cos(ang) * l / 2, y1 = cy + jy - Math.sin(ang) * l / 2, x2 = cx + jx + Math.cos(ang) * l / 2, y2 = cy + jy + Math.sin(ang) * l / 2;
        col.push({ x1, y1, x2, y2, mx: (x1 + x2) / 2 + (azar() - .5) * 1.6, my: (y1 + y2) / 2 + (azar() - .5) * 1.6, g: (W < 600 ? .8 : 1.05) + azar() * .45, tono: Math.floor(azar() * 3), a });
      }
      if (x % 2) col.reverse();
      puntadas.push(...col);
    }
  }

  // Hilo de algodón: sombra, cuerpo y una torsión clara encima, con grosor irregular
  function puntada(c, p) {
    c.lineCap = 'round';
    c.strokeStyle = 'rgba(70,52,40,.16)'; c.lineWidth = p.g + 1;
    c.beginPath(); c.moveTo(p.x1 + .9, p.y1 + 1.1); c.lineTo(p.x2 + .9, p.y2 + 1.1); c.stroke();
    c.strokeStyle = ['#1d1916', '#2a221d', '#15120f'][p.tono]; c.lineWidth = p.g;
    c.beginPath(); c.moveTo(p.x1, p.y1); c.quadraticCurveTo(p.mx, p.my, p.x2, p.y2); c.stroke();
    c.strokeStyle = 'rgba(150,135,122,.35)'; c.lineWidth = p.g * .35;
    c.setLineDash([1.4, 1.6]); c.beginPath(); c.moveTo(p.x1 - .3, p.y1 - .4); c.quadraticCurveTo(p.mx - .3, p.my - .4, p.x2 - .3, p.y2 - .4); c.stroke(); c.setLineDash([]);
  }

  function dibujarAguja(p) {
    // hilo suelto que sale de la última puntada y la aguja encima
    const t = performance.now() / 90, tx = Math.sin(t) * 1.2, ty = Math.cos(t * 1.3) * 1.5;
    p = { x2: p.x2 + tx, y2: p.y2 + ty };
    const nx = p.x2 + 26, ny = p.y2 - 60;
    ctx.strokeStyle = 'rgba(20,17,15,.55)'; ctx.lineWidth = .8;
    ctx.beginPath(); ctx.moveTo(p.x2, p.y2); ctx.quadraticCurveTo(p.x2 + 18, p.y2 - 10, nx, ny); ctx.stroke();
    ctx.strokeStyle = '#8d8a84'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(p.x2 + 2, p.y2 - 4); ctx.lineTo(p.x2 + 16, p.y2 - 46); ctx.stroke();
    ctx.strokeStyle = '#d9d6cf'; ctx.lineWidth = .7;
    ctx.beginPath(); ctx.moveTo(p.x2 + 2.6, p.y2 - 5); ctx.lineTo(p.x2 + 16.4, p.y2 - 45); ctx.stroke();
  }

  // El bordado se guarda en una capa aparte y la aguja se dibuja encima en cada cuadro
  let capa, cctx;
  function bordar() {
    cancelAnimationFrame(anim);
    preparar();
    capa = document.createElement('canvas'); capa.width = canvas.width; capa.height = canvas.height;
    cctx = capa.getContext('2d'); cctx.setTransform(ctx.getTransform());
    hechas = 0;
    img.style.transition = 'none'; img.style.opacity = '0';
    canvas.style.transition = 'none'; canvas.style.opacity = '1';
    const base = Math.max(4, Math.ceil(puntadas.length / 260)); // unos 4,5 segundos, con pausas de mano
    let pausa = 0;
    const paso = () => {
      if (pausa > 0) { pausa--; }
      else {
        const n = Math.ceil(base * (.4 + azar() * 1.3));
        const fin = Math.min(puntadas.length, hechas + n);
        for (; hechas < fin; hechas++) puntada(cctx, puntadas[hechas]);
        if (azar() < .04) pausa = 2 + Math.floor(azar() * 5); // la mano se detiene un momento
      }
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.drawImage(capa, 0, 0); ctx.restore();
      if (hechas < puntadas.length) { dibujarAguja(puntadas[Math.max(0, hechas - 1)]); anim = requestAnimationFrame(paso); }
      else terminar();
    };
    anim = requestAnimationFrame(paso);
  }

  function terminar() {
    img.style.transition = 'opacity 1.2s ease'; img.style.opacity = '1';
    canvas.style.transition = 'opacity 1.2s ease'; canvas.style.opacity = '0';
  }

  src.onload = () => { hero.appendChild(canvas); bordar(); };
  hero.addEventListener('click', bordar);
  hero.style.cursor = 'pointer';
  let t;
  addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { cancelAnimationFrame(anim); terminar(); }, 150); });
})();
