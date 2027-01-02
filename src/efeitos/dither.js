import { faixa, opcoes, cor, chave, gradiente, semente, grupo, fase, oculto } from '../motor/contexto.js';
import { hex } from '../motor/motor.js';
import { FAMILIAS, ALGORITMOS, ehDifusao, usaTamanho, usaForca, usaSemente, usaAngulo, emTons, emPaleta, coresDe } from './reticulas.js';
import { PALETAS } from './paletas.js';
const TAU = Math.PI * 2;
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
    vec2 q=uv*R/px;
    vec4 d=texelFetch(D,ivec2(q),0);
    if(p_cores>.5||p_original>.5) o=d;
    else if(p_transparente>.5) o=vec4(p_cor,d.r*d.a);
    else o=vec4(mix(p_cor2,p_cor,d.r),d.a);
    if(p_forma>.5||p_vao>0.) {
      vec2 l=fract(q)-.5, a=abs(l);
      float k=.5*(1.-p_vao/100.), s=p_forma<.5?max(a.x,a.y):p_forma<1.5?length(l):p_forma<2.5?(a.x+a.y)*.75:p_forma<3.5?max(a.x*.5,a.y*1.9):min(max(a.x,a.y*3.),max(a.x*3.,a.y));
      float c=clamp((k-s)*px+.5,0.,1.);
      vec3 f=p_cores>.5||p_original>.5?p_entre:p_cor2;
      o=p_transparente>.5&&p_cores<.5?vec4(o.rgb,o.a*c):vec4(mix(f,o.rgb,c),o.a);
    }
  }
