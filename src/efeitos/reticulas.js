// Algoritmos de pontilhado. Cada um é uma descrição curta que cai em um de dois motores:
//   nucleo: difusão de erro, [divisor, [[dx, dy, peso], ...]], com ajustes opcionais;
//   limiar(x, y, o, v): padrão de limiar; o campo inteiro é equalizado, então os tons saem certos em qualquer desenho.
// As matrizes de difusão são as publicadas pelos autores que dão nome a cada uma.
let azul;
/** Ruído azul 64×64 pelo método void-and-cluster (calculado uma única vez). */
function ruidoAzul() {
  if (azul) return azul;
  const N = 64,
    T = N * N,
    e = new Float32Array(T),
    on = new Uint8Array(T),
    rk = new Float32Array(T),
    K = new Float32Array(T);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const dx = Math.min(x, N - x),
        dy = Math.min(y, N - y);
      K[y * N + x] = Math.exp(-(dx * dx + dy * dy) / (2 * 1.7 * 1.7));
    }
  const mex = (i, s) => {
    const px = i % N,
      py = (i / N) | 0;
    for (let y = 0; y < N; y++) {
      const l = ((y - py + N) % N) * N;
      for (let x = 0; x < N; x++) e[y * N + x] += s * K[l + ((x - px + N) % N)];
    }
  };
  let sd = 1234567;
  const rnd = () => (sd = (Math.imul(sd, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff,
    ini = (T / 10) | 0;
  for (let n = 0; n < ini;) {
    const i = Math.min(T - 1, (rnd() * T) | 0);
    if (!on[i]) {
      on[i] = 1;
      mex(i, 1);
      n++;
    }
  }
  const ext = max => {
    let b = -1,
      v = max ? -1e9 : 1e9;
    for (let i = 0; i < T; i++)
      if (max ? on[i] && e[i] > v : !on[i] && e[i] < v) {
        v = e[i];
        b = i;
      }
    return b;
  };
  for (let k = 0; k < 600; k++) {
    const a = ext(true);
    on[a] = 0;
    mex(a, -1);
    const b = ext(false);
    on[b] = 1;
    mex(b, 1);
    if (a === b) break;
  }
  const so = on.slice(),
    se = e.slice();
  for (let r = ini - 1; r >= 0; r--) {
    const a = ext(true);
    on[a] = 0;
    mex(a, -1);
    rk[a] = r;
  }
  on.set(so);
  e.set(se);
  for (let r = ini; r < T; r++) {
    const b = ext(false);
    on[b] = 1;
    mex(b, 1);
    rk[b] = r;
  }
  return (azul = Uint8Array.from(rk, v => ((v + 0.5) / T) * 256));
}
const bayer = n => {
  let m = [[0]];
  for (let k = 0; k < n; k++) {
    const s = m.length,
      r = Array.from({ length: s * 2 }, () => new Array(s * 2));
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const v = m[y][x] * 4;
        r[y][x] = v;
        r[y][x + s] = v + 2;
        r[y + s][x] = v + 3;
        r[y + s][x + s] = v + 1;
      }
    m = r;
  }
  return m;
};

const linhas = (...L) => L.flatMap(([dy, x0, ...k]) => k.map((v, i) => [x0 + i, dy, v]).filter(q => q[2]));
const FS = [16, linhas([0, 1, 7], [1, -1, 3, 5, 1])];
const frac = x => x - Math.floor(x),
  tri = x => Math.abs(frac(x) * 2 - 1),
  rnd = (a, b = 0, c = 0) => {
    let n = Math.imul(a + 1, 0x9e3779b1) ^ Math.imul(b + 7, 0x85ebca6b) ^ Math.imul(c + 13, 0xc2b2ae35);
    n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d);
    n = Math.imul(n ^ (n >>> 12), 0x297a2d39);
    return ((n ^ (n >>> 15)) >>> 0) / 4294967296;
  },
  suave = (x, y, s) => {
    const X = Math.floor(x),
      Y = Math.floor(y),
      a = x - X,
      b = y - Y,
      u = a * a * (3 - 2 * a),
      v = b * b * (3 - 2 * b);
    return (rnd(X, Y, s) * (1 - u) + rnd(X + 1, Y, s) * u) * (1 - v) + (rnd(X, Y + 1, s) * (1 - u) + rnd(X + 1, Y + 1, s) * u) * v;
  },
  mod = (a, b) => ((a % b) + b) % b;
