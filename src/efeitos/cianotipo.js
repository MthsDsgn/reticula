import { faixa, chave, gradiente, cor, semente, grupo } from '../motor/contexto.js';
import { GRAO } from './pecas.js';
const T = [
    ['Azul da Prússia', ['#081e48', '#164a88', '#70a0c4', '#eeecde']],
    ['Viragem com chá', ['#1c1d2b', '#3f4a5e', '#a08f7a', '#efe2c8']],
    ['Marrom Van Dyke', ['#1f0f08', '#5a3320', '#b0855c', '#f2e6cf']],
    ['Goma verde', ['#0c2318', '#2c5f43', '#8fb590', '#f0eedd']],
    ['Vinho', ['#260914', '#6f1d3a', '#c98a92', '#f6e9e0']],
  ],
  B = p => p.borda;
// A borda de pincel é uma distância até a margem, deformada por ruído em três escalas (cerdas grossas, médias e finas).
export default {
  id: 'cianotipo',
  nome: 'Cianótipo',
  ref: 'Revelação ao sol',
  cat: 'Fotografia',
  desc: 'Impressão azul em papel de algodão, com a emulsão passada a pincel até a borda.',
  params: [
    gradiente('tinta', 'Tinta (sombra → luz)', T[0][1], T),
    faixa('expo', 'Tempo de exposição', -100, 100, 1, 0, '%'),
    faixa('contraste', 'Contraste', 0.5, 2, 0.01, 1.15, '×'),
    faixa('mancha', 'Variação da emulsão', 0, 100, 1, 40, '%'),
    faixa('grao', 'Textura do papel', 0, 100, 1, 35, '%'),
    cor('papel', 'Papel', '#f1ecdd'),
    semente(),
    grupo('Borda de pincel'),
    chave('borda', 'Mostrar a borda', true),
    faixa('margem', 'Margem', 0, 20, 0.1, 4.5, '%', B),
    faixa('irreg', 'Irregularidade', 0, 100, 1, 50, '%', B),
    faixa('acumulo', 'Acúmulo de tinta na borda', 0, 100, 1, 45, '%', B),
  ],
  modelos: [
    ['Azul da Prússia', {}],
    ['Viragem com chá', { tinta: T[1][1], papel: '#e9dcc0', mancha: 60 }],
    ['Marrom Van Dyke', { tinta: T[2][1], papel: '#f3e9d6', irreg: 80 }],
    ['Goma verde', { tinta: T[3][1], mancha: 70 }],
    ['Sem borda', { borda: false }],
  ],
  glsl:
    GRAO +
    `
      float n1(float x,float s) { return vnoise(vec2(x,s*7.7+p_semente*3.1))*2.-1.; }
      float cerda(float x,float s) { return n1(x/42.,s)*.5+n1(x/11.,s+1.)*.32+n1(x/3.2,s+2.)*.3; }
      void main() {
        vec4 c=texture(T,uv);
        vec2 P=uv*R/U, Z=R/U;
        float v=sat1((lum(c.rgb)-.5)*p_contraste+.5-p_expo*.0035);
        float f=fbm(P/190.+p_semente*4.7)-.5, pap=grao(1.7,p_semente)+.5*grao(6.,p_semente+3.);
        v+=f*p_mancha*.0065+pap*p_grao*.0045;
        vec3 t=rampa(p_tinta,p_tinta_n,v), pp=p_papel*(1.+pap*p_grao*.0022+f*.03);
        vec3 r=t;
        float m=1.;
        if(p_borda>.5) {
          float M=p_margem*10., k=p_irreg*.34;
          float d=min(min(P.x-M-cerda(P.y,1.)*k,Z.x-P.x-M-cerda(P.y,2.)*k),min(P.y-M-cerda(P.x,3.)*k*.8,Z.y-P.y-M-cerda(P.x,4.)*k*.8));
          d+=(vnoise(P*.9)-.5)*3.;
          m=smoothstep(-1.2,1.8,d);
          r=mix(r,p_tinta[0],exp(-max(d,0.)/9.)*p_acumulo*.009);
          float falha=smoothstep(.62,.78,vnoise(vec2(P.x*.35,P.y*.02)+p_semente)*vnoise(P*.05+9.)*2.)*smoothstep(60.,0.,d);
          m*=1.-falha*p_irreg*.007;
        }
        o=vec4(clamp(mix(pp,r,m*c.a),0.,1.),p_borda>.5?1.:c.a);
      }
    `,
};
