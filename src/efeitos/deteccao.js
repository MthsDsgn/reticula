// Encontra o que se move (descontando o movimento da câmera) e o que se destaca do fundo.
const DIST = (a, b) => (a > b ? a - b : b - a);

/** Quadro reduzido, com brilho (L) e duas diferenças de cor (U, V). */
export function plano(px, w, h) {
  const n = w * h,
    L = new Float32Array(n),
    U = new Float32Array(n),
    V = new Float32Array(n);
  for (let i = 0, j = 0; i < n; i++, j += 4) {
    const r = px[j],
      g = px[j + 1],
      b = px[j + 2];
    L[i] = r * 0.299 + g * 0.587 + b * 0.114;
    U[i] = (r - g) * 0.6;
    V[i] = (b - g) * 0.45;
  }
  return { L, U, V, w, h };
}
/** Menor e maior valor em volta de cada ponto (3 × 3). Calculado uma vez por quadro. */
function limites(P) {
  if (P.lim) return P.lim;
  const { w, h } = P;
  P.lim = [P.L, P.U, P.V].map(A => {
    const n = w * h,
      a = new Float32Array(n),
      b = new Float32Array(n),
      lo = new Float32Array(n),
      hi = new Float32Array(n);
    for (let y = 0; y < h; y++)
      for (let x = 0, i = y * w; x < w; x++, i++) {
        const p = A[x ? i - 1 : i],
          q = A[i],
          r = A[x < w - 1 ? i + 1 : i];
        a[i] = Math.min(p, q, r);
        b[i] = Math.max(p, q, r);
      }
    for (let y = 0; y < h; y++)
      for (let x = 0, i = y * w; x < w; x++, i++) {
        const p = y ? i - w : i,
          r = y < h - 1 ? i + w : i;
        lo[i] = Math.min(a[p], a[i], a[r]);
        hi[i] = Math.max(b[p], b[i], b[r]);
      }
    return [lo, hi];
  });
  return P.lim;
}
/** Reduz o brilho à metade, para a busca grossa. */
function metade(P) {
  if (P.meio) return P.meio;
  const w = P.w >> 1,
    h = P.h >> 1,
    L = new Float32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = 2 * y * P.w + 2 * x;
      L[y * w + x] = (P.L[i] + P.L[i + 1] + P.L[i + P.w] + P.L[i + P.w + 1]) / 4;
    }
  return (P.meio = { L, w, h });
}
const mediana = v => v.sort((a, b) => a - b)[v.length >> 1];
/**
 * Movimento da câmera entre o quadro atual A e um anterior B.
 * Devolve { a, b, tx, ty }: o ponto (x, y) de A estava em (a·dx − b·dy + cx + tx, b·dx + a·dy + cy + ty) de B. Cobre deslocamento, zoom e giro.
 * palpite: deslocamento provável, tirado de um quadro mais próximo. A procura também sempre testa a câmera parada.
 */
