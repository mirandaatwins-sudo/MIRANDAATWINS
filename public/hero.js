// Portada estilo tablero de letras: grilla, cuadros de color, fotos de los productos y palabras cruzadas.
(function () {
  const box = document.getElementById('xw');
  if (!box) return;
  const COLORS = ['#d71f1a', '#1f8fe0', '#18c24a', '#ffe23a', '#111111', '#d71f1a'];
  const TILES = ['#f6b9c6', '#f6c08f'];

  // Diseño para pantalla ancha (30 x 14) y para celular (14 x 20).
  // pics: dónde van las fotos de producto. words: [palabra, x, y, 'h'|'v'].
  const LAYOUTS = {
    wide: {
      cols: 30, rows: 14,
      pics: [[0, 1, 7, 5], [10, 0, 9, 13], [23, 0, 7, 6], [23, 7, 7, 6]],
      words: [['PIEZA', 3, 1, 'v'], ['ÚNICA', 1, 2, 'h'], ['O-REN', 13, 1, 'v'], ['ESTILO', 13, 4, 'h'], ['REVENTA', 20, 2, 'v'],
        ['STOCK', 19, 7, 'h'], ['LOOK', 27, 0, 'v'], ['RARO', 24, 2, 'h'], ['ÚLTIMA', 4, 10, 'h'], ['CUATRO', 6, 7, 'v'],
        ['AGOTADO', 22, 10, 'h'], ['VINTAGE', 12, 6, 'v']],
      squares: [[2, 0], [9, 1], [20, 0], [1, 6], [19, 5], [8, 12], [16, 12], [28, 6], [21, 3], [0, 12], [26, 13], [5, 0], [20, 9], [9, 8]],
    },
    narrow: {
      cols: 14, rows: 20,
      pics: [[0, 0, 7, 6], [7, 0, 7, 9], [0, 7, 7, 7], [7, 11, 7, 7]],
      words: [['PIEZA', 1, 2, 'h'], ['ÚNICA', 2, 0, 'v'], ['O-REN', 10, 2, 'v'], ['STOCK', 8, 8, 'h'], ['LOOK', 2, 10, 'h'],
        ['RARO', 4, 7, 'v'], ['AGOTADO', 1, 15, 'h'], ['ÚLTIMA', 9, 12, 'v'], ['VINTAGE', 13, 9, 'v']],
      squares: [[6, 0], [13, 1], [0, 5], [13, 8], [3, 13], [0, 18], [8, 19], [6, 11], [11, 18]],
    },
  };

  const el = (cls, x, y, w, h, extra = {}) => {
    const d = document.createElement(extra.tag || 'div');
    d.className = cls;
    d.style.setProperty('--x', x); d.style.setProperty('--y', y);
    if (w) d.style.setProperty('--w', w);
    if (h) d.style.setProperty('--h', h);
    return d;
  };

  function render(products) {
    const L = window.innerWidth < 700 ? LAYOUTS.narrow : LAYOUTS.wide;
    box.innerHTML = '';
    box.style.setProperty('--cols', L.cols);
    box.style.setProperty('--rows', L.rows);
    L.squares.forEach(([x, y], i) => {
      const s = el('sq', x, y);
      s.style.background = COLORS[i % COLORS.length];
      box.appendChild(s);
    });
    const imgs = products.filter((p) => p.image).map((p) => p.image);
    L.pics.forEach(([x, y, w, h], i) => {
      if (!imgs.length) return;
      const img = el('pic', x, y, w, h, { tag: 'img' });
      img.src = imgs[i % imgs.length];
      img.alt = '';
      box.appendChild(img);
    });
    L.words.forEach(([word, x, y, dir], wi) => {
      [...word].forEach((ch, i) => {
        const t = el('t', dir === 'h' ? x + i : x, dir === 'v' ? y + i : y);
        t.style.setProperty('--c', TILES[wi % TILES.length]);
        t.textContent = ch;
        box.appendChild(t);
      });
    });
  }

  let products = [];
  fetch('/api/products').then((r) => r.json()).then((p) => { products = p; render(products); }).catch(() => render([]));
  render([]);
  let t;
  window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => render(products), 120); });
})();