// Ordem das classes da difusão por pontos, de Donald Knuth (1987).
const KNUTH = [
  35, 48, 40, 32, 28, 15, 23, 31, 43, 59, 56, 52, 20, 4, 7, 11, 51, 62, 60, 44, 12, 1, 3, 19, 38, 46, 54, 36, 25, 17, 9, 27, 29, 14, 22, 30,
  34, 49, 41, 33, 21, 5, 6, 10, 42, 58, 57, 53, 13, 0, 2, 18, 50, 63, 61, 45, 24, 16, 8, 26, 39, 47, 55, 37,
];
const BAYER = [1, 2, 3, 4].map(bayer);
/** o = { e: tamanho do desenho, cx, cy: centro, f: força 0..1, s: semente } */
const DIFUSAO = {
  'Floyd-Steinberg': { nucleo: FS },
  'Floyd-Steinberg falso': { nucleo: [8, linhas([0, 1, 3], [1, 0, 3, 2])] },
  'Jarvis, Judice e Ninke': { nucleo: [48, linhas([0, 1, 7, 5], [1, -2, 3, 5, 7, 5, 3], [2, -2, 1, 3, 5, 3, 1])] },
  Stucki: { nucleo: [42, linhas([0, 1, 8, 4], [1, -2, 2, 4, 8, 4, 2], [2, -2, 1, 2, 4, 2, 1])] },
  Burkes: { nucleo: [32, linhas([0, 1, 8, 4], [1, -2, 2, 4, 8, 4, 2])] },
  Atkinson: { nucleo: [8, linhas([0, 1, 1, 1], [1, -1, 1, 1, 1], [2, 0, 1])] },
  Sierra: { nucleo: [32, linhas([0, 1, 5, 3], [1, -2, 2, 4, 5, 4, 2], [2, -1, 2, 3, 2])] },
  'Sierra de duas linhas': { nucleo: [16, linhas([0, 1, 4, 3], [1, -2, 1, 2, 3, 2, 1])] },
  'Sierra leve': { nucleo: [4, linhas([0, 1, 2], [1, -1, 1, 1])] },
  'Stevenson-Arce': {
    nucleo: [200, linhas([0, 2, 32], [1, -3, 12, 0, 26, 0, 30, 0, 16], [2, -2, 12, 0, 26, 0, 12], [3, -3, 5, 0, 12, 0, 12, 0, 5])],
  },
  Fan: { nucleo: [16, linhas([0, 1, 7], [1, -2, 1, 3, 5])] },
  'Shiau-Fan': { nucleo: [8, linhas([0, 1, 4], [1, -2, 1, 1, 2])] },
  'Shiau-Fan largo': { nucleo: [16, linhas([0, 1, 8], [1, -3, 1, 1, 2, 4])] },
  Riemersma: { hilbert: true },
  'Difusão por pontos': { pontos: true },
};
const ORDENADO = {
  Bayer: { bayer: true },
  'Ruído azul': { direto: (x, y) => ((azul || ruidoAzul())[(y & 63) * 64 + (x & 63)] + 0.5) / 256 },
  'Ruído branco': { direto: (x, y, o) => rnd(x, y, o.s) },
  'Ruído entrelaçado': { direto: (x, y) => frac(52.9829189 * frac(0.06711056 * x + 0.00583715 * y)) },
  'Matriz 3 × 3': { direto: (x, y) => ([0, 7, 3, 6, 5, 2, 4, 1, 8][mod(y, 3) * 3 + mod(x, 3)] + 0.5) / 9 },
  'Ponto agrupado': { limiar: (x, y, o) => Math.cos((x / o.e) * 6.2832) + Math.cos((y / o.e) * 6.2832) },
  'Ponto agrupado a 45°': {
    limiar: (x, y, o) => Math.cos(((x + y) / o.e) * 4.4429) + Math.cos(((x - y) / o.e) * 4.4429),
  },
};
const PADROES = {
  Linhas: { limiar: (x, y, o) => tri(y / o.e) },
  Ondas: { limiar: (x, y, o) => tri(y / o.e + Math.sin((x / o.e) * 1.3) * 0.45) },
  Ziguezague: { limiar: (x, y, o) => tri(y / o.e + tri(x / o.e / 2) * 1.2) },
  Xadrez: {
    limiar: (x, y, o) => {
      const a = frac(x / o.e / 2) * 2,
        b = frac(y / o.e / 2) * 2,
        c = Math.floor(a) ^ Math.floor(b),
        d = Math.max(Math.abs(frac(a) - 0.5), Math.abs(frac(b) - 0.5));
      return c ? 1 + d : 0.5 - d;
    },
  },
  Losangos: { limiar: (x, y, o) => tri((x + y) / o.e / 1.5) + tri((x - y) / o.e / 1.5) },
  Cruzes: { limiar: (x, y, o) => Math.min(tri(x / o.e), tri(y / o.e)) + 0.3 * Math.max(tri(x / o.e), tri(y / o.e)) },
  Grade: { limiar: (x, y, o) => Math.max(tri(x / o.e), tri(y / o.e)) },
  Tijolos: {
    limiar: (x, y, o) => {
      const l = Math.floor(y / o.e);
      return Math.max(tri(y / o.e) * 0.9, tri(x / o.e / 2 + (mod(l, 2) ? 0.5 : 0)));
    },
  },
  Hexágonos: {
    limiar: (x, y, o) => {
      const X = x / o.e / 1.2,
        Y = y / o.e / 1.2 / 1.7320508,
        d = (a, b) => {
          const p = Math.abs(a - Math.round(a)),
            q = Math.abs(b - Math.round(b)) * 1.7320508;
          return Math.max(p, p * 0.5 + q * 0.8660254);
        };
      return Math.min(d(X, Y), d(X + 0.5, Y + 0.5));
    },
  },
  Triângulos: {
    limiar: (x, y, o) => {
      const a = y / o.e,
        b = (x * 0.8660254 - y * 0.5) / o.e,
        c = (-x * 0.8660254 - y * 0.5) / o.e;
      return Math.min(frac(a), frac(b), frac(c)) + (mod(Math.floor(a) + Math.floor(b) + Math.floor(c), 2) ? 0.35 : 0);
    },
  },
  Escamas: {
    limiar: (x, y, o) => {
      const l = Math.floor(y / o.e),
        q = (X, L) => {
          const a = X / o.e / 1.6 + (mod(L, 2) ? 0.5 : 0);
          return Math.hypot((frac(a) - 0.5) * 1.6, y / o.e - L);
        },
        a = q(x, l);
      return a < 0.95 ? a : q(x, l - 1) - 0.6;
    },
  },
  Trama: {
    limiar: (x, y, o) => {
      const a = Math.floor(x / o.e),
        b = Math.floor(y / o.e);
      return mod(a + b, 2) ? tri(x / o.e) : tri(y / o.e);
    },
  },
  Círculos: { limiar: (x, y, o) => tri(Math.hypot(x - o.cx, y - o.cy) / o.e) },
  Espiral: { limiar: (x, y, o) => tri(Math.hypot(x - o.cx, y - o.cy) / o.e + Math.atan2(y - o.cy, x - o.cx) / 6.28318) },
  Raios: { limiar: (x, y, o) => tri((Math.atan2(y - o.cy, x - o.cx) / 6.28318) * Math.round(1400 / o.e / 4)) },
};
const gira = f => (x, y, o) => {
  const c = Math.cos(o.ang),
    s = Math.sin(o.ang);
  return f(x * c + y * s, y * c - x * s, o);
};
const MODULACAO = {
  'Linhas moduladas': { nucleo: FS, soma: gira((x, y, o) => Math.sin((y / o.e) * 6.2832)) },
  'Diagonal modulada': { nucleo: FS, soma: (x, y, o) => Math.sin(((x + y) / o.e) * 4.443) },
  'Trama modulada': { nucleo: FS, soma: gira((x, y, o) => Math.sin((x / o.e) * 6.2832) * Math.sin((y / o.e) * 6.2832)) },
  'Círculos modulados': { nucleo: FS, soma: (x, y, o) => Math.sin((Math.hypot(x - o.cx, y - o.cy) / o.e) * 6.2832) },
  'Ruído modulado': { nucleo: FS, soma: (x, y, o) => suave(x / o.e, y / o.e, o.s) * 2 - 1 },
  // a luz muda a frequência: no claro as ondas apertam, no escuro abrem
  'Frequência pela luz': {
    campo(g, w, h, o) {
      const t = new Float32Array(w * h);
      for (let y = 0; y < h; y++) {
        let f = 0;
        for (let x = 0; x < w; x++) {
          const i = y * w + x;
          f += ((0.25 + 1.6 * Math.min(1, Math.max(0, g[i]))) / o.e) * (0.4 + o.f);
          t[i] = 0.15 + 0.7 * tri(f);
        }
      }
      return t;
    },
  },
  // a luz empurra as linhas, como num osciloscópio
  'Amplitude pela luz': { direto: (x, y, o, v) => tri((y + (Math.min(1, Math.max(0, v)) - 0.5) * o.e * 3 * (0.3 + o.f)) / o.e) },
};
const desloca = (g, w, h, fn) => {
  const r = new Float32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const [X, Y] = fn(x, y);
      r[y * w + x] = g[mod(Y | 0, h) * w + mod(X | 0, w)];
    }
  return r;
};
const FALHAS = {
  'Erro arrastado': { nucleo: [100, [[1, 0, 100]]], ganho: o => 0.8 + o.f * 0.199, limita: true, arrasta: 1 },
  'Erro em queda': { nucleo: [100, [[0, 1, 100]]], ganho: o => 0.8 + o.f * 0.199, limita: true, arrasta: 2 },
  'Erro em diagonal': { nucleo: [100, linhas([1, -1, 20, 0, 80])], ganho: o => 0.85 + o.f * 0.15, limita: true },
  'Erro que cresce': { nucleo: FS, ganho: o => 1 + o.f * 0.45, limita: true },
  'Linhas rasgadas': {
    nucleo: FS,
    antes: (g, w, h, o) =>
      desloca(g, w, h, (x, y) => {
        const l = Math.floor(y / o.e),
          r = rnd(l, 3, o.s);
        return [x + (r < 0.2 + o.f * 0.6 ? (rnd(l, 9, o.s) - 0.5) * w * 0.35 * o.f : 0), y];
      }),
  },
  'Blocos trocados': {
    nucleo: FS,
    antes: (g, w, h, o) =>
      desloca(g, w, h, (x, y) => {
        const a = Math.floor(x / o.e / 3),
          b = Math.floor(y / o.e / 2);
        return rnd(a, b, o.s) < o.f * 0.6 ? [x + (rnd(a, b, o.s + 1) - 0.5) * w * 0.3, y + (rnd(a, b, o.s + 2) - 0.5) * h * 0.2] : [x, y];
      }),
  },
  Derretido: {
    nucleo: FS,
    antes: (g, w, h, o) => desloca(g, w, h, (x, y) => [x, Math.max(0, y - suave(x / o.e, 0.5, o.s) ** 2 * (y / h) * h * 0.55 * o.f)]),
  },
  'Linhas puladas': {
    nucleo: FS,
    antes: (g, w, h, o) => desloca(g, w, h, (x, y) => [x + (Math.floor(y / Math.max(1, o.e / 4)) % 2 ? 1 : -1) * w * 0.04 * o.f, y]),
  },
  Eco: {
    nucleo: FS,
    antes(g, w, h, o) {
      const a = desloca(g, w, h, (x, y) => [x + o.e * 2, y]),
        b = desloca(g, w, h, (x, y) => [x - o.e * 2, y + o.e]);
      return g.map((v, i) => v + (Math.abs(a[i] - v) + Math.abs(b[i] - v)) * o.f * 0.9 - o.f * 0.12);
    },
  },
  'Bits cruzados': { direto: (x, y, o) => (((x / Math.max(1, o.e / 8)) ^ (y / Math.max(1, o.e / 8))) & 63) / 64 },
  'Bits somados': { limiar: (x, y, o) => Math.floor((x * 8) / o.e) & Math.floor((y * 8) / o.e) & 63 },
  Varredura: { direto: (x, y, o) => rnd(Math.floor(y / Math.max(1, o.e / 6)), Math.floor(x / (w0(o) * (0.05 + (1 - o.f) * 0.5))), o.s) },
  'Colunas perdidas': {
    direto: (x, y, o) => rnd(Math.floor(x / Math.max(1, o.e / 6)), Math.floor(y / (w0(o) * (0.05 + (1 - o.f) * 0.5))), o.s),
  },
  'Matrizes misturadas': {
    direto(x, y, o) {
      const q = rnd(Math.floor(x / o.e / 2), Math.floor(y / o.e / 2), o.s),
        m = BAYER[Math.floor(q * 4)],
        k = m.length;
      return (m[mod(y, k)][mod(x, k)] + 0.5) / (k * k);
    },
  },
  'Registro corrompido': {
    nucleo: FS,
    antes(g, w, h, o) {
      let d = 0;
      const r = new Float32Array(g.length);
      for (let i = 0; i < g.length; i++) {
        if (i % Math.max(8, Math.round(o.e * 11)) === 0) d = rnd(i, 1, o.s) < o.f * 0.7 ? (rnd(i, 2, o.s) - 0.5) * 0.9 * o.f : 0;
        r[i] = g[i] + d;
      }
      return r;
    },
  },
};
const w0 = o => o.cx * 2;
const ESPECIAIS = {
  Hachura: {
    direto(x, y, o, v) {
      const a = tri((x + y) / o.e),
        b = tri((x - y) / o.e),
        c = tri(y / o.e / 0.7),
        k = (1 - Math.min(1, Math.max(0, v))) * 3;
      const fio = (q, n) => (q > 1 - Math.min(1, Math.max(0, k - n)) * 0.62 ? 0 : 1);
      return fio(a, 0) && fio(b, 1) && fio(c, 2) ? 1 : -1;
    },
    absoluto: true,
  },
  Gravura: {
    direto: (x, y, o, v) => tri((y + Math.sin(x / o.e / 1.7) * o.e * 0.5 + Math.sin(v * 7) * o.e * 0.35) / o.e) * 0.96 + 0.02,
  },
  Pontilhismo: {
    limiar(x, y, o) {
      let m = 9;
      const X = Math.floor(x / o.e),
        Y = Math.floor(y / o.e);
      for (let j = -1; j < 2; j++)
        for (let i = -1; i < 2; i++) {
          const a = X + i,
            b = Y + j;
          m = Math.min(m, Math.hypot(x / o.e - a - 0.2 - rnd(a, b, o.s) * 0.6, y / o.e - b - 0.2 - rnd(a, b, o.s + 5) * 0.6));
        }
      return m;
    },
  },
  Cacos: {
    limiar(x, y, o) {
      let m = 9,
        n = 9;
      const X = Math.floor(x / o.e / 1.5),
        Y = Math.floor(y / o.e / 1.5);
      for (let j = -1; j < 2; j++)
        for (let i = -1; i < 2; i++) {
          const a = X + i,
            b = Y + j,
            d = Math.hypot(x / o.e / 1.5 - a - rnd(a, b, o.s), y / o.e / 1.5 - b - rnd(a, b, o.s + 5));
          if (d < m) {
            n = m;
            m = d;
          } else if (d < n) n = d;
        }
      return m - n;
    },
  },
  Moiré: {
    limiar: (x, y, o) =>
      tri(Math.hypot(x - o.cx * 0.75, y - o.cy) / o.e) * 0.5 + tri(Math.hypot(x - o.cx * 1.25, y - o.cy * 1.1) / o.e) * 0.5,
  },
  Tecido: { limiar: (x, y, o) => suave(x / o.e, y * 0.9, o.s) * 0.5 + suave(x * 0.9, y / o.e, o.s + 3) * 0.5 },
  Fibras: { limiar: (x, y, o) => suave(x / o.e / 3 + suave(x / 60, y / 60, o.s) * 4, y * 0.7, o.s) },
  Nuvens: {
    limiar: (x, y, o) =>
      suave(x / o.e, y / o.e, o.s) +
      0.5 * suave((x / o.e) * 2.1, (y / o.e) * 2.1, o.s + 1) +
      0.25 * suave((x / o.e) * 4.3, (y / o.e) * 4.3, o.s + 2),
  },
  Estrelas: {
    limiar(x, y, o) {
      const a = Math.abs(frac(x / o.e / 1.4) - 0.5),
        b = Math.abs(frac(y / o.e / 1.4) - 0.5);
      return Math.sqrt(a) + Math.sqrt(b);
    },
  },
  'Impressora matricial': {
    limiar(x, y, o) {
      const e = Math.max(2, o.e / 3),
        l = Math.floor(y / e / 4);
      return (
        Math.hypot(frac(x / e) - 0.5, frac(y / e) - 0.5) +
        (mod(Math.floor(y / e), 4) === 3 ? 0.35 : 0) +
        rnd(l, Math.floor(x / e), 2) * 0.16
      );
    },
  },
  'Código de barras': { limiar: (x, y, o) => suave(x / Math.max(1, o.e / 5), Math.floor(y / o.e / 5) * 9.7, o.s) + 0.06 * rnd(x, y, 1) },
  'Curvas de nível': { direto: (x, y, o, v) => tri(v * (3 + o.f * 14)) * 0.7 + 0.15 },
  Labirinto: { labirinto: true },
};
export const FAMILIAS = {
  'Difusão de erro': DIFUSAO,
  Ordenado: ORDENADO,
  Padrões: PADROES,
  Modulação: MODULACAO,
  Falhas: FALHAS,
  Especiais: ESPECIAIS,
};
export const ALGORITMOS = Object.assign({}, ...Object.values(FAMILIAS));
const difunde = a => a.nucleo || a.hilbert || a.pontos;
export const ehDifusao = alg => !!difunde(ALGORITMOS[alg]);
/** Quais ajustes do desenho fazem diferença em cada algoritmo. */
const fonteDe = a => [a.limiar, a.direto, a.soma, a.antes, a.campo, a.ganho].map(String).join();
const usa = re => alg => re.test(fonteDe(ALGORITMOS[alg]));
export const usaTamanho = alg => alg === 'Labirinto' || !!ALGORITMOS[alg].soma || usa(/o\.e\b/)(alg);
export const usaForca = alg => !!ALGORITMOS[alg].soma || usa(/o\.f\b/)(alg);
export const usaSemente = alg => alg === 'Labirinto' || usa(/o\.s\b/)(alg);
export const usaAngulo = alg =>
  alg in PADROES || ['Ponto agrupado', 'Linhas moduladas', 'Trama modulada', 'Gravura', 'Amplitude pela luz'].includes(alg);

