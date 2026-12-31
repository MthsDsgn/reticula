import { faixa, opcoes, chave, cor, semente, texto, grupo, fase } from '../motor/contexto.js';
import { aplicarSub } from './subfiltros.js';
import { h1, FIL, ESTILOS, NOMES, pintar } from './marcas.js';
import { objetosEm, TIPOS } from '../ia/objetos.js';
import { plano, mapaMovimento, manchas } from './deteccao.js';
import { novoEstado, avancar, seguir } from './seguidor.js';
// Rastreio com identidade: em vídeo cada região é seguida de um quadro ao outro; em foto a animação é calculada só a partir do instante, então o ciclo fecha.
const GRADE = 160,
  GRADE_MOV = 224,
  memoria = new WeakMap();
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
/** Mapa do que deve ser rastreado por brilho ou cor (1 = sim). Em foto, 'Movimento' marca os contornos fortes. */
function mapa(px, w, h, p) {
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
    {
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
    const id = q.id % 1000 || i + 1,
      a = h1(id, 7) * dois,
      ph = onda(p.vel * (0.55 + h1(id, 3)), o),
      c = 0.25 + 0.5 * h1(id, 5),
      some = 1 - rampa(0.3, 1, k * 1.25) * rampa(0.2, 0.1, Math.abs(ph - c)),
      s = k * 15 * u;
    return {
      ...q,
      al: o.t > 0 ? some : 1,
      x: q.x + ((Math.sin(ph * dois + a) - Math.sin(a)) * s) / W,
      y: q.y + ((Math.cos(ph * dois + a * 1.7) - Math.cos(a * 1.7)) * s) / H,
      w: q.w * (1 + 0.16 * k * Math.sin(ph * dois)),
      h: q.h * (1 + 0.16 * k * Math.sin(ph * dois)),
    };
  }).filter(q => q.al > 0.02);
}
const usaObjetos = p => p.detec === 'Automático' || p.detec === 'Objetos',
  // no automático, o que não é objeto entra pelo movimento em vídeo e pelo brilho em foto
  porMovimento = (p, video) => p.detec === 'Movimento' || (p.detec === 'Automático' && !!video),
  porBrilho = (p, video) => p.detec === 'Brilho' || (p.detec === 'Automático' && !video),
  GUARDA = 1.05; // segundos de quadros anteriores mantidos na memória
