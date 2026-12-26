// Las seis versiones metálicas de hattori, al final de la página.
// Pasan solas; con el mouse el logo se inclina y un brillo sigue al cursor.
// Se cambian con la lista, con las flechas del teclado o arrastrando (también con el dedo).
(() => {
  const stage = document.getElementById('vStage');
  if (!stage) return;
  const tilt = stage.querySelector('.v-tilt');
  const imgs = stage.querySelectorAll('.v-img');
  const brillo = stage.querySelector('.v-brillo');
  const bar = document.getElementById('vBar');
  const num = document.getElementById('vNum');
  const botones = [...document.querySelectorAll('#vLista button')];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const V = [
    { src: '/versiones/m1-cromo.webp', alt: 'hattori en cromo líquido', bg: '#efeae0', mascara: true },
    { src: '/versiones/m2-cromo-negro.webp', alt: 'hattori en cromo sobre negro', bg: '#0a0a0a' },
    { src: '/versiones/m3-aluminio.webp', alt: 'hattori en aluminio repujado', bg: '#c0c0c0' },
    { src: '/versiones/m4-puntos-aluminio.webp', alt: 'hattori repujado de puntos', bg: '#a3a3a3' },
    { src: '/versiones/m5-fotocopia.webp', alt: 'hattori fotocopia', bg: '#ffffff' },
    { src: '/versiones/m6-cromo-gordo.webp', alt: 'hattori en cromo grueso', bg: '#efeae0', mascara: true },
  ];
  V.forEach((v) => { const i = new Image(); i.src = v.src; }); // precarga

  const DUR = 3800;
  let cur = 0, capa = 0, t0 = performance.now(), auto = !reduce, visible = false;

  function ir(n) {
    n = (n + V.length) % V.length;
    if (n === cur) return;
    cur = n;
    const v = V[n];
    const sig = imgs[capa ^ 1], act = imgs[capa];
    sig.src = v.src; sig.alt = v.alt; sig.removeAttribute('aria-hidden');
    act.alt = ''; act.setAttribute('aria-hidden', 'true');
    sig.classList.add('on'); act.classList.remove('on');
    capa ^= 1;
    stage.style.backgroundColor = v.bg;
    stage.classList.toggle('mascara', !!v.mascara);
    if (v.mascara) brillo.style.setProperty('--m', `url(${v.src})`);
    num.textContent = String(n + 1).padStart(2, '0');
    botones.forEach((b, i) => { b.classList.toggle('on', i === n); b.setAttribute('aria-current', i === n ? 'true' : 'false'); });
    t0 = performance.now();
  }
  stage.classList.add('mascara');
  brillo.style.setProperty('--m', `url(${V[0].src})`);

  function detener() { auto = false; bar.style.width = '0'; }

  // Avance automático con barra de progreso; se detiene fuera de pantalla o al interactuar
  function loop(now) {
    if (auto && visible) {
      const p = (now - t0) / DUR;
      bar.style.width = Math.min(p, 1) * 100 + '%';
      if (p >= 1) ir(cur + 1);
    } else if (!visible) t0 = now - (parseFloat(bar.style.width) || 0) / 100 * DUR;
    requestAnimationFrame(loop);
  }
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0.3 }).observe(stage);
  requestAnimationFrame(loop);

  botones.forEach((b, i) => {
    b.addEventListener('click', () => { detener(); ir(i); });
    b.addEventListener('mouseenter', () => { if (matchMedia('(hover:hover)').matches) { detener(); ir(i); } });
  });
  stage.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { detener(); ir(cur + 1); e.preventDefault(); }
    if (e.key === 'ArrowLeft') { detener(); ir(cur - 1); e.preventDefault(); }
  });

  // Inclinación y brillo
  stage.addEventListener('pointermove', (e) => {
    const r = stage.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    brillo.style.setProperty('--bx', x * 100 + '%');
    brillo.style.setProperty('--by', y * 100 + '%');
    stage.classList.add('mira');
    if (!reduce && !arr) tilt.style.transform = `rotateY(${(x - 0.5) * 14}deg) rotateX(${(0.5 - y) * 10}deg)`;
  });
  stage.addEventListener('pointerleave', () => { stage.classList.remove('mira'); tilt.style.transform = ''; });

  // Arrastre: hacia la izquierda la siguiente, hacia la derecha la anterior
  let arr = null;
  stage.addEventListener('pointerdown', (e) => { arr = { x: e.clientX, id: e.pointerId }; });
  addEventListener('pointerup', (e) => {
    if (!arr || e.pointerId !== arr.id) return;
    const dx = e.clientX - arr.x; arr = null;
    if (Math.abs(dx) > 40) { detener(); ir(cur + (dx < 0 ? 1 : -1)); }
  });
  addEventListener('pointercancel', () => { arr = null; });
})();
