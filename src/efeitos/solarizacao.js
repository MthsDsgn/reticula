import { faixa, opcoes, gradiente, grupo, oculto, fase } from '../motor/contexto.js';
import { GRAO, quadro24 } from './pecas.js';
const TONS = [
  ['Prata', ['#0e0d10', '#5c5658', '#b2aaa5', '#f7f3ec']],
  ['Sépia', ['#1a0f0a', '#6b4630', '#c9a27a', '#fbf1de']],
  ['Lúmen', ['#1d2a1c', '#5e7a4e', '#b9cf9a', '#f3f7dc']],
  ['Noite', ['#05060f', '#2a2f6b', '#8f8fd6', '#f2f0ff']],
  ['Rosa', ['#1b0714', '#8a2452', '#f08aa8', '#fff0ee']],
];
// A inversão parcial é uma curva cosseno sobre os tons. O contorno claro imita a linha de Mackie do processo químico.
export default {
  id: 'solarizacao',
  nome: 'Solarização',
  ref: 'Efeito Sabattier',
  cat: 'Fotografia',
  desc: 'Tons invertidos em parte da foto, com linha clara nos contornos, como no papel que leva luz durante a revelação.',
  params: [
    opcoes('modo', 'Cor', ['Preto e branco', 'Colorida'], 'Preto e branco'),
    faixa('forca', 'Força da inversão', 0, 100, 1, 90, '%'),
    faixa('ciclos', 'Quantidade de inversões', 0.3, 3, 0.01, 0.78),
    faixa('desloca', 'Deslocar os tons', 0, 100, 1, 0, '%'),
    faixa('contraste', 'Contraste', 0.5, 2, 0.01, 1.1, '×'),
    faixa('linha', 'Linha do contorno', 0, 100, 1, 80, '%'),
    faixa('esp', 'Espessura da linha', 0.5, 8, 0.1, 1.6),
    gradiente('tons', 'Tons (sombra → luz)', TONS[0][1], TONS, p => p.modo === 'Preto e branco'),
    faixa('grao', 'Grão', 0, 100, 1, 28, '%'),
    oculto('quadro'),
    grupo('Animação'),
    faixa('vel', 'Fluxo dos tons', 0, 1, 0.01, 0),
  ],
  anima: (v, t, o) => ({ desloca: (v.desloca + 100 * fase(v.vel, t, o)) % 100, quadro: quadro24(t) }),
  mexe: v => v.vel > 0,
  modelos: [
    ['Prata', {}],
    ['Sépia', { tons: TONS[1][1] }],
    ['Lúmen', { tons: TONS[2][1], ciclos: 0.9, desloca: 12 }],
    ['Colorida', { modo: 'Colorida', ciclos: 1, forca: 85, linha: 45 }],
    ['Múltipla', { ciclos: 2, linha: 30, esp: 1 }],
  ],
  render(ctx) {
    const B = ctx.desfocar(ctx.src, ctx.p.esp * ctx.u);
    return ctx.passe(
      GRAO +
        `
          uniform sampler2D B;
          vec3 curva(vec3 v) { return mix(v,.5+.5*cos(v*TAU*p_ciclos+p_desloca*.01*TAU),p_forca*.01); }
          void main() {
            vec4 c=texture(T,uv);
            vec3 b=texture(B,uv).rgb;
            vec2 d=U*p_esp*1.3/R;
            float g=length(vec2(lum(texture(B,uv+vec2(d.x,0.)).rgb)-lum(texture(B,uv-vec2(d.x,0.)).rgb),lum(texture(B,uv+vec2(0.,d.y)).rgb)-lum(texture(B,uv-vec2(0.,d.y)).rgb)));
            float k=smoothstep(.03,.2,g)*p_linha*.01;
            vec3 v=clamp((mix(c.rgb,b,.35)-.5)*p_contraste+.5,0.,1.);
            vec3 r;
            if(p_modo<.5) {
              float s=curva(vec3(lum(v))).x;
              s=mix(s,1.,k)+grao(1.3,p_quadro)*p_grao*.009;
              r=rampa(p_tons,p_tons_n,s);
            } else { r=mix(curva(v),vec3(1.),k); r+=grao(1.3,p_quadro)*p_grao*.009; }
            o=vec4(clamp(r,0.,1.),c.a);
          }
        `,
      { B },
    );
  },
};
