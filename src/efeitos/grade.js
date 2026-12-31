import { faixa, cor, chave, grupo } from '../motor/contexto.js';
import { aplicarSub } from './subfiltros.js';
export const LISTA_GRADE = [
  'Nenhum',
  'Pixelado',
  'Glitch',
  'Linhas de varredura',
  'Aberração',
  'Meio-tom',
  'Onda',
  'Pontilhado',
  'Contorno',
  'Hachura',
  'Térmico',
  'ASCII',
  'Raio X',
  'Inverter',
  'Tons de cinza',
  'Desfocar',
  'Ampliar',
  'Água',
  'CRT',
];
/** Sorteia efeitos em uma porcentagem das células. */
export function sortearCelulas(lin, col, pct, s = (Math.random() * 1e6) | 0) {
  const r = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296,
    n = lin * col,
    ids = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) {
    const j = (r() * (i + 1)) | 0;
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  const c = {};
  ids.slice(0, Math.round((n * pct) / 100)).forEach(i => (c[i] = { fx: LISTA_GRADE[1 + ((r() * (LISTA_GRADE.length - 1)) | 0)], v: {} }));
  return c;
}
export default {
  id: 'grade',
  nome: 'Grade de efeitos',
  ref: 'Grid FX',
  cat: 'Mosaico',
  desc: 'Divide a imagem em células e aplica um efeito diferente em cada uma. Clique em uma célula na imagem para editá-la.',
  params: [
    faixa('lin', 'Linhas', 1, 12, 1, 4),
    faixa('col', 'Colunas', 1, 12, 1, 4),
    {
      t: 'dado',
      k: 'celulas',
      d: {
        1: { fx: 'Térmico', v: {} },
        6: { fx: 'Meio-tom', v: {} },
        8: { fx: 'Pontilhado', v: {} },
        11: { fx: 'Contorno', v: {} },
        13: { fx: 'Inverter', v: {} },
      },
    },
    grupo('Linhas da grade'),
    chave('linhas', 'Mostrar linhas', true),
    faixa('esp', 'Espessura', 0.5, 16, 0.5, 1, ' px', p => p.linhas),
    faixa('op', 'Opacidade', 0, 100, 1, 25, '%', p => p.linhas),
    cor('corL', 'Cor da linha', '#ffffff', p => p.linhas),
  ],
  modelos: [
    [
      'Xadrez térmico',
      { lin: 4, col: 4, celulas: Object.fromEntries([0, 2, 5, 7, 8, 10, 13, 15].map(i => [i, { fx: 'Térmico', v: {} }])) },
    ],
    [
      'Diagonal',
      {
        lin: 4,
        col: 4,
        celulas: { 0: { fx: 'Contorno', v: {} }, 5: { fx: 'Meio-tom', v: {} }, 10: { fx: 'Hachura', v: {} }, 15: { fx: 'ASCII', v: {} } },
      },
    ],
  ],
  render(ctx) {
    const { p } = ctx,
      d = ctx.passe('void main(){ o=texture(T,uv); }');
    for (const [i, c] of Object.entries(p.celulas || {})) {
      if (+i >= p.lin * p.col) continue;
      aplicarSub(ctx, c.fx, c.v, [(i % p.col) / p.col, Math.floor(i / p.col) / p.lin, 1 / p.col, 1 / p.lin], d, ctx.src);
    }
    return ctx.passe(
      `
        void main() {
          vec4 c=texture(T,uv);
          if(p_linhas>.5) {
            vec2 n=vec2(p_col,p_lin), q=uv*n;
            vec2 e=abs(q-round(q))/n*R;
            vec2 dentro=step(.5,round(q))*step(round(q),n-.5);
            float k=max(cobre(e.x-p_esp*U*.5)*dentro.x,cobre(e.y-p_esp*U*.5)*dentro.y);
            c=vec4(mix(c.rgb,p_corL,k*p_op/100.),max(c.a,k*p_op/100.));
          }
          o=c;
        }
      `,
      { T: d },
    );
  },
};
