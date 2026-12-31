import { faixa, opcoes, chave, grupo, gradiente, oculto } from '../motor/contexto.js';
import { MAPAS } from './recolorir.js';
const so =
  (...m) =>
  p =>
    m.includes(p.modo);
const TRILHA = `
  float mascara() {
    float k=1.;
    if(p_mask>.5) {
      float a=radians(p_maskDir);
      vec2 e=vec2(cos(a),sin(a));
      float x=dot(uv-.5,e)+.5;
      float s=max(p_maskSuav/100.,.002)*.5;
      k=1.-smoothstep(p_maskPos/100.-s,p_maskPos/100.+s,x);
    }
    int m=int(p_modo);
    if(m==4||m==5) {
      float d=abs((m==4?uv.y:uv.x)-.5)*2.;
      float b=p_banda/100.;
      k*=smoothstep(b*.55,b*.55+.45,d);
    }
    return k;
  }
  const int N=48;
  vec3 trilha(vec2 of, float I) {
    int m=int(p_modo);
    vec2 c=vec2(.5+p_cx/100.,.5+p_cy/100.)*R, p=uv*R-c;
    float M=max(R.x,R.y);
    vec3 s=vec3(0.);
    float W=0.;
    vec2 e=vec2(cos(radians(p_dir)),sin(radians(p_dir)));
    if(m==4) e=vec2(0,1);
    if(m==5) e=vec2(1,0);
    for(int i=0;i<N;i++) {
      float t=(float(i)+.5)/float(N)-.5;
      vec2 q;
      float len;
      if(m==1) {
        float a=t*I*.5;
        q=rot(a)*p+c;
        len=length(p)*I*.5;
      } else if(m==2) { q=p*(1.+t*I*.5)+c; len=length(p)*I*.5; }
      else if(m==3) {
        float w=sin(dot(p,vec2(-e.y,e.x))/M*9.+dot(p,e)/M*6.)*.7;
        q=uv*R+rot(w)*e*t*I*M*.5;
        len=I*M*.5;
      } else { q=uv*R+e*t*I*M*.5; len=I*M*.5; }
      float l=log2(max(len/float(N),1.));
      vec4 k=textureLod(T,clamp(q/R+of,0.,1.),l);
      float w=k.a+1e-4;
      s+=k.rgb*w;
      W+=w;
    }
    return s/W;
  }
`;
const GLSL =
  TRILHA +
  `
    void main() {
      float k=mascara(), I=p_forca/100.*k;
      vec4 b=texture(T,uv);
      vec2 d=vec2(p_rgb*p_rgb/1e4*.016*k,0.);
      vec3 c;
      if(p_rgb>0.) c=vec3(trilha(d,I).r,trilha(vec2(0.),I).g,trilha(-d,I).b);
      else c=trilha(vec2(0.),I);
      if(I<=0.&&p_rgb<=0.) c=b.rgb;
      o=vec4(c,b.a);
    }
  `;
export default {
  id: 'desfoque',
  nome: 'Desfoque de movimento',
  ref: 'BlurSuite',
  cat: 'Luz e cor',
  desc: 'Rastros lineares, radiais, de zoom e em onda, com máscara, grão e brilho.',
  params: [
    opcoes('modo', 'Trajetória', ['Linear', 'Radial', 'Zoom', 'Onda', 'Topo e base', 'Laterais'], 'Radial'),
    faixa('forca', 'Intensidade', 0, 100, 1, 40, '%'),
    faixa('dir', 'Direção', 0, 360, 1, 0, '°', so('Linear', 'Onda')),
    faixa('cx', 'Centro X', -50, 50, 0.5, 0, '%', so('Radial', 'Zoom')),
    faixa('cy', 'Centro Y', -50, 50, 0.5, 0, '%', so('Radial', 'Zoom')),
    faixa('banda', 'Faixa nítida central', 0, 100, 1, 44, '%', so('Topo e base', 'Laterais')),
    faixa('rgb', 'Deslocamento RGB', 0, 100, 1, 0, '%'),
    faixa('grao', 'Grão', 0, 100, 1, 0, '%'),
    grupo('Brilho difuso'),
    chave('bloom', 'Ativar brilho difuso', false),
    faixa('bInt', 'Intensidade', 0, 100, 1, 25, '%', p => p.bloom),
    faixa('bRaio', 'Raio', 0, 100, 1, 25, '%', p => p.bloom),
    faixa('bLim', 'Limiar', 0, 100, 1, 80, '%', p => p.bloom),
    grupo('Máscara de gradiente'),
    chave('mask', 'Ativar máscara', false),
    faixa('maskDir', 'Direção', 0, 360, 1, 0, '°', p => p.mask),
    faixa('maskSuav', 'Suavidade', 0, 200, 1, 60, '%', p => p.mask),
    faixa('maskPos', 'Posição', 0, 100, 1, 50, '%', p => p.mask),
    grupo('Mapa de gradiente'),
    chave('mapa', 'Ativar mapa', false),
    gradiente('mapaG', 'Cores', MAPAS[0][1], MAPAS, p => p.mapa),
    oculto('quadro'),
  ],
  anima: (v, t) => ({ quadro: Math.floor(t * 24) }),
  mexe: v => v.grao > 0,
  alca: { x: 'cx', y: 'cy', de: v => v / 100 + 0.5, para: v => (v - 0.5) * 100, q: so('Radial', 'Zoom') },
  modelos: [
    ['Longa exposição', { modo: 'Linear', forca: 22, rgb: 40, grao: 8 }],
    ['Explosão', { modo: 'Zoom', forca: 70 }],
    ['Giro', { modo: 'Radial', forca: 80 }],
    ['Névoa de luz', { forca: 0, bloom: true, bInt: 18, bLim: 65, bRaio: 45 }],
    ['Foco à direita', { modo: 'Linear', forca: 35, mask: true }],
  ],
  render(ctx) {
    const { p } = ctx;
    ctx.mips();
    let a = ctx.passe(GLSL),
      B = a;
    if (p.bloom) {
      const br = ctx.passe(
        `
          void main() {
            vec4 c=texture(T,uv);
            float l=lum(c.rgb), t=p_bLim/100.;
            o=vec4(c.rgb*smoothstep(t-.28,t+.08,l)*c.a,1.);
          }
        `,
        { T: a },
      );
      const s = (4 + p.bRaio * 0.7) * ctx.u;
      const b1 = ctx.desfocar(br, s * 0.35),
        b2 = ctx.desfocar(br, s),
        b3 = ctx.desfocar(br, s * 2.4);
      B = ctx.passe(`uniform sampler2D A,C; void main(){ o=(texture(T,uv)+texture(A,uv)*.8+texture(C,uv)*.6)/1.6; }`, {
        T: b1,
        A: b2,
        C: b3,
      });
    }
    return ctx.passe(
      `
        uniform sampler2D B;
        void main() {
          vec4 c=texture(T,uv);
          if(p_bloom>.5) { vec3 b=texture(B,uv).rgb*p_bInt/100.*11.; c.rgb=1.-(1.-c.rgb)*exp(-b); }
          if(p_mapa>.5) c.rgb=rampa(p_mapaG,p_mapaG_n,lum(c.rgb));
          if(p_grao>0.) {
            vec2 g=floor(uv*R/max(1.,U*1.1));
            float n=(h21(g+p_quadro*3.1)+h21(g+p_quadro*3.1+71.3)-1.);
            c.rgb+=n*p_grao/100.*.55;
          }
          o=vec4(clamp(c.rgb,0.,1.),c.a);
        }
      `,
      { T: a, B },
    );
  },
};
