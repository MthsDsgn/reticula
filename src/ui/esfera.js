/** Esfera de retícula do painel: pontos numa esfera, com o tamanho dado pela luz. Ganha impulso quando um efeito é aplicado. */
const N = 420,
  P = Array.from({ length: N }, (_, i) => {
    const y = 1 - ((i + 0.5) / N) * 2,
      r = Math.sqrt(1 - y * y),
      a = i * 2.399963;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  });
export function esfera(c) {
  const x = c.getContext('2d'),
    W = c.width,
    R = W / 2 - 5,
    parado = matchMedia('(prefers-reduced-motion: reduce)');
  let ang = 0.6,
    vel = 0.25,
    ult = 0,
    id = 0;
  const pinta = () => {
    x.clearRect(0, 0, W, W);
    const g = x.createRadialGradient(W * 0.36, W * 0.26, 2, W / 2, W / 2, R + 3);
    g.addColorStop(0, '#6b3517');
    g.addColorStop(0.45, '#241208');
    g.addColorStop(1, '#080403');
    x.fillStyle = g;
    x.beginPath();
    x.arc(W / 2, W / 2, R + 3, 0, 7);
    x.fill();
    const s = Math.sin(ang),
      k = Math.cos(ang),
      lx = Math.cos(ang * 0.5) * 0.55 - 0.25,
      ly = -0.62,
      lz = 0.6;
    x.fillStyle = '#ffb27a';
    for (const [a, b, d] of P) {
      const X = a * k + d * s,
        Z = d * k - a * s;
      if (Z < 0.06) continue;
      const l = Math.max(0, X * lx + b * ly + Z * lz),
        r = (0.25 + 3.1 * l * l) * (0.45 + 0.55 * Z);
      x.globalAlpha = 0.28 + 0.72 * l;
      x.beginPath();
      x.arc(W / 2 + X * R * 0.93, W / 2 + b * R * 0.93, r, 0, 7);
      x.fill();
    }
    x.globalAlpha = 1;
  };
  const passo = t => {
    id = requestAnimationFrame(passo);
    if (t - ult < 32) return;
    const dt = Math.min(0.1, (t - ult) / 1000);
    ult = t;
    ang += vel * dt;
    vel += (0.25 - vel) * Math.min(1, dt * 1.8);
    pinta();
  };
  const liga = () => {
    cancelAnimationFrame(id);
    id = 0;
    if (!parado.matches && !document.hidden && document.hasFocus()) id = requestAnimationFrame(passo);
    else pinta();
  };
  for (const e of ['focus', 'blur']) addEventListener(e, liga);
  document.addEventListener('visibilitychange', liga);
  parado.addEventListener('change', liga);
  liga();
  return () => {
    vel = 7;
  };
}