/** Há quanto tempo estão os quadros com que o movimento é comparado, do mais próximo ao mais distante. */
const intervalos = p => [p.intervalo / 1000, Math.max(0.2, (p.intervalo / 1000) * 3.2), 0.5, 0.9];
const cruza = (a, b) => {
  const x = Math.min(a.x + a.w / 2, b.x + b.w / 2) - Math.max(a.x - a.w / 2, b.x - b.w / 2),
    y = Math.min(a.y + a.h / 2, b.y + b.h / 2) - Math.max(a.y - a.h / 2, b.y - b.h / 2);
  return x > 0 && y > 0 ? x * y : 0;
};
export default {
  id: 'movimento',
  nome: 'Rastreio de movimento',
  ref: 'BabyTrack',
  cat: 'Gráfico',
  desc: 'Reconhece pessoas e objetos e segue tudo o que se move, com quadros, linhas e dados que acompanham a cena. Também segue por brilho ou cor. Funciona em vídeo e em foto.',
  objetos: usaObjetos,
  /** Antes de mostrar um ponto qualquer do vídeo, a tela passa por estes instantes (segundos antes). */
  antes: p => (porMovimento(p, true) ? [0.9, 0.5, 0.3, 0.2, 0.1] : []),
  params: [
    opcoes('detec', 'Detectar por', ['Automático', 'Objetos', 'Movimento', 'Brilho', 'Cor'], 'Automático'),
    opcoes('tipos', 'Tipo de objeto', Object.keys(TIPOS), 'Tudo', usaObjetos),
    opcoes(
      'precisao',
      'Precisão',
      [
        ['Rápida', 'Rápida'],
        ['Alta', 'Alta (mais lenta)'],
      ],
      'Rápida',
      usaObjetos,
    ),
    faixa('certeza', 'Certeza mínima', 15, 90, 1, 45, '%', usaObjetos),
    chave('auto', 'Limiar automático', true, porBrilho),
    faixa('limiar', 'Limiar de brilho', 0, 255, 1, 128, '', (p, v) => porBrilho(p, v) && !p.auto),
    chave('inverter', 'Preferir áreas escuras', false, porBrilho),
    { ...cor('corAlvo', 'Cor procurada', '#e5ba30', p => p.detec === 'Cor'), pegar: true },
    faixa('tol', 'Tolerância da cor', 0, 100, 1, 14, '%', p => p.detec === 'Cor'),
    faixa('sens', 'Sensibilidade ao movimento', 0, 100, 1, 70, '%', porMovimento),
    faixa('intervalo', 'Intervalo comparado', 20, 160, 10, 70, ' ms', porMovimento),
    faixa('unir', 'Unir pedaços próximos', 0, 12, 1, 2, '', (p, v) => p.detec === 'Cor' || porMovimento(p, v)),
    chave('original', 'Ler a imagem original', true, p => p.detec !== 'Objetos'),
    chave('mascara', 'Mostrar o que foi detectado', false, p => p.detec !== 'Objetos'),
    grupo('Regiões'),
    chave('unico', 'Seguir um alvo só', false),
    { ...faixa('suavizar', 'Suavização', 0, 100, 1, 65, '%'), soVideo: true },
    opcoes('controle', 'Quantidade', ['Por tamanho', 'Por contagem'], 'Por tamanho'),
    faixa('minArea', 'Ignorar menores que', 4, 512, 4, 28, '', p => p.controle === 'Por tamanho'),
    faixa('maxN', 'Máximo de regiões', 1, 80, 1, 10, '', p => p.controle === 'Por contagem'),
    faixa('limite', 'Tamanho máximo do quadro', 24, 400, 1, 120, ' px', (p, v) => porBrilho(p, v) || p.detec === 'Cor' || p.mesmo),
    faixa('espaco', 'Distância entre quadros', 40, 300, 5, 105, '%', (p, v) => porBrilho(p, v) || p.detec === 'Cor'),
    chave('mesmo', 'Todos do mesmo tamanho', false),
    chave('tamAle', 'Tamanhos aleatórios', false),
    grupo('Marcação'),
    opcoes('forma', 'Forma', ['Automática', 'Quadrado', 'Círculo', 'Retângulo'], 'Automática'),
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
    opcoes(
      'nomes',
      'Nome das regiões',
      NOMES,
      'Objeto',
      p => (p.texto && p.conteudo === 'Nome') || p.estiloAle || ['Etiqueta', 'Rótulo'].includes(p.estilo),
    ),
    opcoes('pos', 'Posição do texto', ['Centro', 'Topo', 'Base'], 'Centro', p => p.texto),
    opcoes('conteudo', 'Conteúdo', ['Nome', 'Aleatório', 'Posição', 'Contagem', 'Personalizado'], 'Nome', p => p.texto),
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
    ['Automático', {}],
    ['Reconhecer objetos', { detec: 'Objetos', estilo: 'Etiqueta', taxa: 0, texto: false, esp: 2 }],
    ['Layers', { nomes: 'Layer', estilo: 'Etiqueta', texto: false, taxa: 0 }],
    ['Só o que se move', { detec: 'Movimento', estilo: 'Cantos', taxa: 0.6, conteudo: 'Contagem', pos: 'Topo' }],
    [
      'Vigilância',
      { detec: 'Objetos', tipos: 'Pessoas', estilo: 'Cantos', filtro: 'Tons de cinza', foraF: true, pos: 'Topo', cor: '#7dff8a' },
    ],
    ['Laboratório', { detec: 'Brilho' }],
    [
      'Rede de luz',
      {
        detec: 'Brilho',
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
    [
      'Visão de máquina',
      { detec: 'Brilho', estilo: 'Cantos', taxa: 0.5, tracejado: true, conteudo: 'Posição', pos: 'Topo', cor: '#7dff8a', fonte: 11 },
    ],
    ['Contorno fundido', { detec: 'Brilho', fusao: true, taxa: 0, texto: false, esp: 2.4, limite: 150, minArea: 24, espaco: 65 }],
    ['Térmico', { detec: 'Brilho', filtro: 'Térmico', taxa: 0.4, limite: 170, conteudo: 'Contagem', maxN: 9, controle: 'Por contagem' }],
    ['Alvo único', { unico: true, estilo: 'Mira', limite: 400, taxa: 0, conteudo: 'Posição', pos: 'Topo' }],
  ],
  anima: () => ({}),
  mexe: p => (p.vel > 0 && p.vida > 0) || p.piscar,
  /** Regiões no instante atual, com identidade (id) e opacidade (al). */
  regioes(ctx) {
    const { p, w: W, h: H, u } = ctx,
      t = ctx.t || 0,
      video = !!ctx.video,
      modo = p.detec !== 'Automático' ? p.detec : video ? 'Movimento' : 'Brilho',
      justo = modo === 'Movimento' && video,
      f = (justo ? GRADE_MOV : GRADE) / Math.max(W, H),
      w = Math.max(8, Math.round(W * f)),
      h = Math.max(8, Math.round(H * f)),
      lado = Math.max(3, p.limite * u * f),
      q = { ...p, detec: modo, forma: p.forma === 'Automática' ? (modo === 'Movimento' ? 'Retângulo' : 'Quadrado') : p.forma },
      ler = () => ctx.amostra(p.original && ctx.fonte ? ctx.fonte : ctx.src, w, h);
    let E = video && memoria.get(ctx.camada);
    if (video && (!E || E.fonte !== ctx.fonte)) memoria.set(ctx.camada, (E = novoEstado({ fonte: ctx.fonte, hist: [] })));

    const achadosIA = usaObjetos(p) ? objetosEm(ctx, p) : [],
      total = achadosIA.total || 0;
    let objetos = achadosIA.map(o => ({ ...o, justo: true }));
    if (p.unico && objetos.length) {
      const area = o => o.w * o.h * (0.3 + o.nota) * o.al,
        maior = objetos.reduce((a, b) => (area(b) > area(a) ? b : a));
      objetos = [(E && objetos.find(o => o.id === E.alvo && o.al > 0.5)) || maior];
      if (E) E.alvo = objetos[0].id;
    }

    let F = [],
      mp = null;
    if (modo !== 'Objetos' && !(p.unico && objetos.length && !p.mascara)) {
      if (!video) {
        mp = mapa(ler(), w, h, q);
        F = alvos(mp, w, h, q, lado);
        if (!F.length && p.original) {
          mp = mapa(ctx.amostra(ctx.src, w, h), w, h, q);
          F = alvos(mp, w, h, q, lado);
        }
        F = F.map((o, i) => ({ ...o, id: 1001 + i, n: total + 1 + i }));
        mp = { ...mp, w, h };
      } else {
        const chave = JSON.stringify(
          'original detec auto limiar inverter corAlvo tol sens intervalo unir unico controle minArea maxN limite espaco forma'
            .split(' ')
            .map(k => p[k]),
        );
        if (E.t !== t || E.chave !== chave) {
          const mesmo = E.t === t,
            dt = mesmo ? 0 : avancar(E, t),
            op = { suavizar: p.suavizar, asp: H / W };
          if (mesmo) E.faixas = [];
          let achados;
          if (justo) {
            const A = Object.assign(plano(ler(), w, h), { t }),
              perto = a =>
                E.hist
                  .filter(o => o.t < t - 1e-3 && o.w === w && o.h === h)
                  .sort((x, y) => Math.abs(t - x.t - a) - Math.abs(t - y.t - a))[0],
              refs = intervalos(p)
                .map(perto)
                .filter((o, i, L) => o && L.indexOf(o) === i),
              B = refs[0],
              r = mapaMovimento(A, refs, p.sens);
            if (p.unir) fechar(r.M, w, h, p.unir);
            E.mp = { M: r.M, w, h };
            const cs = manchas(r.M, w, h, p.controle === 'Por tamanho' ? p.minArea * 0.9 : 12, p.unir + 1, r.bordas)
              .filter(c => c.a < w * h * 0.7)
              .sort((a, b) => b.a - a.a)
              .slice(0, p.unico ? 1 : p.controle === 'Por contagem' ? p.maxN : 60);
            achados = cs.map(c => ({
              x: (c.x0 + c.x1 + 1) / 2 / w,
              y: (c.y0 + c.y1 + 1) / 2 / h,
              w: (c.x1 - c.x0 + 3) / w,
              h: (c.y1 - c.y0 + 3) / h,
            }));
            const T = r.T;
            Object.assign(op, { raio: p.unico ? 0.5 : 0.05, memoria: 0.6, firme: true });
            if (T && B) {
              const k = dt / (t - B.t);
              op.camera = (x, y) => {
                const X = x * w - w / 2,
                  Y = y * h - h / 2;
                return [(-((T.a - 1) * X - T.b * Y + T.tx) * k) / w, (-(T.b * X + (T.a - 1) * Y + T.ty) * k) / h];
              };
            }
            E.hist = [...E.hist.filter(o => o.t !== t && Math.abs(o.t - t) < GUARDA), A].slice(-60);
          } else {
            E.mp = { ...mapa(ler(), w, h, q), w, h };
            achados = alvos(E.mp, w, h, q, lado);
            Object.assign(op, { raio: p.unico ? 0.5 : Math.max(0.06, (lado / w) * 0.85), memoria: 0.12 });
          }
          seguir(E, achados, dt, op);
          E.chave = chave;
        }
        mp = E.mp;
        F = E.faixas
          .filter(o => o.al > 0.02)
          .map(o => ({ id: 1000 + o.id, n: total + o.id, al: o.al, x: o.x, y: o.y, w: o.w, h: o.h, justo }));
      }
    }
    // o que já foi reconhecido como objeto não é marcado de novo
    if (objetos.length)
      F = F.filter(a => {
        const area = a.w * a.h;
        return !objetos.some(o => {
          const x = cruza(o, a),
            ao = o.w * o.h;
          return video ? x > 0.35 * area || (x > 0.6 * ao && area < 4 * ao) : x > 0.5 * (area + ao - x);
        });
      });
    F = [...objetos, ...F];
    if (p.controle === 'Por contagem') F = F.slice(0, p.maxN);
    if (p.mascara && mp) F = [];
    else if (!video) F = vidaFoto(F, p, { t, dur: ctx.dur, fechar: ctx.fechar }, u, W, H);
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
        const teto = q.justo ? Infinity : L * 1.2;
        a = Math.max(mn, Math.min(a, teto));
        b = Math.max(mn, Math.min(b, teto));
        if (q.justo && (p.forma === 'Quadrado' || p.forma === 'Círculo')) a = b = Math.max(a, b);
        return { id: q.id, n: q.n, tipo: q.tipo, al: q.al, mx: q.x * W, my: q.y * H, x: q.x * W - a / 2, y: q.y * H - b / 2, w: a, h: b };
      });
    return { R, mp };
  },
  render(ctx) {
    const { p, u, w: W, h: H } = ctx,
      { R, mp } = this.regioes(ctx);
    if (p.mascara && mp) {
      const { w, h } = mp;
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