/** Curva de Hilbert cobrindo w × h: índices na ordem do caminho. */
let caminho;
function hilbert(w, h) {
  if (caminho?.w === w && caminho.h === h) return caminho.L;
  let n = 1;
  while (n < Math.max(w, h)) n *= 2;
  const L = new Uint32Array(w * h);
  let k = 0;
  const anda = (x, y, ax, ay, bx, by, m) => {
    if (m === 1) {
      if (x < w && y < h) L[k++] = y * w + x;
      return;
    }
    const q = m / 2;
    // pula os quadrantes que ficam inteiros fora da imagem
    if (Math.min(x, x + (ax + bx) * (m - 1)) >= w || Math.min(y, y + (ay + by) * (m - 1)) >= h) return;
    anda(x, y, bx, by, ax, ay, q);
    anda(x + ax * q, y + ay * q, ax, ay, bx, by, q);
    anda(x + ax * q + bx * q, y + ay * q + by * q, ax, ay, bx, by, q);
    anda(x + ax * (q - 1) + bx * (m - 1), y + ay * (q - 1) + by * (m - 1), -bx, -by, -ax, -ay, q);
  };
  anda(0, 0, 1, 0, 0, 1, n);
  caminho = { w, h, L: L.subarray(0, k) };
  return caminho.L;
}

