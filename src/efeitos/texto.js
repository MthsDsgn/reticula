import { faixa, opcoes, chave, grupo, fase } from '../motor/contexto.js';
import { paramsTexto, paramsCor, mascara, FUNDO } from './textobase.js';
const TAU = Math.PI * 2;
const MOVE = p => p.anim !== 'Nenhum';
const GLSL =
  FUNDO +
  `
  uniform sampler2D M;
  void main() {
    float a=texture(M,uv).r;
    vec3 tinta=p_enche>.5?texture(T,uv).rgb:p_cor;
    if(p_furo>.5) a=1.-a;
    o=sobreFundo(tinta,a);
  }
`;
export default {
  id: 'texto',
  nome: 'Texto',
  ref: 'tipografia letreiro título',
  cat: 'Texto',
  desc: 'Escreve sobre a imagem ou sobre uma cor, com entrada animada. Some outro efeito por cima para transformar as letras.',
  params: [
    ...paramsTexto({ txt: 'RETÍCULA' }, { alvo: false }),
    grupo('Acabamento'),
    opcoes('traco', 'Letra', ['Cheia', 'Contorno'], 'Cheia'),
    faixa('esp', 'Espessura do contorno', 0.5, 30, 0.5, 4, '', p => p.traco === 'Contorno'),
    opcoes('enche', 'Preencher com', ['Cor', 'Imagem'], 'Cor'),
    chave('furo', 'Recortar o texto no fundo', false),
    ...paramsCor({ sobre: 'Imagem' }),
    grupo('Animação'),
    opcoes('anim', 'Movimento', ['Nenhum', 'Digitar', 'Subir', 'Onda', 'Girar', 'Tremer'], 'Nenhum'),
    faixa('forca', 'Força', 0, 100, 1, 40, '%', p => MOVE(p) && p.anim !== 'Digitar'),
    faixa('vel', 'Voltas por segundo', 0.1, 4, 0.1, 0.4, '', MOVE),
  ],
  modelos: [
    ['Sobre a foto', {}],
    ['Foto nas letras', { enche: 'Imagem', sobre: 'Cor', fundo: '#f2f0ea', tam: 96 }],
    ['Contorno', { traco: 'Contorno', esp: 5, fonte: 'Unbounded', peso: 900 }],
    ['Digitando', { anim: 'Digitar', fonte: 'Space Mono', peso: 700, vel: 0.3, sobre: 'Cor', fundo: '#101010', cor: '#8dff6a' }],
    ['Em onda', { anim: 'Onda', fonte: 'Anton', forca: 35 }],
  ],
  mexe: p => MOVE(p) || (p.letra && p.txt.length > 1),
  anima: () => ({}),
  render(ctx) {
    const { p } = ctx,
      f = MOVE(p) ? fase(p.vel, ctx.t, ctx) : 0,
      k = p.forca / 100;
    const mexe = (l, i) => {
      const n = ctx.nLetras,
        q = i / Math.max(1, n),
        corpo = ctx.corpo;
      switch (p.anim) {
        case 'Digitar':
          // digita até 70% da volta, espera pronto e recomeça
          return ctx.t > 0 && (f % 1) / 0.7 < q ? { op: 0 } : null;
        case 'Subir': {
          const s = Math.min(1, Math.max(0, (ctx.t > 0 ? f % 1 : 1) * 3 - q * 1.4)),
            e = 1 - (1 - s) ** 3,
            fim = Math.min(1, Math.max(0, ((f % 1) - 0.9) * 10));
          return { dy: (1 - e) * corpo * (0.2 + k * 1.6), op: e * (1 - fim) };
        }
        case 'Onda':
          return { dy: Math.sin(f * TAU + i * 0.7) * corpo * 0.45 * k };
        case 'Girar':
          return { giro: Math.sin(f * TAU + i * 0.9) * k * 0.9 };
        case 'Tremer': {
          const z = Math.floor((f % 1) * 12),
            r = s => {
              const v = Math.sin((z * 12.9 + i * 78.2 + s) * 43.7) * 43758.5;
              return v - Math.floor(v) - 0.5;
            };
          return { dx: r(1) * corpo * k * 0.3, dy: r(2) * corpo * k * 0.3, giro: r(3) * k * 0.5 };
        }
      }
    };
    // o desenho precisa saber quantas letras há e o tamanho delas antes de mover
    const op = {
      contorno: p.traco === 'Contorno' ? p.esp * ctx.u : 0,
      mexe: MOVE(p) ? mexe : null,
      antes: M => ((ctx.nLetras = M.letras.length), (ctx.corpo = M.corpo)),
    };
    return ctx.passe(GLSL, { M: mascara(ctx, p, op).t });
  },
};
