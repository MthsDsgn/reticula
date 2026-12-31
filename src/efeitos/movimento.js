import { faixa, opcoes, chave, cor, semente, texto, grupo, fase } from '../motor/contexto.js';
import { aplicarSub } from './subfiltros.js';
import { BAS, FIL, marca, ligar, rng } from './rastreio.js';
// Rastreio com identidade: em vídeo cada região é seguida de um quadro ao outro; em foto a animação é calculada só a partir do instante, então o ciclo fecha.
const GRADE = 160,
  ESTILOS = [...BAS, 'Brilho', 'Fundo', 'Preenchido'],
  memoria = new WeakMap();
const h1 = (a, b = 0) => {
  let s = Math.imul((a * 374761393 + b * 668265263) | 0, 1274126177);
  s = Math.imul(s ^ (s >>> 13), 1274126177);
  return ((s ^ (s >>> 16)) >>> 0) / 4294967296;
};
const okl = (r, g, b) => {
  const L = v => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  r = L(r);
  g = L(g);
  b = L(b);
  const l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0514 * b),
    m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b),
    s = Math.cbrt(0.0883 * r + 0.2817 * g + 0.63 * b);
  return [0.2105 * l + 0.7936 * m - 0.0041 * s, 1.978 * l - 2.4286 * m + 0.4506 * s, 0.0259 * l + 0.7828 * m - 0.8087 * s];
};
/** Mapa do que deve ser rastreado (1 = sim). ant = brilho de um instante anterior, só no modo Movimento em vídeo. */
export function mapa(px, w, h, p, ant) {
  const n = w * h,
    L = new Float32Array(n),
    M = new Uint8Array(n);
  for (let i = 0; i < n; i++) L[i] = px[i * 4] * 0.299 + px[i * 4 + 1] * 0.587 + px[i * 4 + 2] * 0.114;
  if (p.detec === 'Brilho') {
    let lim = p.limiar;
    if (p.auto) {
      const H = new Uint32Array(256);
      for (let i = 0; i < n; i++) H[L[i] | 0]++;
      let s = 0,
        k = p.inverter ? 0 : 255;
      const alvo = n * 0.2;
      while (k > 0 - !p.inverter && k < 256 && (s += H[k]) < alvo) k += p.inverter ? 1 : -1;
      lim = p.inverter ? Math.min(k + 1, 120) : Math.max(k, 112);
    }
    for (let i = 0; i < n; i++) M[i] = L[i] >= lim !== p.inverter && px[i * 4 + 3] > 20;
  } else if (p.detec === 'Cor') {
    const c = p.corAlvo,
      A = okl(parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)),
      T = (p.tol / 100) * 0.62;
    for (let i = 0; i < n; i++) {
      const q = okl(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]);
      M[i] = Math.hypot((q[0] - A[0]) * 0.75, (q[1] - A[1]) * 1.9, (q[2] - A[2]) * 1.9) <= T;
    }
  } else {
    const lim = 5 + (100 - p.sens) ** 1.25 * 0.32;
    if (ant) for (let i = 0; i < n; i++) M[i] = Math.abs(L[i] - ant[i]) > lim;
    else if (ant === undefined) {
      const d = Math.max(1, Math.round((p.intervalo / 70) * 2));
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const i = y * w + x,
            a = Math.min(w - 1, x + d),
            b = Math.min(h - 1, y + (d >> 1));
          M[i] = Math.abs(L[i] - L[b * w + a]) > lim * 2.2;
        }
    }
  }
  if (p.detec !== 'Brilho' && p.unir > 0) fechar(M, w, h, p.unir);
  return { M, L };
}
/** Une pedaços vizinhos: expande e depois recolhe o mapa em r células. */
function fechar(M, w, h, r) {
  const passa = v => {
    for (const [dx, a, b] of [
      [1, w, h],
      [0, w, h],
    ]) {
      const F = M.slice();
      for (let y = 0; y < b; y++)
        for (let x = 0; x < a; x++) {
          const i = y * w + x;
          if (F[i] === v) continue;
          for (let k = 1; k <= r; k++) {
            const p = dx ? x - k : y - k,
              q = dx ? x + k : y + k,
              l = dx ? w : h,
              s = dx ? 1 : w;
            if ((p >= 0 && F[i - k * s] === v) || (q < l && F[i + k * s] === v)) {
              M[i] = v;
              break;
            }
          }
        }
    }
  };
  passa(1);
  passa(0);
}
/** Encontra os alvos: cada mancha vira um ou mais quadros, centrados nas partes mais cheias dela. Coordenadas de 0 a 1. */
function alvos({ M, L }, w, h, p, lado) {
  const n = w * h,
    R = new Int32Array(n).fill(-1),
    pilha = new Int32Array(n),
    cs = [],
    minA = p.controle === 'Por tamanho' ? p.minArea : 10;
  for (let s = 0; s < n; s++) {
    if (!M[s] || R[s] >= 0) continue;
    const id = cs.length,
      c = { a: 0, x0: w, y0: h, x1: 0, y1: 0 };
    let t = 0;
    pilha[t++] = s;
    R[s] = id;
    while (t) {
      const i = pilha[--t],
        x = i % w,
        y = (i / w) | 0;
      c.a++;
      if (x < c.x0) c.x0 = x;
      if (x > c.x1) c.x1 = x;
      if (y < c.y0) c.y0 = y;
      if (y > c.y1) c.y1 = y;
      for (let b = -1; b < 2; b++)
        for (let a = -1; a < 2; a++) {
          const X = x + a,
            Y = y + b,
            j = Y * w + X;
          if (X >= 0 && Y >= 0 && X < w && Y < h && M[j] && R[j] < 0) {
            R[j] = id;
            pilha[t++] = j;
          }
        }
    }
    cs.push(c);
  }
  if (p.unico) {
    let m = null;
    for (const c of cs) if (c.a >= minA && (!m || c.a > m.a)) m = c;
    if (!m) return [];
    let a = Math.min(lado, m.x1 - m.x0 + 3),
      b = Math.min(lado, m.y1 - m.y0 + 3);
    if (p.forma !== 'Retângulo') a = b = Math.max(a, b);
    return [{ x: (m.x0 + m.x1 + 1) / 2 / w, y: (m.y0 + m.y1 + 1) / 2 / h, w: a / w, h: b / h }];
  }
  const D = new Float32Array(n),
    g = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : D[y * w + x]); // distância até a borda da mancha
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      D[i] = M[i] && cs[R[i]].a >= minA ? Math.min(g(x - 1, y) + 1, g(x, y - 1) + 1, g(x - 1, y - 1) + 1.41, g(x + 1, y - 1) + 1.41) : 0;
    }
  for (let y = h - 1; y >= 0; y--)
    for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x;
      if (D[i]) D[i] = Math.min(D[i], g(x + 1, y) + 1, g(x, y + 1) + 1, g(x + 1, y + 1) + 1.41, g(x - 1, y + 1) + 1.41);
    }
  const S = new Float32Array(n),
    ordem = [];
  for (let i = 0; i < n; i++)
    if (D[i] > 0.9) {
      const v = L[i] / 255;
      S[i] = Math.min(D[i], lado * 0.5) * (p.detec === 'Brilho' ? 0.45 + 0.9 * (p.inverter ? 1 - v : v) : 1);
      ordem.push(i);
    }
  ordem.sort((a, b) => S[b] - S[a]);
  const max = p.controle === 'Por contagem' ? p.maxN : 60,
    out = [],
    usado = new Uint8Array(cs.length);
  for (const i of ordem) {
    if (out.length >= max) break;
    const x = i % w,
      y = (i / w) | 0,
      c = cs[R[i]],
      cw = c.x1 - c.x0 + 1,
      ch = c.y1 - c.y0 + 1,
      peq = Math.max(cw, ch) <= lado;
    if (peq && usado[R[i]]) continue;
    let q;
    if (peq) {
      q = { cx: (c.x0 + c.x1 + 1) / 2, cy: (c.y0 + c.y1 + 1) / 2, w: cw, h: ch };
    } else {
      const l = Math.min(lado, Math.max(lado * 0.5, D[i] * 3.4 + 2));
      q = { cx: x + 0.5, cy: y + 0.5, w: l, h: l };
      if (p.forma === 'Retângulo') {
        let x0 = x,
          x1 = x,
          y0 = y,
          y1 = y;
        const r = lado / 2;
        while (x - x0 < r && x0 > 0 && M[y * w + x0 - 1]) x0--;
        while (x1 - x < r && x1 < w - 1 && M[y * w + x1 + 1]) x1++;
        while (y - y0 < r && y0 > 0 && M[(y0 - 1) * w + x]) y0--;
        while (y1 - y < r && y1 < h - 1 && M[(y1 + 1) * w + x]) y1++;
        q = { cx: (x0 + x1 + 1) / 2, cy: (y0 + y1 + 1) / 2, w: x1 - x0 + 1, h: y1 - y0 + 1 };
      }
    }
    if (
      out.some(o => Math.hypot(o.cx - q.cx, o.cy - q.cy) < Math.max(3, ((Math.max(o.w, o.h) + Math.max(q.w, q.h)) * 0.5 * p.espaco) / 100))
    )
      continue;
    usado[R[i]] = 1;
    if (p.forma !== 'Retângulo') q.w = q.h = Math.max(q.w, q.h);
    out.push(q);
  }
  return out.map(q => ({ x: q.cx / w, y: q.cy / h, w: q.w / w, h: q.h / h }));
}
/** Segue as regiões no tempo: casa cada uma com a mais próxima, desliza a posição e faz surgir e sumir com suavidade. */
function seguir(E, novos, dt, p, raio, asp) {
  const comeca = !E.faixas.length && E.passos < 3,
    pega = dt > 0 ? 1 - Math.exp(-dt / Math.max(0.001, (p.suavizar / 100) ** 2 * 0.42)) : 1,
    livres = new Set(novos),
    pares = [];
  for (const f of E.faixas) {
    f.vivo = false;
    for (const q of livres) {
      const d = Math.hypot(q.x - f.x, (q.y - f.y) * asp);
      if (d < raio) pares.push([d, f, q]);
    }
  }
  pares.sort((a, b) => a[0] - b[0]);
  for (const [, f, q] of pares) {
    if (f.vivo || !livres.has(q)) continue;
    f.vivo = true;
    livres.delete(q);
    for (const k of ['x', 'y', 'w', 'h']) f[k] += (q[k] - f[k]) * pega;
  }
  for (const q of livres) E.faixas.push({ ...q, id: ++E.prox, al: dt > 0 && !comeca ? 0 : 1, vivo: true });
  const v = dt > 0 ? dt / 0.16 : 1;
  for (const f of E.faixas) f.al = Math.min(1, Math.max(0, f.al + (f.vivo ? v : -v)));
  E.faixas = E.faixas.filter(f => f.al > 0 || f.vivo);
}
const rampa = (a, b, x) => {
  x = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
const onda = (x, o) => fase(x, o.t, o) - Math.floor(fase(x, o.t, o));
/** Foto: os alvos ficam fixos e a animação faz cada um surgir, sumir, respirar e deslizar em ritmo próprio. */
function vidaFoto(L, p, o, u, W, H) {
  const k = p.vida / 100,
    dois = Math.PI * 2;
  return L.map((q, i) => {
    const id = i + 1,
      a = h1(id, 7) * dois,
      ph = onda(p.vel * (0.55 + h1(id, 3)), o),
      c = 0.25 + 0.5 * h1(id, 5),
      some = 1 - rampa(0.3, 1, k * 1.25) * rampa(0.2, 0.1, Math.abs(ph - c)),
      s = k * 15 * u;
    return {
      ...q,
      id,
      al: o.t > 0 ? some : 1,
      x: q.x + ((Math.sin(ph * dois + a) - Math.sin(a)) * s) / W,
      y: q.y + ((Math.cos(ph * dois + a * 1.7) - Math.cos(a * 1.7)) * s) / H,
      w: q.w * (1 + 0.16 * k * Math.sin(ph * dois)),
      h: q.h * (1 + 0.16 * k * Math.sin(ph * dois)),
    };
  }).filter(q => q.al > 0.02);
}
export default {
  id: 'movimento',
  nome: 'Rastreio de movimento',
  ref: 'BabyTrack',
  cat: 'Gráfico',
  desc: 'Segue regiões por brilho, cor ou movimento, com quadros, linhas e dados que acompanham a cena. Funciona em vídeo e em foto.',
  params: [
    opcoes('detec', 'Detectar por', ['Brilho', 'Cor', 'Movimento'], 'Brilho'),
    chave('auto', 'Limiar automático', true, p => p.detec === 'Brilho'),
    faixa('limiar', 'Limiar de brilho', 0, 255, 1, 128, '', p => p.detec === 'Brilho' && !p.auto),
    chave('inverter', 'Preferir áreas escuras', false, p => p.detec === 'Brilho'),
    { ...cor('corAlvo', 'Cor procurada', '#e5ba30', p => p.detec === 'Cor'), pegar: true },
    faixa('tol', 'Tolerância da cor', 0, 100, 1, 14, '%', p => p.detec === 'Cor'),
    faixa('sens', 'Sensibilidade', 0, 100, 1, 70, '%', p => p.detec === 'Movimento'),
    faixa('intervalo', 'Intervalo comparado', 20, 160, 10, 70, ' ms', p => p.detec === 'Movimento'),
    faixa('unir', 'Unir pedaços próximos', 0, 12, 1, 2, '', p => p.detec !== 'Brilho'),
    chave('original', 'Ler a imagem original', true),
    chave('mascara', 'Mostrar o que foi detectado', false),
    grupo('Regiões'),
    chave('unico', 'Seguir um alvo só', false),
    { ...faixa('suavizar', 'Suavização', 0, 100, 1, 65, '%'), soVideo: true },
    opcoes('controle', 'Quantidade', ['Por tamanho', 'Por contagem'], 'Por tamanho'),
    faixa('minArea', 'Ignorar menores que', 4, 512, 4, 28, '', p => p.controle === 'Por tamanho'),
    faixa('maxN', 'Máximo de regiões', 1, 80, 1, 10, '', p => p.controle === 'Por contagem'),
    faixa('limite', 'Tamanho máximo do quadro', 24, 400, 1, 120, ' px'),
    faixa('espaco', 'Distância entre quadros', 40, 300, 5, 105, '%'),
    chave('mesmo', 'Todos do mesmo tamanho', false),
    chave('tamAle', 'Tamanhos aleatórios', false),
    grupo('Marcação'),
    opcoes('forma', 'Forma', ['Quadrado', 'Círculo', 'Retângulo'], 'Quadrado'),
    opcoes('estilo', 'Estilo', ESTILOS, 'Básico'),
    chave('estiloAle', 'Estilo aleatório em cada região', false),
    chave('fusao', 'Fundir quadros sobrepostos', false),
    opcoes('filtro', 'Filtro na região', FIL, 'Nenhum'),
    chave('foraF', 'Aplicar fora das regiões', false, p => p.filtro !== 'Nenhum'),
    grupo('Conexões'),
    faixa('taxa', 'Taxa de conexão', 0, 1, 0.05, 0.35),
    chave('hub', 'Ligar tudo ao centro', false),
    opcoes('linha', 'Linha', ['Reta', 'Curva', 'Sinuosa', 'Raio'], 'Reta'),
    chave('tracejado', 'Tracejada', false),
    faixa('traco', 'Tamanho do traço', 1, 30, 1, 8, ' px', p => p.tracejado),
    faixa('vao', 'Espaçamento', 1, 30, 1, 7, ' px', p => p.tracejado),
    faixa('esp', 'Espessura', 0.4, 8, 0.1, 1.3, ' px'),
    grupo('Texto e cor'),
    chave('sombra', 'Sombra de contraste', true),
    chave('texto', 'Mostrar texto', true),
    opcoes('pos', 'Posição do texto', ['Centro', 'Topo', 'Base'], 'Centro', p => p.texto),
    opcoes('conteudo', 'Conteúdo', ['Aleatório', 'Posição', 'Contagem', 'Personalizado'], 'Aleatório', p => p.texto),
    texto('frase', 'Seu texto', 'alvo', p => p.texto && p.conteudo === 'Personalizado'),
    faixa('fonte', 'Tamanho da fonte', 6, 60, 1, 12, ' px'),
    cor('cor', 'Cor', '#ffffff'),
    chave('separar', 'Separar cores', false),
    cor('corLinha', 'Conexões', '#ffd400', p => p.separar),
    cor('corTexto', 'Texto', '#7af0ff', p => p.separar),
    chave('louco', 'Cores aleatórias', false),
    semente(),
    grupo('Animação'),
    chave('piscar', 'Piscar', false),
    faixa('ritmo', 'Ritmo do piscar', 0.2, 6, 0.1, 1.6, '×', p => p.piscar),
    { ...faixa('vel', 'Velocidade na foto', 0, 2, 0.05, 0.4, '×'), soFoto: true },
    { ...faixa('vida', 'Vida na foto', 0, 100, 1, 55, '%', p => p.vel > 0), soFoto: true },
  ],
  modelos: [
    ['Laboratório', {}],
    [
      'Rede de luz',
      {
        forma: 'Círculo',
        estilo: 'Preenchido',
        limite: 24,
        mesmo: true,
        minArea: 4,
        espaco: 190,
        hub: true,
        taxa: 1,
        esp: 0.8,
        texto: false,
      },
    ],
    ['Visão de máquina', { estilo: 'Cantos', taxa: 0.5, tracejado: true, conteudo: 'Posição', pos: 'Topo', cor: '#7dff8a', fonte: 11 }],
    ['Contorno fundido', { fusao: true, taxa: 0, texto: false, esp: 2.4, limite: 150, minArea: 24, espaco: 65 }],
    ['Térmico', { filtro: 'Térmico', taxa: 0.4, limite: 170, conteudo: 'Contagem', maxN: 9, controle: 'Por contagem' }],
    ['Alvo único', { unico: true, estilo: 'Mira', limite: 400, taxa: 0, conteudo: 'Posição', pos: 'Topo' }],
    ['Movimento', { detec: 'Movimento', estilo: 'Etiqueta', taxa: 0.6, texto: false, minArea: 20, espaco: 120 }],
  ],
  anima: () => ({}),
  mexe: p => (p.vel > 0 && p.vida > 0) || p.piscar,
  /** Regiões no instante atual, com identidade (id) e opacidade (al). */
  regioes(ctx) {
    const { p, w: W, h: H, u } = ctx,
      f = GRADE / Math.max(W, H),
      w = Math.max(8, Math.round(W * f)),
      h = Math.max(8, Math.round(H * f)),
      lado = Math.max(3, p.limite * u * f),
      det = JSON.stringify([
        w,
        h,
        ...[
          'original',
          'detec',
          'auto',
          'limiar',
          'inverter',
          'corAlvo',
          'tol',
          'sens',
          'intervalo',
          'unir',
          'unico',
          'controle',
          'minArea',
          'maxN',
          'limite',
          'espaco',
          'forma',
        ].map(k => p[k]),
      ]),
      t = ctx.t || 0,
      ler = () => ctx.amostra(p.original && ctx.fonte ? ctx.fonte : ctx.src, w, h);
    let F, mp; // com efeitos por baixo, os alvos continuam vindo da imagem original
    if (!ctx.video) {
      mp = mapa(ler(), w, h, p);
      let A = alvos(mp, w, h, p, lado);
      if (!A.length && p.original) {
        mp = mapa(ctx.amostra(ctx.src, w, h), w, h, p);
        A = alvos(mp, w, h, p, lado);
      }
      F = p.mascara ? [] : vidaFoto(A, p, { t, dur: ctx.dur, fechar: ctx.fechar }, u, W, H);
    } else {
      let E = memoria.get(ctx.camada);
      if (!E || E.fonte !== ctx.fonte || E.w !== w || E.h !== h)
        memoria.set(ctx.camada, (E = { fonte: ctx.fonte, w, h, t: -9, prox: 0, passos: 0, faixas: [], hist: [] }));
      if (E.t !== t || E.det !== det || !E.mp) {
        const mesmo = E.t === t && E.mp,
          px = mesmo && E.orig === p.original ? E.px : ler(),
          alvoT = p.intervalo / 1000,
          a = E.hist
            .filter(q => Math.abs(q.t - t) > 1e-3 && Math.abs(q.t - t) < 1)
            .sort((x, y) => Math.abs(Math.abs(x.t - t) - alvoT) - Math.abs(Math.abs(y.t - t) - alvoT))[0];
        mp = mapa(px, w, h, p, a ? a.L : null);
        const dt = t - E.t,
          segue = dt > 0 && dt < 0.6;
        if (!segue && !mesmo) {
          E.faixas = [];
          E.passos = 0;
        }
        E.passos++;
        if (mesmo) E.faixas = E.faixas.filter(q => q.vivo);
        seguir(E, alvos(mp, w, h, p, lado), segue ? dt : 0, p, p.unico ? 0.5 : Math.max(0.06, (lado / w) * 0.85), H / W);
        Object.assign(E, { t, det, mp, px, orig: p.original });
        E.hist = [...E.hist.filter(q => q.t !== t && Math.abs(q.t - t) < 1), { t, L: mp.L }].slice(-40);
      }
      mp = E.mp;
      F = E.faixas;
    }
    if (p.piscar)
      F = F.filter(q => {
        const o = { t, dur: ctx.dur, fechar: ctx.fechar },
          x = onda(p.ritmo * (0.5 + h1(q.id, 11)), o) + h1(q.id, 13);
        return x - Math.floor(x) > 0.34;
      });
    const L = p.limite * u,
      R = F.map(q => {
        let a = q.w * W,
          b = q.h * H;
        if (p.mesmo) a = b = L;
        if (p.tamAle) {
          const k = 0.35 + 1.05 * h1(q.id, 17 + p.semente);
          a *= k;
          b *= k;
        }
        const mn = 7 * u;
        a = Math.max(mn, Math.min(a, L * 1.2));
        b = Math.max(mn, Math.min(b, L * 1.2));
        return { id: q.id, al: q.al, mx: q.x * W, my: q.y * H, x: q.x * W - a / 2, y: q.y * H - b / 2, w: a, h: b };
      });
    return { R, mp, w, h };
  },
  render(ctx) {
    const { p, u, w: W, h: H } = ctx,
      { R, mp, w, h } = this.regioes(ctx);
    if (p.mascara) {
      const b = new Uint8Array(w * h * 4).fill(255);
      for (let i = 0; i < w * h; i++) b[i * 4] = b[i * 4 + 1] = b[i * 4 + 2] = mp.M[i] ? 255 : 0;
      return ctx.passe('uniform sampler2D K; void main(){ o=vec4(texture(K,uv).rgb,1.); }', { K: ctx.dados(b, w, h, 'rgba8') });
    }
    let base = ctx.src;
    const circ = p.forma === 'Círculo';
    if (p.filtro !== 'Nenhum') {
      const d = ctx.passe('void main(){ o=texture(T,uv); }'),
        C = q => [q.x / W, q.y / H, q.w / W, q.h / H];
      if (p.foraF) {
        aplicarSub(ctx, p.filtro, null, [0, 0, 1, 1], d, ctx.src);
        for (const q of R) if (q.al > 0.4) aplicarSub(ctx, 'Ampliar', { a: 1 }, C(q), d, ctx.src, circ);
      } else for (const q of R) if (q.al > 0.4) aplicarSub(ctx, p.filtro, null, C(q), d, ctx.src, circ);
      base = d;
    }
    const S = ctx.desenhar(x => pintar(x, W, H, R, p, u));
    return ctx.passe(
      `
        uniform sampler2D S0;
        void main() {
          vec4 b=texture(T,uv), s=texture(S0,uv);
          float a=s.a+b.a*(1.-s.a);
          o=vec4(a>0.?(s.rgb*s.a+b.rgb*b.a*(1.-s.a))/a:vec3(0.),a);
        }
      `,
      { T: base, S0: S },
    );
  },
};
function pintar(x, W, H, R, p, u) {
  const e = Math.max(0.5, p.esp * u),
    f = p.fonte * u,
    cl = p.separar ? p.corLinha : p.cor,
    ct = p.separar ? p.corTexto : p.cor,
    k = p.semente * 31,
    tinta = (q, c, n) => (p.louco ? `hsl(${h1(q.id, k + n) * 360} 90% 62%)` : c),
    centro = { mx: W / 2, my: H / 2 };
  x.lineWidth = e;
  x.lineJoin = 'miter';
  if (p.sombra) {
    x.shadowColor = 'rgba(0,0,0,.55)';
    x.shadowBlur = 3.2 * u;
  }
  x.setLineDash(p.tracejado ? [p.traco * u, p.vao * u] : []); // cada região decide sozinha se liga e com quem, para as linhas não trocarem a cada quadro
  for (const q of R) {
    if (h1(q.id, k + 1) >= p.taxa && p.taxa < 1) continue;
    let b = centro,
      al = 1;
    if (!p.hub) {
      const o = R.filter(z => z !== q)
        .map(z => [Math.hypot(z.mx - q.mx, z.my - q.my) * (0.55 + h1(q.id * 131 + z.id, k + 2)), z])
        .sort((a, c) => a[0] - c[0])[0];
      if (!o) continue;
      b = o[1];
      al = b.al;
    }
    x.globalAlpha = q.al * al * (p.hub ? 0.75 : 1);
    x.strokeStyle = tinta(q, cl, 3);
    ligar(x, q, b, p.linha, u, rng(q.id * 97 + k));
  }
  x.setLineDash([]);
  x.globalAlpha = 1;
  const tx = (s, X, Y, al = 'center', bl = 'middle', z = 1) => {
      x.font = `700 ${f * z}px "Segoe UI", Arial, sans-serif`;
      x.textAlign = al;
      x.textBaseline = bl;
      x.fillText(s, X, Y);
    },
    cir = p.forma === 'Círculo';
  if (p.fusao) {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const y = c.getContext('2d'),
      cam = d =>
        R.forEach(q => {
          y.globalAlpha = d ? 1 : q.al;
          y.beginPath();
          cir ? y.ellipse(q.mx, q.my, q.w / 2, q.h / 2, 0, 0, 7) : y.rect(q.x, q.y, q.w, q.h);
          d ? y.fill() : y.stroke();
        });
    y.lineWidth = e * 2;
    y.strokeStyle = p.louco ? tinta({ id: 1 }, p.cor, 0) : p.cor;
    cam(false);
    y.globalCompositeOperation = 'destination-out';
    cam(true);
    x.drawImage(c, 0, 0);
  }
  for (const q of R) {
    x.globalAlpha = q.al;
    const est = p.estiloAle ? ESTILOS[Math.floor(h1(q.id, k + 5) * ESTILOS.length)] : p.estilo;
    if (!p.fusao || (est !== 'Básico' && !p.estiloAle)) {
      x.save();
      if (p.fusao) {
        x.beginPath();
        cir ? x.ellipse(q.mx, q.my, q.w / 2 - e, q.h / 2 - e, 0, 0, 7) : x.rect(q.x + e, q.y + e, q.w - 2 * e, q.h - 2 * e);
        x.clip();
      }
      marca(x, q, est, { c: tinta(q, p.cor, 0), cir, e, f, u, r: rng(q.id * 53 + k), leve: true, tx, nome: `Objeto ${q.id}` });
      x.restore();
    }
    if (p.texto) {
      x.fillStyle = est === 'Preenchido' && p.pos === 'Centro' && !p.separar ? '#000' : tinta(q, ct, 4);
      const s =
        p.conteudo === 'Posição'
          ? `${Math.round(q.mx)}, ${Math.round(q.my)}`
          : p.conteudo === 'Contagem'
            ? String(q.id).padStart(2, '0')
            : p.conteudo === 'Personalizado'
              ? p.frase
              : (h1(q.id, k + 6) * 9.9999).toFixed(4);
      tx(s, q.mx, p.pos === 'Topo' ? q.y + f * 0.9 : p.pos === 'Base' ? q.y + q.h - f * 0.9 : q.my);
    }
  }
  x.globalAlpha = 1;
}
