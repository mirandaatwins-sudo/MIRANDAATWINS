// Portada: el logo hattori se escribe a mano con tinta, de izquierda a derecha.
// Primero caen unas gotas de tinta; luego la pluma avanza al ritmo de la escritura,
// más lenta donde hay más trazo y rápida en los espacios entre letras.
// Tocar el logo lo vuelve a escribir.
(() => {
  const hero = document.querySelector('.hero-panel');
  const img = document.querySelector('.hero-dog');
  if (!hero || !img) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const canvas = document.createElement('canvas');
  canvas.className = 'hero-particulas';
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  const src = new Image();
  src.src = img.currentSrc || img.src;

  let anim = 0, caja, tiempos, gotas, dpr = 1;
  let semilla = 11;
  const azar = () => ((semilla = (semilla * 16807) % 2147483647) / 2147483647);
  const suave = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);

  function preparar() {
    const r = hero.getBoundingClientRect(), im = img.getBoundingClientRect();
    dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = r.width * dpr; canvas.height = r.height * dpr;
    canvas.style.width = r.width + 'px'; canvas.style.height = r.height + 'px';
    caja = { x: im.left - r.left, y: im.top - r.top, w: im.width, h: im.height };

    // Cuánta tinta hay en cada columna del logo: define el ritmo de la pluma
    const cols = 240, rows = Math.round(cols * caja.h / caja.w);
    const o = document.createElement('canvas'); o.width = cols; o.height = rows;
    const oc = o.getContext('2d'); oc.drawImage(src, 0, 0, cols, rows);
    const d = oc.getImageData(0, 0, cols, rows).data;
    const tinta = [], centro = [];
    for (let x = 0; x < cols; x++) {
      let s = 0, sy = 0;
      for (let y = 0; y < rows; y++) {
        const i = (y * cols + x) * 4, v = d[i + 3] / 255 * (1 - (d[i] + d[i + 1] + d[i + 2]) / 765);
        s += v; sy += v * y;
      }
      tinta.push(s); centro.push(s > .5 ? sy / s / rows : null);
    }
    // tiempo acumulado: cada columna cuesta su tinta más una base pequeña
    let acc = 0; tiempos = [0];
    for (let x = 0; x < cols; x++) { acc += .6 + tinta[x]; tiempos.push(acc); }
    tiempos = tiempos.map(t => t / acc);
    caja.centro = centro;

    semilla = 11; gotas = [];
    for (let k = 0; k < 9; k++) {
      const gx = caja.x + caja.w * (.08 + azar() * .9), gy = caja.y + caja.h * (.1 + azar() * .85);
      const partes = [];
      const n = 1 + Math.floor(azar() * 3);
      for (let j = 0; j < n; j++) partes.push({ dx: (azar() - .5) * 6, dy: (azar() - .5) * 6, r: 1.2 + azar() * (k < 3 ? 3.5 : 2) });
      gotas.push({ x: gx, y: gy, t: azar() * .7, partes });
    }
  }

  // Posición de la pluma (0..1 en x) para un instante de escritura 0..1
  function frente(t) {
    let a = 0, b = tiempos.length - 1;
    while (b - a > 1) { const m = (a + b) >> 1; if (tiempos[m] < t) a = m; else b = m; }
    const f = (t - tiempos[a]) / ((tiempos[b] - tiempos[a]) || 1);
    return (a + f) / (tiempos.length - 1);
  }

  function dibujar(ms) {
    const T_GOTAS = 900, T_ESCRIBIR = 3200, T_FUNDIR = 900;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // gotas de tinta que caen y se expanden
    const finGotas = 1 - suave((ms - T_GOTAS - T_ESCRIBIR) / T_FUNDIR);
    for (const g of gotas) {
      const p = suave((ms - g.t * T_GOTAS) / 260);
      if (p <= 0) continue;
      ctx.fillStyle = `rgba(22,18,15,${.85 * finGotas})`;
      for (const q of g.partes) {
        ctx.beginPath(); ctx.ellipse(g.x + q.dx, g.y + q.dy, q.r * p * 1.1, q.r * p * .9, q.dx, 0, 7); ctx.fill();
      }
    }

    // el logo aparece detrás de un frente ondulado, como tinta que avanza
    const t = suave((ms - T_GOTAS * .55) / T_ESCRIBIR * 1) ** .9;
    const fx = frente(Math.min(1, (ms - T_GOTAS * .55) / T_ESCRIBIR));
    if (ms > T_GOTAS * .55) {
      const X = caja.x + caja.w * fx;
      ctx.save();
      ctx.beginPath(); ctx.moveTo(caja.x - 2, caja.y - 4);
      for (let y = 0; y <= caja.h + 8; y += 6) ctx.lineTo(X + Math.sin(y * .09 + ms * .004) * 5 + Math.sin(y * .031) * 7, caja.y - 4 + y);
      ctx.lineTo(caja.x - 2, caja.y + caja.h + 4); ctx.closePath(); ctx.clip();
      ctx.drawImage(src, caja.x, caja.y, caja.w, caja.h);
      ctx.restore();

      // la punta de la pluma: un punto de tinta fresca donde está escribiendo
      const ci = Math.min(caja.centro.length - 1, Math.round(fx * (caja.centro.length - 1)));
      const cy = caja.centro[ci];
      if (fx < .995 && cy != null) {
        const py = caja.y + caja.h * cy + Math.sin(ms * .02) * caja.h * .12;
        ctx.fillStyle = 'rgba(18,15,13,.9)';
        ctx.beginPath(); ctx.ellipse(X, py, 2.4, 2, .6, 0, 7); ctx.fill();
      }
    }
    void t;
    return ms < T_GOTAS * .55 + T_ESCRIBIR;
  }

  function escribir() {
    cancelAnimationFrame(anim);
    preparar();
    img.style.transition = 'none'; img.style.opacity = '0';
    canvas.style.transition = 'none'; canvas.style.opacity = '1';
    const t0 = performance.now();
    const cuadro = now => {
      const sigue = dibujar(now - t0);
      if (sigue) anim = requestAnimationFrame(cuadro);
      else {
        // la tinta se asienta: el logo real aparece y las gotas se van
        const t1 = now;
        const fin = n => { const ms = n - t0; dibujar(ms); if (n - t1 < 900) anim = requestAnimationFrame(fin); else terminar(); };
        img.style.transition = 'opacity .9s ease'; img.style.opacity = '1';
        anim = requestAnimationFrame(fin);
      }
    };
    anim = requestAnimationFrame(cuadro);
  }

  function terminar() {
    img.style.transition = 'opacity .6s ease'; img.style.opacity = '1';
    canvas.style.transition = 'opacity .6s ease'; canvas.style.opacity = '0';
  }

  src.onload = () => { hero.appendChild(canvas); escribir(); };
  hero.addEventListener('click', escribir);
  hero.style.cursor = 'pointer';
  let rt;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { cancelAnimationFrame(anim); terminar(); }, 150); });
})();
