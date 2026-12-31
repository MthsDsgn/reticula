// Segue regiões de um quadro ao outro. Usado pelos dois rastreios, em vídeo.
// Cada região tem posição medida (X, Y), velocidade e uma posição desenhada (x, y), que corre atrás da medida com suavidade.
export const novoEstado = extra => ({ t: -9, prox: 0, passos: 0, faixas: [], ...extra });

/** Recomeça quando o tempo volta ou pula. Devolve o intervalo desde o último quadro, ou 0. */
export function avancar(E, t) {
  const dt = t - E.t,
    segue = dt > 0 && dt < 0.6;
  if (!segue) {
    E.faixas = [];
    E.passos = 0;
    if (t < 0.1) E.prox = 0;
  }
  E.passos++;
  E.t = t;
  return segue ? dt : 0;
}

/**
 * novos: regiões deste quadro { x, y, w, h }, com x e y no centro, de 0 a 1.
 * raio: distância máxima para ser a mesma região. asp: altura / largura do quadro.
 * memoria: segundos que uma região sobrevive sem ser vista. camera(x, y): quanto a câmera deslocou aquele ponto desde o quadro anterior.
 */
export function seguir(E, novos, dt, { suavizar = 65, raio, asp, memoria = 0.4, camera, firme = false }) {
  const comeca = !E.faixas.length && E.passos < (firme ? 2 : 4),
    pega = dt > 0 ? 1 - Math.exp(-dt / Math.max(0.001, (suavizar / 100) ** 2 * 0.42)) : 1,
    livres = new Set(novos),
    pares = [];
  for (const f of E.faixas) {
    f.vivo = false;
    const [cx, cy] = camera && dt > 0 ? camera(f.X, f.Y) : [0, 0];
    f.X += cx + f.vx * dt;
    f.Y += cy + f.vy * dt;
    f.x += cx;
    f.y += cy;
    const alcance =
      Math.max(raio, 0.55 * Math.max(f.W, f.H * asp)) * (1 + Math.min(1, f.falta * 1.5)) + Math.hypot(f.vx, f.vy * asp) * dt * 0.5;
    for (const q of livres) {
      const d = Math.hypot(q.x - f.X, (q.y - f.Y) * asp);
      if (d >= alcance) continue;
      const area = Math.abs(Math.log((q.w * q.h + 1e-6) / (f.W * f.H + 1e-6)));
      if (area < 2.4) pares.push([d / alcance + area * 0.18 - Math.min(f.visto, 12) * 0.01, f, q]);
    }
  }
  pares.sort((a, b) => a[0] - b[0]);
  for (const [, f, q] of pares) {
    if (f.vivo || !livres.has(q)) continue;
    f.vivo = true;
    livres.delete(q);
    const erroX = q.x - f.X,
      erroY = q.y - f.Y;
    if (dt > 0) {
      const g = Math.min(0.5, dt * 6);
      f.vx += (erroX / dt) * g * 0.6;
      f.vy += (erroY / dt) * g * 0.6;
    }
    Object.assign(f, { X: q.x, Y: q.y, W: q.w, H: q.h, falta: 0, visto: f.visto + 1 });
  }
  // Uma região nova só aparece se for vista duas vezes seguidas: isso elimina os quadros que piscam uma vez.
  for (const q of livres)
    E.faixas.push({
      ...{ x: q.x, y: q.y, w: q.w, h: q.h, X: q.x, Y: q.y, W: q.w, H: q.h },
      ...{ vx: 0, vy: 0, falta: 0, visto: dt > 0 && !comeca && firme ? 0 : 1, id: ++E.prox, al: dt > 0 && !comeca ? 0 : 1, vivo: true },
    });
  // Se a região perdida ficou dentro de outra que está à vista, as duas se juntaram: não há o que lembrar.
  const engolida = f =>
    E.faixas.some(o => o !== f && o.vivo && o.visto > 0 && Math.abs(o.X - f.X) < o.W * 0.5 && Math.abs(o.Y - f.Y) < o.H * 0.5);
  const v = dt > 0 ? dt / 0.16 : 1;
  for (const f of E.faixas) {
    if (!f.vivo) {
      f.falta += dt;
      const freio = Math.exp(-dt * 5);
      f.vx *= freio;
      f.vy *= freio;
    }
    f.x += (f.X - f.x) * pega;
    f.y += (f.Y - f.y) * pega;
    f.w += (f.W - f.w) * pega;
    f.h += (f.H - f.h) * pega;
    const presente = f.visto > 0 && (f.vivo || (f.falta <= (f.visto > 3 ? memoria : 0) && !engolida(f)));
    f.al = Math.min(1, Math.max(0, f.al + (presente ? v : -v)));
  }
  E.faixas = E.faixas.filter(f => f.vivo || f.al > 0);
}