export function camera(A, B, palpite) {
  // Blocos com textura suficiente para medir deslocamento.
  const { w, h } = A,
    M = 6,
    pts = [],
    blocos = [],
    sad = (cx, cy, X, Y) => {
      let s = 0;
      for (let y = -M; y <= M; y += 2) for (let x = -M; x <= M; x++) s += DIST(A.L[(cy + y) * w + cx + x], B.L[(Y + y) * w + X + x]);
      return s;
    },
    cabe = (X, Y) => X > M && Y > M && X < w - M - 1 && Y < h - M - 1,
    parada = { a: 1, b: 0, tx: 0, ty: 0, w, h };
  for (let by = 0; by < 6; by++)
    for (let bx = 0; bx < 9; bx++) {
      const cx = Math.round(((bx + 0.5) * w) / 9),
        cy = Math.round(((by + 0.5) * h) / 6);
      if (!cabe(cx, cy)) continue;
      let vx = 0,
        vy = 0;
      for (let y = -M; y < M; y++)
        for (let x = -M; x < M; x++) {
          const i = (cy + y) * w + cx + x;
          vx += DIST(A.L[i], A.L[i + 1]);
          vy += DIST(A.L[i], A.L[i + w]);
        }
      if (Math.min(vx, vy) / (4 * M * M) >= 1.1) blocos.push([cx, cy]);
    }
  if (blocos.length < 6) return parada;
  // Atalho para a câmera parada, o caso mais comum: quase todo bloco casa melhor exatamente onde está.
  let quietos = 0;
  for (const [cx, cy] of blocos) {
    const s = sad(cx, cy, cx, cy);
    if ([-1, 1].every(k => s <= sad(cx, cy, cx + k, cy) && s <= sad(cx, cy, cx, cy + k))) quietos++;
  }
  if (quietos > blocos.length * 0.7) return parada;

  // Busca grossa: um deslocamento só para o quadro todo.
  const p = metade(A),
    q = metade(B),
    R = palpite ? 5 : Math.min(14, (p.w / 5) | 0),
    [ux, uy] = palpite || [0, 0];
  let melhor = Infinity,
    zero = Infinity,
    gx = 0,
    gy = 0;
  const px = Math.max(-p.w / 2, Math.min(p.w / 2, Math.round(ux / 2))),
    py = Math.max(-p.h / 2, Math.min(p.h / 2, Math.round(uy / 2))),
    passos = [[0, 0]];
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) passos.push([px + dx, py + dy]);
  for (const [dx, dy] of passos) {
    let s = 0,
      n = 0;
    for (let y = Math.max(0, -dy); y < Math.min(p.h, p.h - dy); y += 2)
      for (let x = Math.max(0, -dx); x < Math.min(p.w, p.w - dx); x += 2, n++)
        s += Math.min(28, DIST(p.L[y * p.w + x], q.L[(y + dy) * q.w + x + dx]));
    if (n < p.w * p.h * 0.1) continue; // sobra pouca imagem em comum para comparar
    s /= n;
    if (zero === Infinity) zero = s;
    if (s < melhor) {
      melhor = s;
      gx = dx;
      gy = dy;
    }
  }
  if (zero <= melhor * 1.06 + 0.12) gx = gy = 0;
  gx *= 2;
  gy *= 2;
  // Num fundo liso, o deslocamento geral pode ser só o do objeto. Quem decide se a câmera andou é a maioria dos blocos.
  if (gx || gy) {
    let anda = 0,
      fica = 0;
    for (const [cx, cy] of blocos) {
      if (!cabe(cx + gx, cy + gy)) continue;
      const a = sad(cx, cy, cx + gx, cy + gy),
        b = sad(cx, cy, cx, cy);
      if (a < b * 0.8) anda++;
      else if (b < a) fica++;
    }
    if (anda <= fica) gx = gy = 0;
  }
  // Busca fina: cada bloco procura o próprio deslocamento em volta do geral.
  for (const [cx, cy] of blocos) {
    const E = 4,
      T = 2 * E + 1,
      S = new Float32Array(T * T).fill(1e9);
    let mn = 1e9,
      mi = -1;
    for (let dy = -E; dy <= E; dy++)
      for (let dx = -E; dx <= E; dx++) {
        const X = cx + gx + dx,
          Y = cy + gy + dy;
        if (!cabe(X, Y)) continue;
        const k = (dy + E) * T + dx + E;
        S[k] = sad(cx, cy, X, Y);
        if (S[k] < mn) {
          mn = S[k];
          mi = k;
        }
      }
    if (mi < 0) continue;
    const mx = mi % T,
      my = (mi / T) | 0;
    if (!mx || !my || mx === T - 1 || my === T - 1) continue;
    const sub = (l, c, r) => (l + r - 2 * c > 1e-3 && l < 1e8 && r < 1e8 ? (0.5 * (l - r)) / (l + r - 2 * c) : 0);
    pts.push([cx - w / 2, cy - h / 2, gx + mx - E + sub(S[mi - 1], S[mi], S[mi + 1]), gy + my - E + sub(S[mi - T], S[mi], S[mi + T])]);
  }
  const T = { a: 1, b: 0, tx: gx, ty: gy, w, h };
  if (pts.length < 5) return T;
  T.tx = mediana(pts.map(q => q[2]));
  T.ty = mediana(pts.map(q => q[3]));
  // Ajuste com descarte: o que foge do movimento geral (os objetos) sai da conta.
  for (let volta = 0; volta < 5; volta++) {
    const lim = volta < 2 ? 2.2 : 1,
      ok = pts.filter(([x, y, u, v]) => Math.hypot((T.a - 1) * x - T.b * y + T.tx - u, T.b * x + (T.a - 1) * y + T.ty - v) < lim);
    if (ok.length < Math.max(5, pts.length * 0.3)) break;
    let mx = 0,
      my = 0,
      mu = 0,
      mv = 0;
    for (const [x, y, u, v] of ok) {
      mx += x;
      my += y;
      mu += u;
      mv += v;
    }
    const n = ok.length;
    mx /= n;
    my /= n;
    mu /= n;
    mv /= n;
    let sa = 0,
      sb = 0,
      ss = 0;
    for (const [x, y, u, v] of ok) {
      const X = x - mx,
        Y = y - my;
      sa += X * (u - mu) + Y * (v - mv);
      sb += X * (v - mv) - Y * (u - mu);
      ss += X * X + Y * Y;
    }
    const da = ss > n * 90 ? sa / ss : 0,
      db = ss > n * 90 ? sb / ss : 0;
    T.a = 1 + Math.max(-0.2, Math.min(0.2, da));
    T.b = Math.max(-0.2, Math.min(0.2, db));
    T.tx = mu - (T.a - 1) * mx + T.b * my;
    T.ty = mv - T.b * mx - (T.a - 1) * my;
  }
  if (Math.hypot(T.tx, T.ty) < 0.12 && Math.abs(T.a - 1) < 0.002 && Math.abs(T.b) < 0.002) return parada;
  return T;
}
/** Diferença entre o quadro atual e um anterior, com a câmera e a mudança geral de luz descontadas. −1 = fora do quadro anterior. */
function diferenca(A, B, T) {
  const { w, h } = A,
    n = w * h,
    D = new Float32Array(n).fill(-1),
    J = new Int32Array(n).fill(-1),
    lim = limites(B),
    ca = [A.L, A.U, A.V],
    cb = [B.L, B.U, B.V],
    parada = T.a === 1 && !T.b && !T.tx && !T.ty,
    peso = parada ? 0.75 : 0.25,
    borda = parada ? 0 : 1,
    luz = [];
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i++) {
      const dx = x - w / 2,
        dy = y - h / 2,
        X = Math.round(T.a * dx - T.b * dy + w / 2 + T.tx),
        Y = Math.round(T.b * dx + T.a * dy + h / 2 + T.ty);
      if (X < borda || Y < borda || X >= w - borda || Y >= h - borda) continue;
      J[i] = Y * w + X;
      if (i % 5 === 0) luz.push(A.L[i] - B.L[J[i]]);
    }
  // a câmera ajusta a exposição sozinha: sem este desconto, a cena inteira pareceria se mexer
  const ganho = luz.length ? Math.max(-30, Math.min(30, mediana(luz))) : 0;
  for (let i = 0; i < n; i++) {
    const j = J[i];
    if (j < 0) continue;
    let s = 0;
    for (let c = 0; c < 3; c++) {
      const v = ca[c][i] - (c ? 0 : ganho),
        d = Math.max(lim[c][0][j] - v, v - lim[c][1][j], DIST(v, cb[c][j]) * peso);
      if (d > s) s = d;
    }
    D[i] = s;
  }
  return { D, J };
}
/** Expande o mapa em r células (quadrado). */
function expandir(M, w, h, r) {
  for (const [s, eixo] of [
    [1, w],
    [w, h],
  ]) {
    const F = M.slice();
    for (let i = 0; i < w * h; i++) {
      if (F[i]) continue;
      const p = s === 1 ? i % w : (i / w) | 0;
      for (let k = 1; k <= r; k++)
        if ((p - k >= 0 && F[i - k * s]) || (p + k < eixo && F[i + k * s])) {
          M[i] = 1;
          break;
        }
    }
  }
  return M;
}
/**
 * Mapa do que se move. refs: quadros anteriores, do mais próximo ao mais distante. Todos com o instante em t.
 * Um ponto só conta se for diferente de todos eles: o fundo que o objeto acabou de descobrir já apareceu igual em algum momento.
 * Devolve também a câmera (T) em relação ao primeiro.
 */