/** Campo de limiar de 0 a 1. Padrões são equalizados para que 30% de luz acenda 30% dos pontos. */
let guardado;
function campo(alg, w, h, o, g) {
  const a = ALGORITMOS[alg],
    t = new Float32Array(w * h);
  if (a.campo) return a.campo(g, w, h, o);
  const fixo = !a.direto,
    chave = fixo && [alg, w, h, o.e, o.ang, o.s, o.f, o.nivel].join();
  if (fixo && guardado?.chave === chave) return guardado.t;
  if (a.bayer) {
    const m = bayer(o.nivel),
      z = m.length,
      k = z * z;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) t[y * w + x] = (m[y % z][x % z] + 0.5) / k;
  } else if (a.direto) {
    const gira = o.ang && usaAngulo(alg),
      c = Math.cos(o.ang),
      s = Math.sin(o.ang);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) t[y * w + x] = a.direto(gira ? x * c + y * s : x, gira ? y * c - x * s : y, o, g[y * w + x]);
    return t;
  } else {
    const c = Math.cos(o.ang),
      s = Math.sin(o.ang);
    let lo = Infinity,
      hi = -Infinity;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const X = x - o.cx,
          Y = y - o.cy,
          v = a.limiar(X * c + Y * s + o.cx, Y * c - X * s + o.cy, o);
        t[y * w + x] = v;
        if (v < lo) lo = v;
        if (v > hi) hi = v;
      }
    const B = 2048,
      n = new Uint32Array(B + 1),
      k = (B - 1) / (hi - lo || 1);
    for (const v of t) n[((v - lo) * k) | 0]++;
    let soma = 0;
    const q = new Float32Array(B);
    for (let i = 0; i < B; i++) {
      q[i] = (soma + n[i] / 2) / t.length;
      soma += n[i];
    }
    for (let i = 0; i < t.length; i++) t[i] = Math.min(0.998, Math.max(0.002, q[((t[i] - lo) * k) | 0]));
  }
  if (fixo) guardado = { chave, t };
  return t;
}
/** Média em caixa separável, repetindo a borda. */
function caixa(g, w, h, r) {
  const t = new Float32Array(w * h),
    s = new Float32Array(w * h),
    n = 2 * r + 1;
  const passa = (a, b, N, M, p, P) => {
    for (let j = 0; j < M; j++) {
      let q = 0;
      for (let i = -r; i <= r; i++) q += a[j * P + Math.min(N - 1, Math.max(0, i)) * p];
      for (let i = 0; i < N; i++) {
        b[j * P + i * p] = q / n;
        q += a[j * P + Math.min(N - 1, i + r + 1) * p] - a[j * P + Math.max(0, i - r) * p];
      }
    }
  };
  passa(g, t, w, h, 1, w);
  passa(t, s, h, w, w, 1);
  return s;
}
/** Manchas que se organizam sozinhas em curvas, guiadas pela luz. */
function labirinto(g, w, h, o) {
  const r1 = Math.max(1, Math.round(o.e / 6)),
    r2 = Math.max(r1 + 1, Math.round(o.e / 2.6));
  let v = Float32Array.from(g, (x, i) => x + (rnd(i, 1, o.s) - 0.5) * 0.8);
  for (let k = 0; k < 9; k++) {
    const a = caixa(caixa(v, w, h, r1), w, h, r1),
      b = caixa(caixa(v, w, h, r2), w, h, r2);
    for (let i = 0; i < v.length; i++) v[i] = Math.min(1, Math.max(0, 0.5 + (a[i] - b[i]) * 7 + (g[i] - 0.5) * 1.5));
  }
  return v;
}

