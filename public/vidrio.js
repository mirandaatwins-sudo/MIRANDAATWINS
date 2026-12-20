// Fondo de toda la página: vidrio acanalado (fluted glass), fijo detrás de todo.
// Manchas de color desenfocadas se mueven lento detrás de un vidrio de estrías verticales;
// cada estría muestra una franja comprimida del fondo, como una lente, con su brillo y su sombra.
(() => {
  const hero = document.body;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const canvas = document.createElement('canvas');
  canvas.className = 'hero-vidrio';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);
  const ctx = canvas.getContext('2d');
  const src = document.createElement('canvas');
  const s = src.getContext('2d');
  let W = 0, H = 0, dpr = 1, visible = true;
  const mouse = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };

  // Manchas: rojo lacre, negro tinta y un gris cálido. Posiciones relativas (0..1).
  const blobs = [
    { c: '#9e1419', r: 0.34, x: 0.30, y: 0.55, sx: 0.11, sy: 0.07, v: 0.00021, p: 0 },
    { c: '#6f6a62', r: 0.22, x: 0.68, y: 0.42, sx: 0.09, sy: 0.10, v: 0.00017, p: 2 },
    { c: '#c9c3b8', r: 0.30, x: 0.55, y: 0.75, sx: 0.14, sy: 0.05, v: 0.00013, p: 4 },
    { c: '#d4262c', r: 0.18, x: 0.80, y: 0.70, sx: 0.06, sy: 0.08, v: 0.00025, p: 1 },
  ];

  function size() {
    dpr = Math.min(devicePixelRatio || 1, 1.5);
    W = innerWidth; H = innerHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    // El fondo se pinta a un cuarto de tamaño: va desenfocado igual.
    src.width = Math.max(1, Math.round(W / 4)); src.height = Math.max(1, Math.round(H / 4));
  }

  function paintSource(t) {
    const w = src.width, h = src.height, m = Math.min(w, h);
    s.globalCompositeOperation = 'source-over';
    s.fillStyle = '#ffffff'; s.fillRect(0, 0, w, h);
    for (const b of blobs) {
      const x = (b.x + Math.sin(t * b.v + b.p) * b.sx + (mouse.x - 0.5) * 0.08) * w;
      const y = (b.y + Math.cos(t * b.v * 1.3 + b.p) * b.sy + (mouse.y - 0.5) * 0.06) * h;
      const r = b.r * m * 1.6;
      // Degradado radial en vez de desenfoque: se ve igual y cuesta mucho menos.
      const g = s.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, b.c); g.addColorStop(0.45, b.c + 'b0'); g.addColorStop(1, b.c + '00');
      s.fillStyle = g; s.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }

  function draw(t) {
    mouse.x += (mouse.tx - mouse.x) * 0.05; mouse.y += (mouse.ty - mouse.y) * 0.05;
    paintSource(t);
    const cw = canvas.width, ch = canvas.height;
    const fw = Math.max(18, Math.round((W < 600 ? 22 : 34) * dpr)); // ancho de cada estría
    const k = src.width / cw;
    ctx.imageSmoothingEnabled = true;
    for (let x = 0; x < cw; x += fw) {
      // Cada estría muestra una franja 2,2 veces más ancha, comprimida: efecto lente.
      const center = (x + fw / 2) * k, span = fw * 2.2 * k;
      ctx.drawImage(src, center - span / 2, 0, span, src.height, x, 0, fw, ch);
    }
    // Brillo a la izquierda y sombra a la derecha de cada estría.
    if (!draw.ribs || draw.ribs.width !== fw) {
      const g = ctx.createLinearGradient(0, 0, fw, 0);
      g.addColorStop(0, 'rgba(255,255,255,.55)');
      g.addColorStop(0.18, 'rgba(255,255,255,.08)');
      g.addColorStop(0.7, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(0,0,0,.16)');
      draw.ribs = { width: fw, g };
    }
    ctx.save();
    for (let x = 0; x < cw; x += fw) {
      ctx.setTransform(1, 0, 0, 1, x, 0);
      ctx.fillStyle = draw.ribs.g; ctx.fillRect(0, 0, fw, ch);
    }
    ctx.restore();
    // Velo blanco para que el galgo y los textos se lean bien.
    ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(0, 0, cw, ch);
  }

  let last = 0;
  function loop(t) {
    if (visible && t - last > 33) { draw(t); last = t; }
    if (!reduce) requestAnimationFrame(loop);
  }

  size(); draw(0);
  if (!reduce) requestAnimationFrame(loop);
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; });
  addEventListener('pointermove', (e) => { mouse.tx = e.clientX / innerWidth; mouse.ty = e.clientY / innerHeight; });
  let rt;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { size(); draw(performance.now()); }, 150); });
})();