export function mapaMovimento(A, refs, sens) {
  const n = A.w * A.h,
    M = new Uint8Array(n),
    base = 5 + (100 - sens) ** 1.25 * 0.2;
  if (!refs.length) return { M, T: null };
  const [lo, hi] = limites(A)[0],
    agora = new Float32Array(n),
    antes = new Float32Array(n),
    mudou = new Uint8Array(n);
  for (let i = 0; i < n; i++) agora[i] = hi[i] - lo[i];
  let T = null;
  M.fill(1);
  const visto = new Uint8Array(n);
  refs.forEach((B, k) => {
    // quanto mais longe no tempo, mais a câmera andou: o quadro anterior já diz onde procurar
    const t = camera(A, B, T ? [(T.tx * (A.t - B.t)) / (A.t - refs[0].t), (T.ty * (A.t - B.t)) / (A.t - refs[0].t)] : undefined),
      { D, J } = diferenca(A, B, t),
      [bl, bh] = limites(B)[0],
      v = [];
    if (!k) T = t;
    for (let i = 0; i < n; i += 7) if (D[i] >= 0) v.push(D[i]);
    let lim = Math.max(base, mediana(v) * 3 + 3);
    let N = null;
    if (!k && refs.length > 1) {
      // o quadro mais próximo quase não difere em quem anda devagar: aqui basta haver diferença por perto
      lim *= 0.6;
      N = new Uint8Array(n);
      for (let i = 0; i < n; i++) N[i] = D[i] > lim;
      expandir(N, A.w, A.h, 3);
    }
    for (let i = 0; i < n; i++) {
      if (D[i] < 0) continue; // fora do quadro anterior: nada a dizer
      visto[i] = 1;
      antes[i] = Math.max(antes[i], bh[J[i]] - bl[J[i]]);
      if (D[i] > lim) mudou[i] = 1;
      if (N ? !N[i] : D[i] <= lim) M[i] = 0;
    }
  });
  for (let i = 0; i < n; i++) if (!visto[i]) M[i] = 0;
  return { M, T, bordas: { agora, antes, mudou } };
}

