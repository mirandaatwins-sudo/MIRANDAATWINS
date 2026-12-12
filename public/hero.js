// Portada: figuras de personas hechas con puntos (estilo pixel/halftone) sobre fondo rojo.
(function () {
  // Cada figura es una grilla. Letras = colores, punto = vacío.
  const C = { k: '#1d1a17', d: '#3b3530', g: '#6f6a5f', s: '#c9b49a', c: '#eadfc8', b: '#2f4a5c', n: '#5a3b2a', w: '#f4eee2', o: '#8a1410' };
  const figures = [
    [
      '...kkk...', '..kkkk...', '..kssk...', '...ss....', '..dddd...', '.ddbbdd..', '.dbbbbd..', '.dbbbbd..',
      '..bbbb...', '..bbbb...', '..bb.bb..', '..bb.bb..', '..bb.bb..', '..dd.dd..', '.kkd.kkd.',
    ],
    [
      '...nn......', '..nsss.....', '..csss.....', '...ss......', '..cccc.....', '.cccccc....', '.cccccc.ggg', '.cc.ccc.ggg',
      '..cccc..ggg', '..bbbbbbggg', '..bbbbbbggg', '..bb.bbbggg', '..bb.bb....', '..bb.bb....', '.kkk.kkk...',
    ],
    [
      '...nnn..', '..nsssn.', '..nsssn.', '...ss...', '..wwww..', '.wwwwww.', '.wwssww.', '.ww..ww.',
      '..cccc..', '..cccc..', '..cc.cc.', '..cc.cc.', '..ss.ss.', '..ss.ss.', '..kk.kk.',
    ],
    [
      '...kkk...', '..kssk...', '..ksss...', '...ss....', '..oooo...', '.ooooodd.', '.ooookdd.', '.ookkkdd.',
      '..kkkk...', '..kkkk...', '..kk.kk..', '..kk.kk..', '..kk.kk..', '..kk.kk..', '.ddd.ddd.',
    ],
    [
      '..ggg...', '.gsssg..', '.gsssg..', '..ss....', '.cccc...', 'cccccc..', 'cc.ccc..', 'cc.ccc..',
      '.gggg...', '.gggg...', '.gg.gg..', '.gg.gg..', '.gg.gg..', '.gg.gg..', '.dd.dd..',
    ],
  ];

  const canvas = document.getElementById('heroDots');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  function draw() {
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);
    const rows = 15;
    const step = Math.min(rect.height / (rows + 9), rect.width / 95);
    const r = step * 0.42;
    const gaps = [2.2, 3.4, 1.4, 3.0];
    const totalCols = figures.reduce((s, f) => s + f[0].length, 0) + gaps.reduce((a, b) => a + b, 0);
    let x0 = (rect.width - totalCols * step) / 2;
    const y0 = (rect.height - rows * step) / 2;
    figures.forEach((fig, i) => {
      const offsetY = [1, 0, 0, 0, 2][i] * step; // alturas distintas, como gente real
      fig.forEach((row, y) => {
        [...row].forEach((ch, x) => {
          if (ch === '.') return;
          ctx.fillStyle = C[ch];
          ctx.globalAlpha = 0.82 + ((x * 7 + y * 13 + i) % 5) * 0.045;
          ctx.beginPath();
          ctx.arc(x0 + x * step + step / 2, y0 + offsetY + y * step + step / 2, r, 0, Math.PI * 2);
          ctx.fill();
        });
      });
      x0 += (fig[0].length + (gaps[i] || 0)) * step;
    });
    ctx.globalAlpha = 1;
  }
  draw();
  let t;
  window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(draw, 100); });
})();

// Foto real opcional detrás de las siluetas: basta con subir public/img/calle.jpg
(function () {
  const box = document.getElementById('heroPhoto');
  if (!box) return;
  const img = new Image();
  img.onload = () => box.classList.add('has-photo');
  img.src = '/img/calle.jpg';
})();
