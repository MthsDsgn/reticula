// Cartaz digital: o claro da cena fica como está; o escuro vira grade de quadradinhos de tinta
// e escorre em colunas de pixels com degradê.
import { faixa, opcoes, chave, cor, semente, grupo, fase, oculto, Contexto, padroes } from '../motor/contexto.js';
import { hex } from '../motor/motor.js';
import movimento from './movimento.js';
const PINTA = `
  uniform sampler2D C, F;
  uniform float cel;
  void main() {
    vec4 b=texture(T,uv);
    vec2 q=uv*R/cel;
    ivec2 i=min(ivec2(q),textureSize(C,0)-1);
    vec4 c=texelFetch(C,i,0), f=texelFetch(F,i,0);
    if(p_base>1.5) b=vec4(p_papel,1.);
    else if(p_base>.5) b=vec4(mix(vec3(lum(b.rgb)),vec3(1.),.15),b.a);
    vec3 r=mix(b.rgb,f.rgb,f.a);
    vec2 l=abs(fract(q)-.5);
    float d=(p_redondo>.5?length(l):max(l.x,l.y))-c.a*.5;
    r=mix(r,c.rgb,c.a>0.?clamp(.5-d*cel,0.,1.):0.);
    o=vec4(r,max(b.a,max(f.a,step(.01,c.a))));
  }
`;
const rnd = (a, b, c) => {
  let n = Math.imul(a + 1, 0x9e3779b1) ^ Math.imul(b + 7, 0x85ebca6b) ^ Math.imul(c + 13, 0xc2b2ae35);
  n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d);
  n = Math.imul(n ^ (n >>> 12), 0x297a2d39);
  return ((n ^ (n >>> 15)) >>> 0) / 4294967296;
};
const M = p => p.marcas;
export default {
  id: 'colunas',
  nome: 'Colunas de pixels',
  ref: 'cartaz pôster pixel sort digital',
  cat: 'Gráfico',
  desc: 'O escuro da cena vira quadradinhos de tinta e escorre em colunas com degradê. Pode marcar o que se move com quadros.',
  params: [
    faixa('cel', 'Tamanho do pixel', 3, 40, 0.5, 9),
    faixa('limiar', 'Onde começa o escuro', 0, 100, 1, 42, '%'),
    chave('inverter', 'Trocar claro por escuro', false),
    faixa('suave', 'Juntar áreas', 0, 6, 0.5, 1),
    faixa('vao', 'Vão dos quadradinhos', 0, 100, 1, 55, '%'),
    chave('redondo', 'Pontos redondos', false),
    grupo('Colunas'),
    faixa('dens', 'Quantidade', 0, 100, 1, 45, '%'),
    faixa('compr', 'Comprimento', 2, 120, 1, 34, '', p => p.dens > 0),
    faixa('larg', 'Largura', 1, 8, 1, 1, '', p => p.dens > 0),
    opcoes('sentido', 'Sentido', ['Para baixo', 'Para cima', 'Os dois'], 'Os dois', p => p.dens > 0),
    faixa('soltos', 'Pixels soltos', 0, 100, 1, 30, '%'),
    semente('semente', 'Semente', 1),
    grupo('Cores'),
    cor('c1', 'Fundo da tinta', '#c8ff2e'),
    cor('c2', 'Tinta', '#1a2bff'),
    cor('c3', 'Tinta mais escura', '#05060f'),
    opcoes('base', 'Parte clara', ['Original', 'Preto e branco', 'Papel liso'], 'Original'),
    cor('papel', 'Cor do papel', '#eef0ea', p => p.base === 'Papel liso'),
    grupo('Marcadores'),
    chave('marcas', 'Marcar objetos e movimento', false),
    opcoes('detec', 'Procurar', ['Automático', 'Objetos', 'Movimento', 'Brilho'], 'Automático', M),
    opcoes('estilo', 'Estilo', ['Cruz', 'Cantos', 'Mira', 'Básico'], 'Cruz', M),
    faixa('maxN', 'Máximo de quadros', 1, 30, 1, 5, '', M),
    cor('corM', 'Cor dos quadros', '#ffffff', M),
    grupo('Animação'),
    faixa('vel', 'Escorrer', 0, 2, 0.05, 0.25),
    oculto('volta', 0),
  ],
  modelos: [
    ['Cartaz limão', {}],
    ['Cartaz rastreado', { marcas: true, cel: 8 }],
    ['Vermelho', { c1: '#ff4324', c2: '#2a0712', c3: '#000000', base: 'Papel liso', papel: '#f3ece0', dens: 60 }],
    ['Chuva', { dens: 100, compr: 90, sentido: 'Para baixo', c1: '#7df9ff', c2: '#3b00ff', soltos: 60, base: 'Preto e branco' }],
    ['Pontos', { redondo: true, dens: 0, soltos: 0, cel: 12, vao: 80, c1: '#ffd6ea', c2: '#e6007a', c3: '#4b0030' }],
  ],
  objetos: p => p.marcas && ['Automático', 'Objetos'].includes(p.detec),
  antes: p => (p.marcas && ['Automático', 'Movimento'].includes(p.detec) ? movimento.antes({ ...padroes(movimento), detec: p.detec }) : []),
  mexe: p => p.vel > 0 && (p.dens > 0 || p.soltos > 0),
  anima: (p, t, o) => ({ volta: fase(p.vel, t, o) }),
  render(ctx) {
    const { p } = ctx,
      cel = Math.max(1, p.cel * ctx.u),
      w = Math.ceil(ctx.w / cel),
      h = Math.ceil(ctx.h / cel),
      N = w * h,
      b = ctx.amostra(ctx.src, w, h),
      L = new Float32Array(N),
      lim = p.limiar / 100,
      C = new Uint8Array(N * 4),
      F = new Uint8Array(N * 4),
      [c1, c2, c3] = [p.c1, p.c2, p.c3].map(c => hex(c).map(v => v * 255)),
      sd = p.semente;
    for (let i = 0; i < N; i++) {
      const l = (b[i * 4] * 0.299 + b[i * 4 + 1] * 0.587 + b[i * 4 + 2] * 0.114) / 255,
        a = b[i * 4 + 3] / 255;
      L[i] = (p.inverter ? 1 - l : l) * a + 1 - a;
    }
    // junta áreas: média em caixa, nos dois sentidos
    const r = Math.round(p.suave);
    const S = L.slice();
    if (p.suave) {
      const t = new Float32Array(N),
        peso = p.suave - Math.floor(p.suave) || 1,
        k = r + 0;
      for (const [de, para, pulo, n, m, salto] of [
        [S, t, 1, w, h, w],
        [t, S, w, h, w, 1],
      ])
        for (let j = 0; j < m; j++)
          for (let i = 0; i < n; i++) {
            let s = 0,
              q = 0;
            for (let d = -k; d <= k; d++) {
              const z = i + d;
              if (z < 0 || z >= n) continue;
              const g = Math.abs(d) === k ? peso : 1;
              s += de[j * salto + z * pulo] * g;
              q += g;
            }
            para[j * salto + i * pulo] = s / q;
          }
    }
    const pinta = (A, i, c, a) => {
      A[i * 4] = c[0];
      A[i * 4 + 1] = c[1];
      A[i * 4 + 2] = c[2];
      A[i * 4 + 3] = a;
    };
    const mis = (a, c, k) => a.map((v, i) => v + (c[i] - v) * k);
    const escuro = i => S[i] < lim;
    // colunas: cada trecho escuro escorre para fora da própria borda
    const larg = Math.round(p.larg),
      dirs = p.sentido === 'Os dois' ? [1, -1] : [p.sentido === 'Para baixo' ? 1 : -1];
    for (let x = 0; x < w; x++) {
      const g = Math.floor(x / larg);
      for (const d of dirs) {
        if (rnd(g, d + 5, sd) * 100 >= p.dens) continue;
        const pulsa = 0.7 + 0.3 * Math.sin((p.volta + rnd(g, 3, sd)) * Math.PI * 2),
          n = Math.max(1, Math.round(p.compr * (0.25 + 0.75 * rnd(g, d + 9, sd)) * pulsa));
        for (let y = d > 0 ? 0 : h - 1; y >= 0 && y < h; y += d) {
          const i = y * w + x,
            y2 = y + d;
          if (!escuro(i) || y2 < 0 || y2 >= h || escuro(y2 * w + x)) continue;
          // só as manchas com corpo escorrem; um pixel perdido não
          const atras = y - d * 2;
          if (atras < 0 || atras >= h || !escuro(atras * w + x)) continue;
          for (let k = 1; k <= n; k++) {
            const z = y + d * k;
            if (z < 0 || z >= h || escuro(z * w + x)) break;
            const q = k / n;
            pinta(F, z * w + x, mis(c2, c1, Math.min(1, q * 1.25)), 255);
          }
        }
      }
    }
    // tinta: fundo de uma cor e um quadradinho que cresce com o escuro
    const menor = 1 - p.vao / 100;
    for (let i = 0; i < N; i++)
      if (escuro(i)) {
        const s = Math.min(1, (lim - L[i]) / Math.max(lim, 0.01));
        pinta(F, i, c1, 255);
        const t = Math.max(0, Math.min(1, s));
        pinta(C, i, mis(c2, c3, Math.max(0, Math.min(1, (t - 0.45) * 2.4))), 255 * Math.min(1, menor + (1 - menor) * t * 1.35));
      }
    // pixels soltos em volta das manchas
    if (p.soltos > 0) {
      const passo = Math.floor(p.volta * 6);
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const i = y * w + x;
          if (F[i * 4 + 3]) continue;
          const perto = lim + 0.22 - S[i];
          if (perto <= 0) continue;
          if (rnd(x, y * 3 + (passo % 64) * 131, sd) < (perto / 0.22) * (p.soltos / 100) * 0.3)
            pinta(C, i, rnd(y, x, sd) < 0.5 ? c2 : c1, 255 * (0.5 + 0.5 * rnd(x, y, 4)));
        }
    }
    const fim = ctx.passe(PINTA, { C: ctx.dados(C, w, h, 'rgba8'), F: ctx.dados(F, w, h, 'rgba8'), cel });
    if (!p.marcas) return fim;
    // os quadros são os do Rastreio de movimento, lidos da cena original
    const v = {
        ...padroes(movimento),
        detec: p.detec,
        estilo: p.estilo,
        controle: 'Por contagem',
        maxN: p.maxN,
        cor: p.corM,
        taxa: 0,
        limite: 190,
        espaco: 150,
        texto: false,
        sombra: false,
        esp: 2,
      },
      c = new Contexto(ctx.m, fim, movimento, v, ctx.u);
    Object.assign(c, { t: ctx.t, dur: ctx.dur, fechar: ctx.fechar, video: ctx.video, fonte: ctx.fonte, camada: ctx.camada });
    const saida = movimento.render(c);
    c.encerrar(saida);
    if (saida !== fim) ctx.temporarios.push(saida);
    return saida;
  },
};
