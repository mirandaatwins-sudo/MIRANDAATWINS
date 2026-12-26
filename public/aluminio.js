// hattori repujado en una lámina de aluminio, dibujado en WebGL.
// - La luz sigue al mouse o al dedo y hace brillar el relieve de las letras.
// - Al mantener apretado, el metal se hunde bajo el dedo; al soltar, sale una onda.
// - Cada toque deja una onda que recorre la lámina y mueve el reflejo de las letras.
// Sin WebGL (o con movimiento reducido) se muestra la imagen fija.
(() => {
  const stage = document.getElementById('alStage');
  const canvas = document.getElementById('alCanvas');
  if (!stage || !canvas) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const gl = !reduce && canvas.getContext('webgl', { antialias: false, premultipliedAlpha: false });
  if (!gl) { stage.classList.add('sin-gl'); canvas.remove(); return; }

  const MAX = 8; // ondas a la vez
  const vs = `attribute vec2 p; varying vec2 uv; void main(){ uv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;
  const fs = `
precision highp float;
varying vec2 uv;
uniform sampler2D logo;
uniform vec2 res;        // tamaño en px
uniform vec4 caja;       // x, y, ancho, alto del logo en px
uniform vec3 luz;        // x, y en px; z = altura
uniform vec3 presion;    // x, y en px; z = cuánto se hunde
uniform vec4 ondas[${MAX}]; // x, y, edad (s), fuerza
uniform float t;

float hash(vec2 q){ return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
float ruido(vec2 q){ vec2 i = floor(q), f = fract(q); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }

float altura(vec2 px){
  vec2 l = (px - caja.xy) / caja.zw;
  float h = 0.;
  if (l.x > 0. && l.x < 1. && l.y > 0. && l.y < 1.) h = texture2D(logo, l).r * 9.;
  // hundimiento bajo el dedo
  vec2 d = px - presion.xy;
  h -= presion.z * 14. * exp(-dot(d, d) / (2. * 55. * 55.));
  // ondas que salen de cada toque
  for (int i = 0; i < ${MAX}; i++) {
    vec4 o = ondas[i];
    if (o.w <= 0.) continue;
    float r = length(px - o.xy), frente = o.z * 520.;
    float env = exp(-pow((r - frente) / 70., 2.)) * exp(-o.z * 1.6) * o.w;
    h += sin((r - frente) * .09) * 7. * env;
  }
  return h;
}

void main(){
  vec2 px = vec2(uv.x, 1. - uv.y) * res;
  float e = 1.5;
  float hx = altura(px + vec2(e, 0.)) - altura(px - vec2(e, 0.));
  float hy = altura(px + vec2(0., e)) - altura(px - vec2(0., e));
  // cepillado horizontal del aluminio: vetas finas en x, casi sin variación en y
  float veta = ruido(vec2(px.x * .02, px.y * 1.3)) * .6 + ruido(vec2(px.x * .004, px.y * .35)) * .4;
  vec3 n = normalize(vec3(-hx, -hy, 2. * e) + vec3(0., (veta - .5) * .05, 0.));
  vec3 L = normalize(vec3(luz.xy - px, luz.z));
  vec3 V = vec3(0., 0., 1.);
  float dif = max(dot(n, L), 0.);
  // brillo alargado a lo ancho, como en metal cepillado
  vec3 Ls = normalize(vec3((luz.xy - px) * vec2(.3, 1.), luz.z));
  float nh = max(dot(n, normalize(Ls + V)), 0.);
  float spec = pow(nh, 260.) * .75 + pow(nh, 22.) * .1;
  float base = .6 + veta * .12;
  float c = base * (.5 + .55 * dif) + spec;
  // viñeta suave y grano de impresión
  vec2 q = uv - .5;
  c *= 1. - dot(q, q) * .55;
  c += (hash(px + fract(t) * 13.) - .5) * .035;
  gl_FragColor = vec4(vec3(c) * vec3(.985, .99, 1.), 1.);
}`;
  function sh(type, src) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  let prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (err) { console.warn(err); stage.classList.add('sin-gl'); canvas.remove(); return; }
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const ap = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(ap); gl.vertexAttribPointer(ap, 2, gl.FLOAT, false, 0, 0);
  const U = {};
  for (const n of ['logo', 'res', 'caja', 'luz', 'presion', 'ondas', 't']) U[n] = gl.getUniformLocation(prog, n);

  const tex = gl.createTexture();
  const img = new Image();
  img.src = '/versiones/aluminio-altura.png';
  let listo = false, aspecto = 1520 / 495;
  img.onload = () => {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, gl.LUMINANCE, gl.UNSIGNED_BYTE, img);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    aspecto = img.width / img.height;
    listo = true;
  };

  let W = 0, H = 0, dpr = 1;
  function medir() {
    const r = stage.getBoundingClientRect();
    dpr = Math.min(devicePixelRatio || 1, 1.75);
    W = r.width; H = r.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  medir();
  addEventListener('resize', medir);

  // Estado de la luz, el dedo y las ondas (en px CSS; se escalan por dpr al dibujar)
  const luz = { x: 0, y: 0, tx: 0, ty: 0, z: 420 };
  let encima = false, apretando = false, hundir = 0;
  const dedo = { x: 0, y: 0 };
  const ondas = [];
  const datosOndas = new Float32Array(MAX * 4);

  function pos(e) { const r = stage.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  function onda(x, y, f) { ondas.push({ x, y, t0: performance.now(), f }); if (ondas.length > MAX) ondas.shift(); }

  stage.addEventListener('pointerdown', (e) => {
    stage.setPointerCapture(e.pointerId);
    const p = pos(e);
    apretando = true; encima = true;
    dedo.x = p.x; dedo.y = p.y; luz.tx = p.x; luz.ty = p.y;
    onda(p.x, p.y, 0.6);
  });
  stage.addEventListener('pointermove', (e) => {
    const p = pos(e);
    encima = true; luz.tx = p.x; luz.ty = p.y;
    if (apretando) {
      // arrastrar deja una estela de ondas pequeñas
      const d = Math.hypot(p.x - dedo.x, p.y - dedo.y);
      if (d > 60) { onda(p.x, p.y, 0.35); dedo.x = p.x; dedo.y = p.y; }
      else { dedo.x += (p.x - dedo.x) * .5; dedo.y += (p.y - dedo.y) * .5; }
    }
  });
  function soltar() {
    if (!apretando) return;
    apretando = false;
    onda(dedo.x, dedo.y, 0.6 + hundir * 1.2); // cuanto más tiempo apretado, más fuerte la onda
  }
  stage.addEventListener('pointerup', soltar);
  stage.addEventListener('pointercancel', soltar);
  stage.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { encima = false; soltar(); } });

  let visible = false;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0.05 }).observe(stage);

  const t0 = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    if (!visible || !listo) return;
    const t = (now - t0) / 1000;
    // sin interacción, la luz pasea sola sobre la lámina
    if (!encima) { luz.tx = W * (.5 + .38 * Math.cos(t * .45)); luz.ty = H * (.5 + .32 * Math.sin(t * .7)); }
    luz.x += (luz.tx - luz.x) * .12; luz.y += (luz.ty - luz.y) * .12;
    hundir = apretando ? Math.min(1, hundir + .035) : hundir * .85;

    // el logo ocupa menos de la mitad del ancho: más lámina alrededor
    const ancho = W < 760 ? W * .74 : W * .44;
    const alto = ancho / aspecto;
    const cx = (W - ancho) / 2, cy = (H - alto) / 2;

    for (let i = 0; i < MAX; i++) {
      const o = ondas[i];
      const k = i * 4;
      if (o) { const edad = (now - o.t0) / 1000; datosOndas.set([o.x * dpr, o.y * dpr, edad, edad < 3 ? o.f : 0], k); }
      else datosOndas.set([0, 0, 0, 0], k);
    }
    gl.uniform1i(U.logo, 0);
    gl.uniform2f(U.res, W * dpr, H * dpr);
    gl.uniform4f(U.caja, cx * dpr, cy * dpr, ancho * dpr, alto * dpr);
    gl.uniform3f(U.luz, luz.x * dpr, luz.y * dpr, luz.z * dpr);
    gl.uniform3f(U.presion, dedo.x * dpr, dedo.y * dpr, hundir);
    gl.uniform4fv(U.ondas, datosOndas);
    gl.uniform1f(U.t, t);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  requestAnimationFrame(frame);
})();