/**
 * Manchas do mapa, já juntando as que ficam a até 'folga' células. Devolve caixas em células: { a, x0, y0, x1, y1 }.
 * bordas: contraste local agora e antes, e o que mudou em algum dos instantes. Onde havia contorno e não há mais, o objeto já saiu e a mancha é descartada.
 */
export function manchas(M, w, h, minimo, folga, bordas) {
  const V = new Uint8Array(w * h),
    pilha = new Int32Array(w * h);
  let cs = [];
  for (let s = 0; s < w * h; s++) {
    if (!M[s] || V[s]) continue;
    const c = { a: 0, x0: w, y0: h, x1: 0, y1: 0 };
    let t = 0,
      ga = 0,
      gb = 0;
    pilha[t++] = s;
    V[s] = 1;
    while (t) {
      const i = pilha[--t],
        x = i % w,
        y = (i / w) | 0;
      c.a++;
      if (x < c.x0) c.x0 = x;
      if (x > c.x1) c.x1 = x;
      if (y < c.y0) c.y0 = y;
      if (y > c.y1) c.y1 = y;
      if (bordas && (!M[i - 1] || !M[i + 1] || !M[i - w] || !M[i + w])) {
        ga += bordas.agora[i];
        gb += bordas.antes[i];
      }
      for (let b = -1; b < 2; b++)
        for (let a = -1; a < 2; a++) {
          const X = x + a,
            Y = y + b,
            j = Y * w + X;
          if (X >= 0 && Y >= 0 && X < w && Y < h && M[j] && !V[j]) {
            V[j] = 1;
            pilha[t++] = j;
          }
        }
    }
    if (c.a >= Math.max(3, minimo * 0.2) && gb <= ga * 1.7) cs.push(c);
  }
  const miolo = (a, b) => {
    const x0 = Math.min(a.x1, b.x1) + 1,
      x1 = Math.max(a.x0, b.x0),
      y0 = Math.max(a.y0, b.y0),
      y1 = Math.min(a.y1, b.y1);
    let k = 0;
    for (let y = y0; y <= y1; y++) for (let x = x0; x < x1; x++) k += bordas.mudou[y * w + x];
    return k > 0.5 * (x1 - x0) * (y1 - y0 + 1);
  };
  // Partes do mesmo objeto (cabeça e pernas, por exemplo) costumam vir separadas. Na vertical a folga é maior.
  for (let mudou = true; mudou;) {
    mudou = false;
    cs.sort((a, b) => b.a - a.a);
    for (let i = 0; i < cs.length && !mudou; i++)
      for (let j = i + 1; j < cs.length; j++) {
        const a = cs[i],
          b = cs[j],
          dx = Math.max(a.x0, b.x0) - Math.min(a.x1, b.x1),
          dy = Math.max(a.y0, b.y0) - Math.min(a.y1, b.y1);
        // Duas bordas lado a lado são do mesmo objeto quando o miolo entre elas também mudou em algum dos instantes.
        const alto = Math.min(a.y1 - a.y0, b.y1 - b.y0) + 1,
          lado = bordas && dx > 0 && dx <= alto && -dy > alto * 0.55 && miolo(a, b);
        if ((dx <= folga && dy <= folga * (dx < -1 ? 2 : 1)) || lado) {
          cs[i] = {
            a: a.a + b.a,
            x0: Math.min(a.x0, b.x0),
            y0: Math.min(a.y0, b.y0),
            x1: Math.max(a.x1, b.x1),
            y1: Math.max(a.y1, b.y1),
          };
          cs.splice(j, 1);
          mudou = true;
          break;
        }
      }
  }
  return cs.filter(c => c.a >= minimo);
}

