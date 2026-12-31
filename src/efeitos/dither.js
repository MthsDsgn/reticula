import { faixa, opcoes, cor, chave } from '../motor/contexto.js';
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
const NUCLEOS = {
  'Floyd-Steinberg': [
    16,
    [
      [1, 0, 7],
      [-1, 1, 3],
      [0, 1, 5],
      [1, 1, 1],
    ],
  ],
  Atkinson: [
    8,
    [
      [1, 0, 1],
      [2, 0, 1],
      [-1, 1, 1],
      [0, 1, 1],
      [1, 1, 1],
      [0, 2, 1],
    ],
  ],
  Stucki: [
    42,
    [
      [1, 0, 8],
      [2, 0, 4],
      [-2, 1, 2],
      [-1, 1, 4],
      [0, 1, 8],
      [1, 1, 4],
      [2, 1, 2],
      [-2, 2, 1],
      [-1, 2, 2],
      [0, 2, 4],
      [1, 2, 2],
      [2, 2, 1],
    ],
  ],
};
/** Pontilha um canal (valores 0..1) para 'n' tons. */
function pontilhar(g, w, h, alg, n, nivel) {
  const q = n - 1,
    s = new Uint8Array(w * h);
  if (NUCLEOS[alg]) {
    const [div, nu] = NUCLEOS[alg];
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x,
          v = g[i],
          r = Math.min(q, Math.max(0, Math.round(v * q))) / q,
          e = (v - r) / div;
        s[i] = r * 255;
        if (e)
          for (const [dx, dy, k] of nu) {
            const X = x + dx,
              Y = y + dy;
            if (X >= 0 && X < w && Y < h) g[Y * w + X] += e * k;
          }
      }
  } else {
    let t;
    if (alg === 'Ruído azul') {
      const b = ruidoAzul();
      t = (x, y) => (b[(y & 63) * 64 + (x & 63)] + 0.5) / 256;
    } else {
      const m = bayer(nivel),
        z = m.length,
        k = z * z;
      t = (x, y) => (m[y % z][x % z] + 0.5) / k;
    }
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        s[i] = (Math.min(q, Math.max(0, Math.floor(g[i] * q + t(x, y)))) / q) * 255;
      }
  }
  return s;
}
const GRADE = `
  uniform float px;
  uniform vec2 org;
  void main() {
    o=vec4(0.);
    vec2 c=(floor(uv*R)+.5)*px/org;
    float l=log2(max(px/2.,1.));
    vec2 d=px*.25/org;
    o=(SL(c+d,l)+SL(c-d,l)+SL(c+vec2(d.x,-d.y),l)+SL(c+vec2(-d.x,d.y),l))*.25;
  }
`;
const PINTA = `
  uniform sampler2D D;
  uniform float px;
  void main() {
    vec4 d=texelFetch(D,ivec2(uv*R/px),0);
    if(p_original>.5) o=d;
    else if(p_transparente>.5) o=vec4(p_cor,d.r*d.a);
    else o=vec4(mix(p_cor2,p_cor,d.r),d.a);
  }
`;
export default {
  id: 'dither',
  nome: 'Pontilhado retrô',
  ref: 'Retroman',
  cat: 'Impressão',
  desc: 'Dithering de computadores antigos: Bayer, difusão de erro e ruído azul.',
  params: [
    opcoes('alg', 'Algoritmo', ['Bayer', 'Floyd-Steinberg', 'Atkinson', 'Stucki', 'Ruído azul'], 'Atkinson'),
    opcoes('nivel', 'Nível da matriz', ['L1', 'L2', 'L3', 'L4', 'L5'], 'L3', p => p.alg === 'Bayer'),
    faixa('tons', 'Quantidade de tons', 2, 8, 1, 2),
    opcoes('leitura', 'Leitura da luz', ['Canal vermelho', 'Luminosidade'], 'Canal vermelho', p => !p.original),
    faixa('brilho', 'Brilho', -12, 12, 0.5, 0),
    faixa('contraste', 'Contraste', -12, 12, 0.5, 0),
    faixa('tam', 'Tamanho do pixel', 1, 16, 0.5, 2),
    chave('original', 'Usar cores originais', false),
    cor('cor', 'Cor clara', '#ff6a00', p => !p.original),
    cor('cor2', 'Cor escura', '#000000', p => !p.original),
    chave('transparente', 'Fundo transparente', false, p => !p.original),
  ],
  modelos: [
    ['Laranja 1 bit', {}],
    ['Portátil', { cor: '#c4d3a0', cor2: '#1f3524', leitura: 'Luminosidade', alg: 'Bayer', nivel: 'L2', tons: 4, tam: 4 }],
    ['Xerox', { cor: '#f4f1e8', cor2: '#111111', leitura: 'Luminosidade', alg: 'Floyd-Steinberg', contraste: 3 }],
    ['Cores 3 bits', { original: true, tam: 4, alg: 'Bayer' }],
  ],
  render(ctx) {
    const { p } = ctx,
      px = Math.max(1, Math.round(p.tam * ctx.u)),
      gw = Math.ceil(ctx.w / px),
      gh = Math.ceil(ctx.h / px),
      T = gw * gh;
    const b = ctx.ler(ctx.passe(GRADE, { T: ctx.mips(), px, org: [ctx.w, ctx.h] }, { w: gw, h: gh, tipo: 'exato' }));
    const k = p.contraste >= 0 ? 1 + p.contraste / 6 : 1 + p.contraste / 16,
      bri = p.brilho / 30,
      n = +p.nivel.slice(1),
      aj = v => (v / 255 - 0.5) * k + 0.5 + bri,
      out = new Uint8Array(T * 4);
    const canal = (f, c) => {
      const g = new Float32Array(T);
      for (let i = 0; i < T; i++) g[i] = aj(f(i * 4));
      const s = pontilhar(g, gw, gh, p.alg, p.tons, n);
      for (let i = 0; i < T; i++) out[i * 4 + c] = s[i];
    };
    if (p.original) for (let c = 0; c < 3; c++) canal(i => b[i + c], c);
    else if (p.leitura === 'Canal vermelho') canal(i => b[i], 0);
    else canal(i => b[i] * 0.299 + b[i + 1] * 0.587 + b[i + 2] * 0.114, 0);
    for (let i = 3; i < T * 4; i += 4) out[i] = b[i];
    return ctx.passe(PINTA, { D: ctx.dados(out, gw, gh, 'rgba8'), px });
  },
};
