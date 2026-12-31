import { faixa, gradiente, semente, grupo, oculto, fase } from '../motor/contexto.js';
import { GRAO, quadro24 } from './pecas.js';
const C = [
  ['Química', ['#ff541c', '#ff307a', '#7828dc', '#14bebe', '#ffd646']],
  ['Vinagre', ['#ffe08a', '#ff9a3c', '#e0503a', '#8a2a4a']],
  ['Sal marinho', ['#0e4f8a', '#29a3c4', '#9be3d2', '#f4f7d8']],
  ['Vinho', ['#3a0a2a', '#8a1c4a', '#e85a6a', '#ffc3a0']],
  ['Musgo', ['#1d3b24', '#5f8f3a', '#c9d65a', '#ffe9a8']],
];
// O ruído que derrete a imagem também move as manchas. Na animação ele gira em círculo, por isso volta ao ponto de partida.
export default {
  id: 'sopa',
  nome: 'Sopa de filme',
  ref: 'Film soup',
  cat: 'Fotografia',
  desc: 'Filme mergulhado em líquido antes da revelação: emulsão derretida, manchas coloridas, anéis e cristais.',
  params: [
    faixa('derrete', 'Emulsão derretida', 0, 100, 1, 42, '%'),
    faixa('cobre', 'Área manchada', 0, 100, 1, 48, '%'),
    faixa('tam', 'Tamanho das manchas', 20, 400, 1, 150),
    gradiente('cores', 'Cores das manchas', C[0][1], C),
    faixa('tinge', 'Força da cor', 0, 100, 1, 78, '%'),
    faixa('aneis', 'Anéis de secagem', 0, 100, 1, 50, '%'),
    faixa('cristais', 'Cristais', 0, 100, 1, 35, '%'),
    faixa('lava', 'Desbotado', 0, 100, 1, 22, '%'),
    faixa('grao', 'Grão', 0, 100, 1, 30, '%'),
    semente('semente', 'Semente', 4),
    oculto('gira'),
    oculto('quadro'),
    grupo('Animação'),
    faixa('vel', 'Líquido em movimento', 0, 1, 0.01, 0.12),
  ],
  anima: (v, t, o) => ({ gira: fase(v.vel, t, o), quadro: quadro24(t) }),
  mexe: v => v.vel > 0,
  modelos: [
    ['Química', {}],
    ['Vinagre', { cores: C[1][1], cobre: 62, lava: 35 }],
    ['Sal marinho', { cores: C[2][1], cristais: 85, tam: 110 }],
    ['Só derretido', { cobre: 0, aneis: 0, cristais: 10, derrete: 85 }],
    ['Naufrágio', { cores: C[3][1], cobre: 80, tam: 240, derrete: 60, aneis: 80 }],
  ],
  glsl:
    GRAO +
    `
      float f3(vec2 p) { return vnoise(p)*.56+vnoise(rot(.7)*p*2.1+9.)*.29+vnoise(rot(1.3)*p*4.4+31.)*.15; }
      void main() {
        vec2 P=uv*R/U;
        float a=p_gira*TAU;
        vec2 g=vec2(cos(a),sin(a))*.45, s=vec2(p_semente*7.31,p_semente*3.17);
        vec2 n=vec2(vnoise(P/125.+s+g),vnoise(P/125.+s+53.-g.yx))-.5, n2=vec2(vnoise(P/52.+s.yx+g.yx),vnoise(P/52.+s.yx+71.+g))-.5;
        vec2 u=uv+(n*95.+n2*34.)*p_derrete*.01*U/R;
        vec4 c=texture(T,espelha(u));
        vec3 r=c.rgb;
        float f=f3(P/p_tam+s*1.3+g+n*.35), lim=1.-p_cobre*.01;
        lim=mix(.18,.86,lim);
        float m=smoothstep(lim,lim+.16,f)*step(.001,p_cobre);
        float t=sat1((f3(P/(p_tam*1.25)+s+17.-g)-.2)*1.7);
        vec3 q=rampa(p_cores,p_cores_n,t);
        r=mix(r,vec3(lum(r))*.35+r*.65,m*.5);
        vec3 cl=1.-(1.-r)*(1.-q*.8), es=r*(q*1.15+.12);
        r=mix(r,mix(cl,es,smoothstep(.35,.85,lum(r))*.85),m*p_tinge*.01);
        float d=f-lim;
        float an=exp(-pow((d-.015)*70.,2.))+.55*exp(-pow((d-.065)*95.,2.))+.35*exp(-pow((d-.1)*120.,2.));
        an*=(.55+.45*vnoise(P/9.+s))*step(.001,p_cobre);
        r=mix(r,r*vec3(.55,.42,.3)+vec3(.42,.34,.18)*an,an*p_aneis*.0085);
        if(p_cristais>0.) {
          for(int i=0;i<3;i++) {
            float z=13.+float(i)*17.;
            vec2 G=P/z+s+float(i)*5.7, id=floor(G), e=fract(G)-.5;
            vec3 h=h32(id+p_semente+float(i)*31.);
            float on=step(1.-p_cristais*.0042*(1.-float(i)*.2),h.z);
            vec2 o2=(h.xy-.5)*.5;
            float rr=(.05+.11*h.x*h.x)*(.45+1.1*vnoise(normalize(e-o2+1e-4)*1.7+id*3.1+h.xy*9.));
            float k=smoothstep(rr,rr*.3,length(e-o2))*on;
            r=mix(r,vec3(1.,.985,.94),k*(.4+.5*h.y));
            r*=1.-.12*on*smoothstep(rr*2.1,rr,length(e-o2))*(1.-k);
          }
        }
        r=mix(r,r*.8+.19,p_lava*.01);
        r+=grao(1.4,p_quadro)*p_grao*.009;
        o=vec4(clamp(r,0.,1.),c.a);
      }
    `,
};