/**
 * Núcleo comum. `valor` traz C canais intercalados (0..1), `escolhe(i)` decide a cor do ponto i a partir de `v`
 * e devolve em `v` a cor escolhida. Serve tanto para um canal em tons quanto para uma paleta em RGB.
 */
function espalhar(g, w, h, C, a, o, escolhe) {
  const v = new Float32Array(C),
    d = new Float32Array(C);
  const ponto = i => {
    for (let c = 0; c < C; c++) v[c] = d[c] = g[i * C + c];
    escolhe(i, v);
    for (let c = 0; c < C; c++) d[c] -= v[c];
  };
  if (a.hilbert) {
    // o erro anda por um caminho só, com memória dos últimos 16 pontos
    const n = 16,
      R = 1 / 16,
      pesos = Array.from({ length: n }, (_, i) => Math.exp((Math.log(R) * i) / (n - 1))),
      S = pesos.reduce((x, y) => x + y),
      fila = new Float32Array(n * C);
    let k = 0;
    for (const i of hilbert(w, h)) {
      for (let c = 0; c < C; c++) {
        let e = 0;
        for (let j = 0; j < n; j++) e += fila[((k - 1 - j + n * 2) % n) * C + c] * pesos[j];
        g[i * C + c] += e / S;
      }
      ponto(i);
      for (let c = 0; c < C; c++) fila[k * C + c] = d[c];
      k = (k + 1) % n;
    }
    return;
  }
  if (a.pontos) {
    const pos = [];
    KNUTH.forEach((k, i) => (pos[k] = i));
    for (let k = 0; k < 64; k++) {
      const X = pos[k] % 8,
        Y = pos[k] >> 3;
      for (let y = Y; y < h; y += 8)
        for (let x = X; x < w; x += 8) {
          const i = y * w + x;
          ponto(i);
          let soma = 0;
          const viz = [];
          for (let b = -1; b < 2; b++)
            for (let q = -1; q < 2; q++) {
              const A = x + q,
                B = y + b;
              if ((!q && !b) || A < 0 || B < 0 || A >= w || B >= h || KNUTH[(B & 7) * 8 + (A & 7)] <= k) continue;
              const z = q && b ? 1 : 2;
              viz.push([B * w + A, z]);
              soma += z;
            }
          for (const [j, z] of viz) for (let c = 0; c < C; c++) g[j * C + c] += (d[c] * z) / soma;
        }
    }
    return;
  }
  const [div, nu] = a.nucleo,
    gan = (a.ganho?.(o) ?? 1) / div;
  for (let y = 0; y < h; y++) {
    const volta = o.serp && y & 1;
    for (let j = 0; j < w; j++) {
      const x = volta ? w - 1 - j : j,
        i = y * w + x;
      if (a.limita) for (let c = 0; c < C; c++) g[i * C + c] = Math.min(1.6, Math.max(-0.6, g[i * C + c]));
      ponto(i);
      for (const [dx, dy, k] of nu) {
        const X = volta ? x - dx : x + dx,
          Y = y + dy;
        if (X >= 0 && X < w && Y < h) for (let c = 0; c < C; c++) g[(Y * w + X) * C + c] += d[c] * gan * k;
      }
    }
  }
}
const ajeitar = (g, w, h, C, a, o) => {
  if (!a.antes) return g;
  if (C === 1) return a.antes(g, w, h, o);
  const r = new Float32Array(g.length);
  for (let c = 0; c < C; c++) {
    const u = new Float32Array(w * h);
    for (let i = 0; i < u.length; i++) u[i] = g[i * C + c];
    a.antes(u, w, h, o).forEach((v, i) => (r[i * C + c] = v));
  }
  return r;
};
const opcoesDe = (o, w, h) => ({ e: 8, f: 0.5, s: 1, ang: 0, nivel: 3, cx: w / 2, cy: h / 2, ...o });
/** Um canal (0..1) em n tons. Devolve bytes. Altera g. */
export function emTons(g, w, h, alg, n, op = {}) {
  const a = ALGORITMOS[alg],
    o = opcoesDe(op, w, h),
    q = n - 1,
    s = new Uint8Array(w * h);
  g = ajeitar(g, w, h, 1, a, o);
  if (difunde(a)) {
    espalhar(g, w, h, 1, a, o, (i, v) => {
      const m = a.soma ? a.soma(i % w, (i / w) | 0, o) * 0.5 * o.f : 0;
      v[0] = Math.min(q, Math.max(0, Math.round((v[0] + m / q) * q))) / q;
      s[i] = v[0] * 255;
    });
    return s;
  }
  if (a.labirinto) g = labirinto(g, w, h, o);
  const t = a.labirinto ? null : campo(alg, w, h, o, g);
  for (let i = 0; i < s.length; i++) {
    const v = a.absoluto ? (t[i] > 0 ? 1 : 0) * q : g[i] * q + (t ? t[i] : 0.5);
    s[i] = (Math.min(q, Math.max(0, Math.floor(v))) / q) * 255;
  }
  return s;
}
/** RGB intercalado (0..1) em uma paleta (0..1). Devolve o número da cor de cada ponto. Altera g. */
export function emPaleta(g, w, h, alg, pal, op = {}) {
  const a = ALGORITMOS[alg],
    o = opcoesDe(op, w, h),
    N = pal.length,
    s = new Uint8Array(w * h);
  const perto = (r, v, b) => {
    let m = 1e9,
      k = 0;
    for (let i = 0; i < N; i++) {
      const c = pal[i],
        x = r - c[0],
        y = v - c[1],
        z = b - c[2],
        d = x * x * 0.3 + y * y * 0.59 + z * z * 0.11 + (x * x + y * y + z * z) * 0.12;
      if (d < m) {
        m = d;
        k = i;
      }
    }
    return k;
  };
  g = ajeitar(g, w, h, 3, a, o);
  if (difunde(a)) {
    espalhar(g, w, h, 3, a, { ...o }, (i, v) => {
      const m = a.soma ? a.soma(i % w, (i / w) | 0, o) * 0.35 * o.f : 0,
        k = perto(v[0] + m, v[1] + m, v[2] + m);
      s[i] = k;
      v.set(pal[k]);
    });
    return s;
  }
  // nos padrões, o limiar empurra a cor para a vizinha, tanto mais quanto menos cores houver
  const passo = Math.min(1, 1.1 / Math.cbrt(N)),
    L = new Float32Array(w * h);
  for (let i = 0; i < L.length; i++) L[i] = g[i * 3] * 0.299 + g[i * 3 + 1] * 0.587 + g[i * 3 + 2] * 0.114;
  const t = a.labirinto ? labirinto(L, w, h, o) : campo(alg, w, h, o, L);
  for (let i = 0; i < L.length; i++) {
    const m = ((a.absoluto ? (t[i] > 0 ? 1 : 0) : t[i]) - 0.5) * passo;
    s[i] = perto(g[i * 3] + m, g[i * 3 + 1] + m, g[i * 3 + 2] + m);
  }
  return s;
}
/** Cores mais presentes em uma amostra RGBA, da mais escura para a mais clara. */
export function coresDe(b, n) {
  const P = [];
  for (let i = 0; i < b.length; i += 4) if (b[i + 3] > 127) P.push([b[i] / 255, b[i + 1] / 255, b[i + 2] / 255]);
  if (!P.length)
    return [
      [0, 0, 0],
      [1, 1, 1],
    ];
  // parte de cores bem afastadas entre si, para os detalhes coloridos também entrarem
  const dist = (a, c) => (a[0] - c[0]) ** 2 + (a[1] - c[1]) ** 2 + (a[2] - c[2]) ** 2,
    luz = c => c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114,
    S = [P.reduce((a, c) => (luz(c) < luz(a) ? c : a))],
    D = P.map(c => dist(c, S[0]));
  while (S.length < n) {
    const k = D.reduce((m, d, i) => (d > D[m] ? i : m), 0);
    if (D[k] < 1e-6) break;
    S.push(P[k]);
    P.forEach((c, i) => (D[i] = Math.min(D[i], dist(c, P[k]))));
  }
  let C = S;
  for (let r = 0; r < 10; r++) {
    const A = C.map(() => [0, 0, 0, 0]);
    for (const c of P) {
      let m = 9,
        k = 0;
      C.forEach((q, i) => {
        const d = dist(c, q);
        if (d < m) {
          m = d;
          k = i;
        }
      });
      A[k][0] += c[0];
      A[k][1] += c[1];
      A[k][2] += c[2];
      A[k][3]++;
    }
    C = A.map((q, i) => (q[3] ? [q[0] / q[3], q[1] / q[3], q[2] / q[3]] : C[i]));
  }
  return C.sort((a, c) => luz(a) - luz(c));
}
