/** Fundo da tela inicial: grade fina, quadros que acendem e manchas de retícula que passeiam. Para com uma imagem aberta. */
export function fundo(c) {
  const x = c.getContext('2d'),
    parado = matchMedia('(prefers-reduced-motion: reduce)'),
    G = 46,
    P = 13,
    acesos = [];
  let id = 0,
    ult = 0,
    w = 0,
    h = 0;
  const medir = () => {
    const d = Math.min(2, devicePixelRatio);
    w = c.clientWidth;
    h = c.clientHeight;
    c.width = Math.round(w * d);
    c.height = Math.round(h * d);
    x.setTransform(d, 0, 0, d, 0, 0);
  };
  const pinta = t => {
    x.clearRect(0, 0, w, h);
    const s = t / 1000,
      // foco de luz que acende a grade por onde passa
      fx = w * (0.55 + 0.4 * Math.sin(s * 0.13)),
      fy = h * (0.35 + 0.3 * Math.sin(s * 0.17 + 1)),
      g = x.createRadialGradient(fx, fy, 0, fx, fy, 360);
    g.addColorStop(0, 'rgba(255,140,66,.30)');
    g.addColorStop(1, 'rgba(255,226,200,.045)');
    x.strokeStyle = g;
    x.lineWidth = 1;
    x.beginPath();
    for (let i = G; i < w; i += G) {
      x.moveTo(i + 0.5, 0);
      x.lineTo(i + 0.5, h);
    }
    for (let j = G; j < h; j += G) {
      x.moveTo(0, j + 0.5);
      x.lineTo(w, j + 0.5);
    }
    x.stroke();
    // quadros acesos
    for (const q of acesos) {
      const k = Math.sin(Math.min(1, Math.max(0, (t - q.t) / q.dura)) * Math.PI);
      if (k <= 0) continue;
      x.fillStyle = `rgba(255,120,40,${0.13 * k})`;
      x.strokeStyle = `rgba(255,150,80,${0.5 * k})`;
      x.fillRect(q.x * G + 1, q.y * G + 1, G - 1, G - 1);
      x.strokeRect(q.x * G + 0.5, q.y * G + 0.5, G, G);
    }
    // retícula: o raio do ponto segue duas ondas lentas
    x.fillStyle = 'rgba(214,92,30,.62)';
    x.beginPath();
    for (let j = 0, l = 0; j < h + P; j += P * 0.866, l++)
      for (let i = (l % 2) * P * 0.5; i < w + P; i += P) {
        const a = Math.sin(i * 0.0062 + s * 0.16) + Math.sin(j * 0.0081 - s * 0.12 + 2) + Math.sin((i + j) * 0.0044 + s * 0.09),
          borda = Math.abs(i / w - 0.5) * 2,
          r = (a - 1.25) * 2.3 * borda;
        if (r < 0.35) continue;
        x.moveTo(i + r, j);
        x.arc(i, j, Math.min(r, 4.2), 0, 7);
      }
    x.fill();
  };
  const passo = t => {
    id = requestAnimationFrame(passo);
    if (t - ult < 40) return;
    ult = t;
    while (acesos.length && t - acesos[0].t > acesos[0].dura) acesos.shift();
    if (acesos.length < 5 && Math.random() < 0.05)
      acesos.push({
        x: Math.floor((Math.random() * w) / G),
        y: Math.floor((Math.random() * h) / G),
        t,
        dura: 3200,
      });
    pinta(t);
  };
  const liga = () => {
    cancelAnimationFrame(id);
    id = 0;
    if (document.body.classList.contains('com-imagem')) return;
    medir();
    if (!parado.matches && !document.hidden && document.hasFocus()) id = requestAnimationFrame(passo);
    else pinta(performance.now());
  };
  for (const e of ['focus', 'blur', 'resize']) addEventListener(e, liga);
  document.addEventListener('visibilitychange', liga);
  parado.addEventListener('change', liga);
  new MutationObserver(liga).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  liga();
}
