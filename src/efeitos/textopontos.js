// O contorno das letras (ou da imagem) vira linhas de pontos, com cópias que ondulam e se afastam.
import { faixa, opcoes, chave, grupo, fase, oculto } from '../motor/contexto.js';
import { paramsTexto, paramsCor, linhas, medir, pintar, letraMexe, FUNDO } from './textobase.js';
const TAU = Math.PI * 2;
const MISTURA =
  FUNDO +
  `
  uniform sampler2D M;
  void main() { o=sobreFundo(p_cor,texture(M,uv).r); }
`;
/** Pontos onde uma grade regular cruza o contorno da máscara. Máscara em bytes, um por ponto. */
function contorno(m, w, h, passo) {
  const P = [],
    v = (x, y) => m[y * w + x],
    cruza = (a, b) => a < 128 !== b < 128;
  for (let y = passo / 2; y < h; y += passo) {
    const Y = Math.floor(y);
    let ant = 0;
    for (let x = 0; x < w; x++) {
      const a = v(x, Y);
      if (cruza(ant, a)) P.push([x - 1 + (128 - ant) / (a - ant), Y, 0]);
      ant = a;
    }
    if (ant >= 128) P.push([w - 1, Y, 0]);
  }
  // nos trechos deitados a varredura acima quase não encosta: completa pela vertical
  for (let x = passo / 2; x < w; x += passo) {
    const X = Math.floor(x);
    let ant = 0;
    for (let y = 0; y < h; y++) {
      const a = v(X, y);
      if (cruza(ant, a)) P.push([X, y - 1 + (128 - ant) / (a - ant), 1]);
      ant = a;
    }
    if (ant >= 128) P.push([X, h - 1, 1]);
  }
  return P;
}
export default {
  id: 'textopontos',
  nome: 'Texto em pontos',
  ref: 'tipografia generativa contorno partículas',
  cat: 'Texto',
  desc: 'Contorno das letras feito de pontinhos, com cópias que ondulam e se espalham para um lado. Funciona também com a imagem.',
  params: [
    ...paramsTexto({ txt: 'ABC', letra: true, tam: 62, fonte: 'Aspekta', peso: 700, ritmo: 0.5 }),
    faixa('limiar', 'Limiar da imagem', 0, 255, 1, 128, '', p => p.alvo === 'Imagem'),
    grupo('Pontos'),
    faixa('passo', 'Distância entre pontos', 3, 40, 0.5, 8),
    faixa('ponto', 'Tamanho do ponto', 0.5, 12, 0.1, 2.6),
    opcoes('formaP', 'Forma do ponto', ['Círculo', 'Quadrado', 'Traço'], 'Círculo'),
    chave('original', 'Cores da imagem', false),
    grupo('Cópias'),
    faixa('copias', 'Cópias do contorno', 1, 40, 1, 12),
    faixa('afasta', 'Afastamento', -40, 40, 0.5, 5),
    faixa('onda', 'Tamanho da onda', 0, 60, 0.5, 9),
    faixa('ondas', 'Ondas na altura', 0.5, 12, 0.5, 3),
    faixa('atraso', 'Atraso entre cópias', 0, 1, 0.01, 0.06),
    faixa('some', 'Sumir aos poucos', 0, 100, 1, 25, '%', p => p.copias > 1),
    opcoes('lado', 'Direção', ['Horizontal', 'Vertical'], 'Horizontal'),
    ...paramsCor({ fundo: '#0d0d0d' }),
    grupo('Animação'),
    faixa('vel', 'Voltas por segundo', 0, 3, 0.05, 0.35),
    oculto('volta', 0),
  ],
  modelos: [
    ['Uma letra por vez', {}],
    ['Palavra', { txt: 'ONDA', letra: false, tam: 88, passo: 6, ponto: 2.2, fonte: 'Archivo Black' }],
    ['Explosão', { txt: 'R', letra: false, copias: 30, afasta: 9, onda: 26, ondas: 5, some: 80, cor: '#ff4b1f' }],
    ['Sobre a foto', { txt: 'OI', letra: false, sobre: 'Imagem', copias: 8, ponto: 2.6, passo: 9, tam: 80 }],
    ['Foto em pontos', { alvo: 'Imagem', original: true, copias: 6, afasta: 3, onda: 6, passo: 6, ponto: 2 }],
  ],
  mexe: p => p.vel > 0 || letraMexe(p),
  anima: (p, t, o) => ({ volta: fase(p.vel, t, o) }),
  render(ctx) {
    const { p, w, h } = ctx,
      // a análise é feita sempre no mesmo tamanho, para a prévia e o arquivo final terem os mesmos pontos
      gw = Math.max(2, Math.round(w / ctx.u)),
      gh = Math.max(2, Math.round(h / ctx.u)),
      N = gw * gh,
      m = new Uint8Array(N);
    let cores = null;
    if (p.alvo === 'Imagem' || p.original) cores = ctx.amostra(ctx.src, gw, gh);
    if (p.alvo === 'Imagem') {
      for (let i = 0; i < N; i++) {
        const k = i * 4,
          l = cores[k] * 0.299 + cores[k + 1] * 0.587 + cores[k + 2] * 0.114;
        m[i] = Math.min(255, Math.max(0, 128 + (l - p.limiar) * 2));
      }
    } else {
      const c = document.createElement('canvas');
      c.width = gw;
      c.height = gh;
      const x = c.getContext('2d', { willReadFrequently: true });
      x.fillStyle = '#fff';
      pintar(x, p, medir(p, gw, gh, linhas(p, ctx.t, ctx)));
      const d = x.getImageData(0, 0, gw, gh).data;
      for (let i = 0; i < N; i++) m[i] = d[i * 4 + 3];
    }
    const P = contorno(m, gw, gh, p.passo),
      k = w / gw,
      r = (p.ponto * k) / 2,
      vert = p.lado === 'Vertical',
      pinta = x => {
        for (let c = p.copias - 1; c >= 0; c--) {
          const q = c / Math.max(1, p.copias - 1);
          x.globalAlpha = 1 - (q * p.some) / 100;
          x.beginPath();
          for (const [px, py] of P) {
            const s = vert ? px / gw : py / gh,
              d = c * p.afasta + Math.sin((s * p.ondas + p.volta - c * p.atraso) * TAU) * p.onda * (p.copias > 1 ? q * 1.6 : 1),
              X = (vert ? px : px + d) * k,
              Y = (vert ? py + d : py) * k;
            if (p.original) {
              const i = (Math.min(gh - 1, Math.floor(py)) * gw + Math.min(gw - 1, Math.max(0, Math.floor(px)))) * 4;
              x.fillStyle = `rgb(${cores[i]},${cores[i + 1]},${cores[i + 2]})`;
              x.beginPath();
            }
            if (p.formaP === 'Círculo') {
              x.moveTo(X + r, Y);
              x.arc(X, Y, r, 0, TAU);
            } else if (p.formaP === 'Quadrado') x.rect(X - r, Y - r, r * 2, r * 2);
            else x.rect(X - r * 2.4, Y - r * 0.6, r * 4.8, r * 1.2);
            if (p.original) x.fill();
          }
          if (!p.original) x.fill();
        }
      };
    if (p.original) {
      const t = ctx.desenhar(x => pinta(x));
      return ctx.passe(SOBRE, { M: t });
    }
    const t = ctx.desenhar((x, W, H) => {
      x.fillStyle = '#000';
      x.fillRect(0, 0, W, H);
      x.fillStyle = '#fff';
      pinta(x);
    });
    return ctx.passe(MISTURA, { M: t });
  },
};
const SOBRE =
  FUNDO +
  `
  uniform sampler2D M;
  void main() { vec4 c=texture(M,uv); o=sobreFundo(c.rgb,c.a); }
`;
