import { faixa, opcoes, gradiente, chave, grupo, oculto, fase } from '../motor/contexto.js';
import { GRAO, quadro24 } from './pecas.js';
const A = [
  ['Pôr do sol', ['#180a54', '#5628e2', '#fa3a78', '#ff8c3c', '#ffd682']],
  ['Holográfica', ['#1b1b4b', '#4b6cff', '#7df0e0', '#f6b8ff', '#fff6d6']],
  ['Menta', ['#06281f', '#0f7a5c', '#6fe3b0', '#f2ffe0']],
  ['Chiclete', ['#2a0636', '#c01c8c', '#ff7ab8', '#ffe3ef']],
  ['Brasa', ['#080404', '#6e0f0a', '#f0431a', '#ffc24a']],
  ['Céu limpo', ['#0a1c5c', '#2f6df2', '#9fd0ff', '#ffffff']],
];
export default {
  id: 'aura',
  nome: 'Aura granulada',
  ref: 'Grainy blur',
  cat: 'Luz e cor',
  desc: 'Desfoque suave com cores de gradiente e grão forte. A foto vira clima, mas o assunto continua legível.',
  params: [
    opcoes('modo', 'Cores', ['Gradiente', 'Da foto'], 'Gradiente'),
    gradiente('mapa', 'Gradiente (sombra → luz)', A[0][1], A, p => p.modo === 'Gradiente'),
    chave('inverter', 'Inverter os tons', false),
    faixa('raio', 'Desfoque', 2, 120, 1, 24),
    faixa('detalhe', 'Detalhe da foto', 0, 100, 1, 34, '%'),
    faixa('contraste', 'Contraste', 0.5, 2.5, 0.01, 1.15, '×'),
    faixa('sat', 'Saturação', 0, 200, 1, 110, '%'),
    faixa('brilho', 'Clarão', 0, 100, 1, 20, '%'),
    faixa('grao', 'Grão', 0, 100, 1, 55, '%'),
    faixa('gtam', 'Tamanho do grão', 0.5, 5, 0.1, 1.3),
    oculto('flui'),
    oculto('quadro'),
    grupo('Animação'),
    faixa('vel', 'Cores em movimento', 0, 1, 0.01, 0.15),
  ],
  anima: (v, t, o) => ({ flui: fase(v.vel, t, o), quadro: quadro24(t) }),
  mexe: v => v.vel > 0,
  modelos: [
    ['Pôr do sol', {}],
    ['Holográfica', { mapa: A[1][1], raio: 34 }],
    ['Cores da foto', { modo: 'Da foto', raio: 40, detalhe: 25, sat: 150, brilho: 35 }],
    ['Brasa', { mapa: A[4][1], detalhe: 55, grao: 70 }],
    ['Sumindo', { mapa: A[5][1], raio: 80, detalhe: 12, grao: 80, gtam: 1.8 }],
  ],
  render(ctx) {
    const B = ctx.desfocar(ctx.src, ctx.p.raio * ctx.u),
      C = ctx.desfocar(ctx.src, 2 * ctx.u);
    return ctx.passe(
      GRAO +
        `
          uniform sampler2D B,C;
          void main() {
            vec4 t=texture(T,uv);
            vec3 b=texture(B,uv).rgb, d=texture(C,uv).rgb;
            float k=p_detalhe*.01;
            float a=p_flui*TAU;
            vec2 P=uv*R/U;
            float w=.1*(sin(P.x*.0045+P.y*.003+a)-sin(P.x*.0045+P.y*.003));
            vec3 r;
            float v=mix(lum(b),lum(d),k*.8);
            v=sat1((v-.5)*p_contraste+.5);
            if(p_inverter>.5) v=1.-v;
            if(p_modo<.5) r=rampa(p_mapa,p_mapa_n,v+w);
            else {
              r=(mix(b,d,k*.7)-.5)*p_contraste+.5;
              if(p_inverter>.5) r=1.-r;
              vec3 h=rgb2hsv(clamp(r,0.,1.));
              h.x=fract(h.x+w*.8);
              r=hsv2rgb(h);
            }
            r=max(mix(vec3(lum(r)),r,p_sat*.01),0.);
            float e=lum(d)-lum(b);
            if(p_inverter>.5) e=-e;
            r*=1.+e*k*1.5;
            r=1.-(1.-clamp(r,0.,1.))*exp(-b*b*p_brilho*.012);
            r+=grao(p_gtam,p_quadro)*p_grao*.0125;
            o=vec4(clamp(r,0.,1.),t.a);
          }
        `,
      { B, C },
    );
  },
};