/** Média em volta, com janela quadrada de raio r (soma acumulada). */
function borrar(A, w, h, r) {
  const S = new Float64Array((w + 1) * (h + 1)),
    B = new Float32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0, s = 0; x < w; x++) {
      s += A[y * w + x];
      S[(y + 1) * (w + 1) + x + 1] = S[y * (w + 1) + x + 1] + s;
    }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r),
        x1 = Math.min(w, x + r + 1),
        y0 = Math.max(0, y - r),
        y1 = Math.min(h, y + r + 1);
      B[y * w + x] = (S[y1 * (w + 1) + x1] - S[y0 * (w + 1) + x1] - S[y1 * (w + 1) + x0] + S[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0));
    }
  return B;
}
/** Áreas que se destacam do que há em volta, por cor ou por brilho, claras ou escuras. Coordenadas de 0 a 1, cx e cy no centro. */
export function destaques(px, w, h, { sens, max, areaMin = 0, areaMax = 0.16 }) {
  const n = w * h,
    P = plano(px, w, h),
    r = Math.round(Math.max(w, h) * 0.14),
    S = new Float32Array(n);
  for (const [A, k] of [
    [P.L, 1],
    [P.U, 2.4],
    [P.V, 2.4],
  ]) {
    const fino = borrar(A, w, h, 1),
      largo = borrar(borrar(A, w, h, r), w, h, r >> 1);
    for (let i = 0; i < n; i++) S[i] += ((fino[i] - largo[i]) * k) ** 2;
  }
  for (let i = 0; i < n; i++) S[i] = Math.sqrt(S[i]);
  const ordem = Float32Array.from(S).sort(),
    piso = 34 - sens * 0.26,
    cand = [];
  for (const q of [0.985, 0.96, 0.92, 0.86, 0.78, 0.7]) {
    const t = Math.max(piso, ordem[Math.floor(n * q)]),
      M = new Uint8Array(n);
    for (let i = 0; i < n; i++) M[i] = S[i] > t;
    for (const c of manchas(M, w, h, Math.max(14, n * areaMin), 0)) {
      const bw = c.x1 - c.x0 + 1,
        bh = c.y1 - c.y0 + 1,
        cheio = c.a / (bw * bh);
      if (bw * bh > n * areaMax || cheio < 0.22 || Math.max(bw / bh, bh / bw) > 7) continue;
      let s = 0;
      for (let y = c.y0; y <= c.y1; y++) for (let x = c.x0; x <= c.x1; x++) s += S[y * w + x];
      cand.push({ nota: (s / (bw * bh)) * Math.sqrt(c.a), x0: c.x0, y0: c.y0, w: bw, h: bh });
    }
    if (t === piso) break;
  }
  cand.sort((a, b) => b.nota - a.nota);
  const out = [];
  for (const c of cand) {
    if (out.length >= max) break;
    if (
      out.every(o => {
        const x = Math.min(o.x0 + o.w, c.x0 + c.w) - Math.max(o.x0, c.x0),
          y = Math.min(o.y0 + o.h, c.y0 + c.h) - Math.max(o.y0, c.y0);
        return x <= 0 || y <= 0 || (x * y) / Math.min(o.w * o.h, c.w * c.h) < 0.4;
      })
    )
      out.push(c);
  }
  return out.map(c => ({ w: c.w / w, h: c.h / h, cx: (c.x0 + c.w / 2) / w, cy: (c.y0 + c.h / 2) / h }));
}
