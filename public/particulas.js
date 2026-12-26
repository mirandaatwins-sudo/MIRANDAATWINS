// Portada: el logo hattori se arma con partículas al cargar.
// En reposo se ve la imagen real del logo; al pasar el mouse (o el dedo) se deshace en partículas que vuelven a su lugar.
(() => {
  const hero = document.querySelector('.hero-panel');
  const img = document.querySelector('.hero-dog');
  if (!hero || !img) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const canvas = document.createElement('canvas');
  canvas.className = 'hero-particulas';
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  let parts = [], W = 0, H = 0, dpr = 1, running = false;
  const mouse = { x: -9999, y: -9999 };
  let k = 0.006; // fuerza que lleva cada punto a su lugar: empieza suave para que se vea armarse

  const src = new Image();
  src.src = img.currentSrc || img.src;

  function build() {
    const r = hero.getBoundingClientRect();
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = r.width; H = r.height;
    canvas.width = W * dpr; canvas.height = H * dpr;
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Tamaño del logo igual que la imagen original
    const w = Math.min(W * (W < 600 ? 0.82 : 0.56), 820, H * 0.62 * src.width / src.height);
    const h = w * src.height / src.width;
    const ox = (W - w) / 2, oy = (H - h) / 2;
    const step = 2;
    const cols = Math.ceil(w / step), rows = Math.ceil(h / step);
    const off = document.createElement('canvas');
    off.width = cols; off.height = rows;
    const o = off.getContext('2d');
    o.drawImage(src, 0, 0, cols, rows);
    const data = o.getImageData(0, 0, cols, rows).data;

    const old = parts;
    parts = [];
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const i4 = (y * cols + x) * 4;
        const lum = (data[i4] + data[i4 + 1] + data[i4 + 2]) / 765;
        const a = data[i4 + 3] / 255 * (1 - lum * .85);
        if (a < 0.18) continue;
        const hx = ox + x * step + step / 2, hy = oy + y * step + step / 2;
        const prev = old[parts.length];
        parts.push({
          hx, hy,
          x: prev ? prev.x : Math.random() * W,
          y: prev ? prev.y : Math.random() * H,
          vx: 0, vy: 0,
          g: Math.min(3, Math.floor(a * 4)),
        });
      }
    }
    if (reduce) for (const p of parts) { p.x = p.hx; p.y = p.hy; }
  }

  function frame() {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#0d0d0d';
    const grupos = [[], [], [], []];
    const R = W < 600 ? 70 : 110;
    let moving = false;
    for (const p of parts) {
      const dx = p.x - mouse.x, dy = p.y - mouse.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < R * R) {
        const d = Math.sqrt(d2) || 1, f = (1 - d / R) * 6;
        p.vx += (dx / d) * f; p.vy += (dy / d) * f;
      }
      p.vx += (p.hx - p.x) * k; p.vy += (p.hy - p.y) * k;
      p.vx *= 0.82; p.vy *= 0.82;
      p.x += p.vx; p.y += p.vy;
      if (Math.abs(p.vx) + Math.abs(p.vy) > 0.05) moving = true;
      grupos[p.g].push(p);
    }
    for (let g = 0; g < 4; g++) {
      ctx.globalAlpha = (g + 1) / 4;
      for (const p of grupos[g]) ctx.fillRect(p.x - 1.1, p.y - 1.1, 2.2, 2.2);
    }
    ctx.globalAlpha = 1;
    k = Math.min(0.045, k * 1.025);
    if (moving || mouse.x > -9999) requestAnimationFrame(frame);
    else { running = false; reposo(true); }
  }
  // En reposo se muestra el logo real; en movimiento, las partículas
  function reposo(on) { img.style.visibility = on ? 'visible' : 'hidden'; canvas.style.opacity = on ? '0' : '1'; }
  function wake() { if (reduce) return; reposo(false); if (!running) { running = true; requestAnimationFrame(frame); } }

  src.onload = () => {
    build();
    hero.appendChild(canvas);
    if (reduce) return;
    wake();
  };
  hero.addEventListener('pointermove', (e) => {
    const r = hero.getBoundingClientRect();
    mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; wake();
  });
  hero.addEventListener('pointerleave', () => { mouse.x = mouse.y = -9999; });
  let t;
  addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { build(); wake(); }, 150); });
})();
