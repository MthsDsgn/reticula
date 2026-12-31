import { faixa, opcoes, gradiente, grupo, oculto, fase, resto } from '../motor/contexto.js';
const G = [
  ['Prisma', ['#ff3c5a', '#ffbe32', '#3cdcbe', '#466eff']],
  ['Neon', ['#ff00c8', '#7b2bff', '#00e5ff']],
  ['Branco', ['#ffffff', '#ffffff']],
  ['Fogo', ['#fff2a0', '#ff8a1e', '#d1122a']],
  ['Gelo', ['#ffffff', '#7fd8ff', '#2b4bff']],
];
// Os contornos são calculados uma vez e depois somados em vários tamanhos em torno do centro. Na animação, cada eco
// caminha para o lugar do seguinte; o primeiro surge e o último some aos poucos, e o ciclo fecha.
export default {
  id: 'ecos',
  nome: 'Ecos de contorno',
  ref: 'Video feedback',
  cat: 'Distorção',
  desc: 'Contornos que se repetem em túnel, como uma câmera filmando o próprio monitor.',
  params: [
    opcoes('modo', 'O que se repete', ['Contornos', 'Áreas claras'], 'Contornos'),
    faixa('copias', 'Quantidade de ecos', 1, 16, 1, 8),
    faixa('passo', 'Distância entre ecos', -20, 30, 0.5, 7, '%'),
    faixa('gira', 'Giro por eco', -30, 30, 0.5, 0, '°'),
    faixa('cx', 'Centro X', 0, 100, 0.5, 70, '%'),
    faixa('cy', 'Centro Y', 0, 100, 0.5, 72, '%'),
    faixa('limiar', 'Sensibilidade', 0, 100, 1, 78, '%'),
    faixa('esp', 'Espessura do traço', 0.5, 8, 0.1, 1.6),
    gradiente('cores', 'Cores dos ecos', G[0][1], G),
    faixa('some', 'Desaparecer aos poucos', 0, 100, 1, 55, '%'),
    faixa('forca', 'Intensidade', 0, 200, 1, 100, '%'),
    faixa('base', 'Luz da foto', 0, 100, 1, 60, '%'),
    oculto('corre'),
    grupo('Animação'),
    faixa('vel', 'Velocidade do túnel', -3, 3, 0.05, 0.6),
  ],
  anima: (v, t, o) => ({ corre: resto(fase(v.vel, t, o)) }),
  mexe: v => v.vel !== 0 && (v.passo !== 0 || v.gira !== 0),
  alca: { x: 'cx', y: 'cy', de: v => v / 100, para: v => v * 100 },
  modelos: [
    ['Prisma', {}],
    ['Vórtice', { gira: 9, copias: 14, passo: 5, cores: G[1][1] }],
    ['Giz', { cores: G[2][1], base: 15, copias: 9 }],
    ['Para dentro', { passo: -9, copias: 12, cores: G[4][1] }],
    ['Luzes', { modo: 'Áreas claras', limiar: 30, copias: 10, some: 70, cores: G[3][1], base: 70 }],
  ],
  render(ctx) {
    const { p, u } = ctx,
      B = ctx.desfocar(ctx.src, Math.max(0.6, p.esp * 0.8 * u)),
      E = ctx.mips(
        ctx.passe(
          `
            uniform sampler2D B;
            float l(vec2 q) { vec4 c=texture(B,clamp(uv+q,0.,1.)); return lum(c.rgb)*c.a; }
            void main() {
              vec2 d=max(U*p_esp,.8)/R;
              float k;
              if(p_modo<.5) {
                float g=length(vec2(l(vec2(d.x,0.))-l(vec2(-d.x,0.)),l(vec2(0.,d.y))-l(vec2(0.,-d.y)))), t=mix(.5,.03,p_limiar*.01);
                k=smoothstep(t,t*2.2+.05,g);
              } else { float t=1.-p_limiar*.008; k=smoothstep(t-.12,t+.12,l(vec2(0.))); }
              o=vec4(k,k,k,1.);
            }
          `,
          { B },
        ),
      );
    return ctx.passe(
      `
        uniform sampler2D E;
        void main() {
          vec4 c=texture(T,uv);
          vec2 ct=vec2(p_cx,p_cy)*.01*R, q=uv*R-ct;
          float N=p_copias;
          vec3 s=vec3(0.);
          for(int i=0;i<17;i++) {
            float k=float(i)+p_corre;
            if(k<=.001||k>=N+1.) continue;
            float z=pow(1.+p_passo*.01,k);
            vec2 w=(rot(-radians(p_gira)*k)*q/z+ct)/R;
            vec2 e=abs(w-.5)-.5;
            if(max(e.x,e.y)>0.) continue;
            float x=(k-1.)/max(N-1.,1.);
            float v=textureLod(E,w,max(0.,-log2(z))).r*min(k,1.)*clamp(N+1.-k,0.,1.)*(1.-p_some*.01*sat1(x));
            vec3 q2=rampa(p_cores,p_cores_n,x);
            s=1.-(1.-s)*(1.-clamp(q2*v*min(p_forca*.01,1.),0.,1.));
            s+=q2*v*max(p_forca*.01-1.,0.)*.6;
          }
          vec3 r=1.-(1.-c.rgb*p_base*.01)*(1.-clamp(s,0.,1.));
          o=vec4(clamp(r,0.,1.),c.a);
        }
      `,
      { E },
    );
  },
};