`;
const alg = p => p.alg,
  duas = p => p.cores === 'Duas cores' && !p.original,
  paleta = p => p.cores === 'Paleta' && !p.original,
  daFoto = p => p.cores === 'Cores da imagem' && !p.original,
  AO_VIVO = p => p.tempo !== 'Parado';
/** Ruído no tempo: o que se soma à luz em cada ponto (-1 a 1), na volta `f`. */
const TEMPO = {
  Ruído: (x, y, f, o) => o.acaso(x, y, Math.floor(f * 12) % 12) * 2 - 1,
  'Ruído em linhas': (x, y, f, o) => o.acaso(0, y, Math.floor(f * 12) % 12) * 2 - 1,
  Ondas: (x, y, f, o) => Math.sin(((x + y * 0.4) / o.w) * 22 - f * TAU),
  'Ondas do centro': (x, y, f, o) => Math.sin((Math.hypot(x - o.w / 2, y - o.h / 2) / o.w) * 30 - f * TAU),
  Varredura: (x, y, f, o) => {
    const d = Math.abs(((((y / o.h - f) % 1) + 1.5) % 1) - 0.5);
    return Math.exp(-d * d * 220) * 1.6;
  },
  Pulsar: (x, y, f) => Math.sin(f * TAU),
  Piscar: (x, y, f) => ((f * 2) % 2 < 1 ? 0.5 : -0.5),
  'Linhas correndo': (x, y, f, o) => (((((y / o.h) * 14 - f) % 1) + 1) % 1) - 0.5,
  Espiral: (x, y, f, o) => Math.sin(Math.atan2(y - o.h / 2, x - o.w / 2) * 3 + (Math.hypot(x - o.w / 2, y - o.h / 2) / o.w) * 20 - f * TAU),
};
const daqui = new WeakMap();
/** Desenho de um pixel como caminho SVG, centrado em (0,0), com meia largura k. */
const MOLDE = {
  Quadrado: k => `m${-k} ${-k}h${2 * k}v${2 * k}h${-2 * k}z`,
  Círculo: k => `m${-k} 0a${k} ${k} 0 1 0 ${2 * k} 0a${k} ${k} 0 1 0 ${-2 * k} 0z`,
  Losango: k => `m0 ${-k * 1.333}l${k * 1.333} ${k * 1.333}l${-k * 1.333} ${k * 1.333}l${-k * 1.333} ${-k * 1.333}z`,
  Traço: k => `m${-k} ${-k / 1.9}h${2 * k}v${(2 * k) / 1.9}h${-2 * k}z`,
  Cruz: k => {
    const a = k / 3,
      b = k - a;
    return `m${-a} ${-k}h${2 * a}v${b}h${b}v${2 * a}h${-b}v${b}h${-2 * a}v${-b}h${-b}v${-2 * a}h${b}z`;
  },
};
/** Escreve o resultado como vetor. Trechos vizinhos da mesma cor viram um retângulo só. */
function vetor(ctx, cores, gw, gh, px, fundo) {
  const P = new Map(),
    { w, h, p } = ctx,
    solto = p.forma !== 'Quadrado' || p.vao > 0,
    molde = solto && MOLDE[p.forma](+(0.5 * (1 - p.vao / 100)).toFixed(3)).replace(/-?\d+\.\d{4,}/g, v => (+v).toFixed(3));
  const poe = (c, d) => {
    if (!P.has(c)) P.set(c, []);
    P.get(c).push(d);
  };
  for (let y = 0; y < gh; y++)
    for (let x = 0; x < gw;) {
      const c = cores(y * gw + x);
      let n = 1;
      if (solto) {
        if (c && c !== fundo) poe(c, `M${x + 0.5} ${y + 0.5}${molde}`);
      } else {
        while (x + n < gw && cores(y * gw + x + n) === c) n++;
        if (c && c !== fundo) poe(c, `M${x} ${y}h${n}v1h-${n}z`);
      }
      x += n;
    }
  ctx.vetor.svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">` +
    (fundo ? `<rect width="${w}" height="${h}" fill="${fundo}"/>` : '') +
    `<g transform="scale(${px})"${solto ? '' : ' shape-rendering="crispEdges"'}>` +
    [...P].map(([c, d]) => `<path fill="${c}" d="${d.join('')}"/>`).join('') +
    '</g></svg>';
}
const rgb = (r, g, b) => '#' + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
export default {
  id: 'dither',
  nome: 'Pontilhado retrô',
  ref: 'Retroman dithering dither bitmap',
  cat: 'Impressão',
  desc: `Dithering com ${Object.keys(ALGORITMOS).length} algoritmos, de computadores antigos a falhas digitais, com paletas e movimento.`,
  params: [
    { ...opcoes('alg', 'Algoritmo', Object.keys(ALGORITMOS), 'Atkinson'), familias: FAMILIAS },
    opcoes('nivel', 'Nível da matriz', ['L1', 'L2', 'L3', 'L4', 'L5'], 'L3', p => p.alg === 'Bayer'),
    faixa('desenho', 'Tamanho do desenho', 2, 80, 0.5, 8, '', p => usaTamanho(alg(p))),
    faixa('forcaD', 'Força do desenho', 0, 100, 1, 50, '%', p => usaForca(alg(p))),
    faixa('giro', 'Ângulo', 0, 180, 1, 0, '°', p => usaAngulo(alg(p))),
    semente('semente', 'Semente', 1, p => usaSemente(alg(p))),
    chave('serp', 'Ida e volta', false, p => ehDifusao(alg(p)) && !['Riemersma', 'Difusão por pontos'].includes(alg(p))),
    faixa('tam', 'Tamanho do pixel', 1, 32, 0.5, 2),
    opcoes('forma', 'Forma do pixel', ['Quadrado', 'Círculo', 'Losango', 'Traço', 'Cruz'], 'Quadrado'),
    faixa('vao', 'Vão entre pixels', 0, 80, 1, 0, '%'),
    grupo('Cores'),
    opcoes('cores', 'Cores', ['Duas cores', 'Paleta', 'Cores da imagem', 'Cores reais'], 'Duas cores'),
    faixa('tons', 'Tons por canal', 2, 16, 1, 2, '', p => duas(p) || p.cores === 'Cores reais' || p.original),
    opcoes('leitura', 'Leitura da luz', ['Canal vermelho', 'Luminosidade'], 'Canal vermelho', duas),
    cor('cor', 'Cor clara', '#ff6a00', duas),
    cor('cor2', 'Cor escura', '#000000', duas),
    chave('transparente', 'Fundo transparente', false, duas),
    { ...gradiente('paleta', 'Paleta', PALETAS[2][1], PALETAS, paleta), max: 16, paleta: true },
    opcoes('mapa', 'Trocar cores', ['Pela cor', 'Pela luz'], 'Pela cor', p => paleta(p) || daFoto(p)),
    faixa('quantas', 'Quantidade de cores', 2, 16, 1, 6, '', daFoto),
    cor('entre', 'Cor entre os pixels', '#000000', p => !duas(p) && (p.forma !== 'Quadrado' || p.vao > 0)),
    grupo('Ajustes da imagem'),
    faixa('brilho', 'Brilho', -12, 12, 0.5, 0),
    faixa('contraste', 'Contraste', -12, 12, 0.5, 0),
    faixa('sombras', 'Sombras', -100, 100, 1, 0),
    faixa('meios', 'Tons médios', -100, 100, 1, 0),
    faixa('altas', 'Altas-luzes', -100, 100, 1, 0),
    faixa('sat', 'Saturação', 0, 300, 5, 100, '%'),
    faixa('desf', 'Desfoque', 0, 20, 0.5, 0),
    faixa('nitidez', 'Nitidez', 0, 300, 5, 0, '%'),
    faixa('ruido', 'Ruído', 0, 100, 1, 0, '%'),
    grupo('Animação'),
    opcoes('tempo', 'Variação no tempo', ['Parado', ...Object.keys(TEMPO)], 'Parado'),
    faixa('forcaT', 'Força da variação', 0, 100, 1, 30, '%', AO_VIVO),
    faixa('vel', 'Voltas por segundo', 0.1, 4, 0.1, 0.5, '', AO_VIVO),
    oculto('volta', 0),
    oculto('original', false),
  ],
  modelos: [
    ['Laranja 1 bit', {}],
    ['Portátil', { cor: '#c4d3a0', cor2: '#1f3524', leitura: 'Luminosidade', alg: 'Bayer', nivel: 'L2', tons: 4, tam: 4 }],
    ['Xerox', { cor: '#f4f1e8', cor2: '#111111', leitura: 'Luminosidade', alg: 'Floyd-Steinberg', contraste: 3 }],
    ['Cores 3 bits', { cores: 'Cores reais', tam: 4, alg: 'Bayer' }],
    ['Commodore', { cores: 'Paleta', paleta: PALETAS[7][1], alg: 'Floyd-Steinberg', serp: true, tam: 4 }],
    ['Gravura', { alg: 'Gravura', desenho: 7, tam: 1, cor: '#f3ead7', cor2: '#1b1a2a', leitura: 'Luminosidade', giro: 12 }],
    ['Hachura', { alg: 'Hachura', desenho: 9, tam: 1, cor: '#fbf8f1', cor2: '#10152e', leitura: 'Luminosidade', brilho: 1 }],
    ['Labirinto', { alg: 'Labirinto', desenho: 13, tam: 1.5, cor: '#ffffff', cor2: '#0a1aff', leitura: 'Luminosidade', contraste: 2 }],
    ['Derretido', { alg: 'Derretido', desenho: 30, forcaD: 80, cor: '#ff3df2', cor2: '#12001c', leitura: 'Luminosidade' }],
    ['Arrastado', { alg: 'Erro arrastado', forcaD: 92, cor: '#00ffc8', cor2: '#03110f', leitura: 'Luminosidade' }],
    ['Painel de LED', { cores: 'Cores reais', tons: 8, alg: 'Bayer', tam: 8, forma: 'Círculo', vao: 22, sat: 160 }],
    ['Poucas cores', { cores: 'Cores da imagem', quantas: 6, alg: 'Jarvis, Judice e Ninke', tam: 3 }],
    ['Estática', { tempo: 'Ruído', forcaT: 45, alg: 'Ruído azul', cor: '#e9f2ff', cor2: '#05070d', leitura: 'Luminosidade', vel: 1 }],
  ],
  vetorial: true,
  mexe: p => AO_VIVO(p) && p.forcaT > 0,
  anima: (p, t, o) => (AO_VIVO(p) ? { volta: 1 + fase(p.vel, t, o) } : {}),
  render(ctx) {
    const { p } = ctx,
      modo = p.original ? 'Cores reais' : p.cores,
      px = Math.max(1, Math.round(p.tam * ctx.u)),
      gw = Math.ceil(ctx.w / px),
      gh = Math.ceil(ctx.h / px),
      T = gw * gh,
      ler = t => ctx.ler(ctx.passe(GRADE, { T: ctx.mips(t), px, org: [ctx.w, ctx.h] }, { w: gw, h: gh, tipo: 'exato' })),
      fonte = p.desf ? ctx.desfocar(ctx.src, p.desf * ctx.u) : ctx.src,
      b = ler(fonte),
      borrada = p.nitidez ? ler(ctx.desfocar(fonte, Math.max(px, 2.5 * ctx.u))) : null;
    const k = p.contraste >= 0 ? 1 + p.contraste / 6 : 1 + p.contraste / 16,
      bri = p.brilho / 30,
      // curva de tons: cada faixa pesa mais na sua região
      curva = Float32Array.from({ length: 256 }, (_, i) => {
        let v = i / 255;
        v += (p.sombras / 100) * 0.9 * v * (1 - v) ** 3 * 2 + (p.sombras / 100) * 0.12 * (1 - v) ** 6;
        v += (p.altas / 100) * 0.9 * (1 - v) * v ** 3 * 2 + (p.altas / 100) * 0.12 * v ** 6;
        if (p.meios) v = Math.max(0, v) ** (2 ** (-p.meios / 60));
        return (v - 0.5) * k + 0.5 + bri;
      }),
      sat = p.sat / 100,
      acaso = (x, y, s) => {
        let n = Math.imul(x + 1, 0x9e3779b1) ^ Math.imul(y + 7, 0x85ebca6b) ^ Math.imul(s + 13, 0xc2b2ae35);
        n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d);
        n = Math.imul(n ^ (n >>> 12), 0x297a2d39);
        return ((n ^ (n >>> 15)) >>> 0) / 4294967296;
      };
    // o desenho acompanha a imagem: o mesmo na prévia e no arquivo final
    const o = {
        e: Math.max(2, (p.desenho * ctx.u * Math.max(1, p.tam / 2)) / px),
        f: p.forcaD / 100,
        ang: (p.giro * Math.PI) / 180,
        s: p.semente,
        nivel: +p.nivel.slice(1),
        serp: p.serp,
      },
      soma = new Float32Array(T);
    if (p.ruido) for (let i = 0; i < T; i++) soma[i] += ((acaso(i % gw, (i / gw) | 0, 99) - 0.5) * p.ruido) / 100;
    if (p.volta > 0 && p.forcaT) {
      const fn = TEMPO[p.tempo],
        q = { w: gw, h: gh, acaso },
        F = (p.forcaT / 100) * 0.5;
      for (let i = 0; i < T; i++) soma[i] += fn(i % gw, (i / gw) | 0, p.volta, q) * F;
    }
    /** Valor de um canal já ajustado, de 0 a 1. */
    const luz = i => b[i] * 0.299 + b[i + 1] * 0.587 + b[i + 2] * 0.114,
      canal = (i, c) => {
        let v = b[i + c];
        if (borrada) v += ((v - borrada[i + c]) * p.nitidez) / 100;
        if (sat !== 1) {
          const l = luz(i);
          v = l + (v - l) * sat;
        }
        return v;
      },
      tom = (v, i) => {
        const a = Math.min(255, Math.max(0, v)),
          j = Math.min(254, Math.floor(a));
        return curva[j] + (curva[j + 1] - curva[j]) * (a - j) + soma[i];
      };
    const out = new Uint8Array(T * 4);
    if (modo === 'Duas cores' || modo === 'Cores reais') {
      const um = (f, c) => {
        const g = new Float32Array(T);
        for (let i = 0; i < T; i++) g[i] = tom(f(i * 4), i);
        const s = emTons(g, gw, gh, p.alg, p.tons, o);
        for (let i = 0; i < T; i++) out[i * 4 + c] = s[i];
      };
      if (modo === 'Cores reais') for (let c = 0; c < 3; c++) um(i => canal(i, c), c);
      else if (p.leitura === 'Canal vermelho') um(i => canal(i, 0), 0);
      else um(i => canal(i, 0) * 0.299 + canal(i, 1) * 0.587 + canal(i, 2) * 0.114, 0);
    } else {
      const g = new Float32Array(T * 3);
      for (let i = 0; i < T; i++) for (let c = 0; c < 3; c++) g[i * 3 + c] = tom(canal(i * 4, c), i);
      let pal;
      if (modo === 'Paleta') pal = p.paleta.map(hex);
      else {
        // no vídeo, as cores são escolhidas uma vez, para não piscarem a cada quadro
        const chave = [p.quantas, p.sat].join(),
          ant = ctx.video && ctx.camada && daqui.get(ctx.camada);
        if (ant && ant.chave === chave && ant.fonte === ctx.fonte) pal = ant.pal;
        else {
          const n = 72,
            z = new Uint8Array(n * n * 4);
          for (let y = 0; y < n; y++)
            for (let x = 0; x < n; x++) {
              const i = Math.floor(((y + 0.5) * gh) / n) * gw + Math.floor(((x + 0.5) * gw) / n);
              for (let c = 0; c < 3; c++) z[(y * n + x) * 4 + c] = Math.min(255, Math.max(0, canal(i * 4, c)));
              z[(y * n + x) * 4 + 3] = b[i * 4 + 3];
            }
          pal = coresDe(z, p.quantas);
          if (ctx.video && ctx.camada) daqui.set(ctx.camada, { chave, fonte: ctx.fonte, pal });
        }
      }
      let s;
      if (p.mapa === 'Pela luz') {
        const clara = c => c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114,
          L = new Float32Array(T);
        pal = [...pal].sort((x, y) => clara(x) - clara(y));
        for (let i = 0; i < T; i++) L[i] = g[i * 3] * 0.299 + g[i * 3 + 1] * 0.587 + g[i * 3 + 2] * 0.114;
        s = emTons(L, gw, gh, p.alg, pal.length, o).map(v => Math.round((v / 255) * (pal.length - 1)));
      } else s = emPaleta(g, gw, gh, p.alg, pal, o);
      for (let i = 0; i < T; i++) for (let c = 0; c < 3; c++) out[i * 4 + c] = pal[s[i]][c] * 255 + 0.5;
    }
    for (let i = 3; i < T * 4; i += 4) out[i] = b[i];
    if (ctx.vetor) {
      const c1 = hex(p.cor),
        c2 = hex(p.cor2),
        memo = new Map(),
        duo = modo === 'Duas cores';
      vetor(
        ctx,
        i => {
          i *= 4;
          if (out[i + 3] < 128) return '';
          const q = duo ? out[i] : (out[i] << 16) | (out[i + 1] << 8) | out[i + 2];
          let c = memo.get(q);
          if (c === undefined) {
            if (!duo) c = rgb(out[i], out[i + 1], out[i + 2]);
            else if (p.transparente && !q) c = '';
            else c = rgb(...c2.map((v, j) => (v + (c1[j] - v) * (p.transparente ? 1 : q / 255)) * 255));
            memo.set(q, c);
          }
          return c;
        },
        gw,
        gh,
        px,
        b.some((v, i) => i % 4 === 3 && v < 128)
          ? ''
          : duo
            ? p.transparente
              ? ''
              : p.cor2
            : p.forma !== 'Quadrado' || p.vao
              ? p.entre
              : '',
      );
    }
    return ctx.passe(PINTA, { D: ctx.dados(out, gw, gh, 'rgba8'), px });
  },
};
