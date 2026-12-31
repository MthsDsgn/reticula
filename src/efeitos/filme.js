import { faixa, opcoes, semente, oculto } from '../motor/contexto.js';
import { GRAO, quadro24 } from './pecas.js';
const F = p => p.tipo === 'Infravermelho' || p.tipo === 'Roxo';
export default {
  id: 'filme',
  nome: 'Filme experimental',
  ref: 'Aerochrome, LomoChrome, Redscale',
  cat: 'Fotografia',
  desc: 'Filmes de cor trocada: folhagem magenta do infravermelho, filme roxo, redscale e revelação cruzada.',
  params: [
    opcoes('tipo', 'Filme', ['Infravermelho', 'Roxo', 'Redscale', 'Revelação cruzada'], 'Infravermelho'),
    faixa('forca', 'Intensidade', 0, 100, 1, 100, '%'),
    faixa('verde', 'Alcance da folhagem', 10, 100, 1, 50, '%', F),
    faixa('tom', 'Tom da folhagem', -60, 60, 1, 0, '°', F),
    faixa('expo', 'Exposição', -1.5, 1.5, 0.05, 0),
    faixa('contraste', 'Contraste', 0.5, 2, 0.01, 1.05, '×'),
    faixa('halo', 'Halo das luzes', 0, 100, 1, 30, '%'),
    faixa('vaza', 'Vazamento de luz', 0, 100, 1, 0, '%'),
    faixa('vinheta', 'Vinheta', 0, 100, 1, 12, '%'),
    faixa('grao', 'Grão', 0, 100, 1, 32, '%'),
    semente(),
    oculto('quadro'),
  ],
  anima: (v, t) => ({ quadro: quadro24(t) }),
  mexe: () => false,
  modelos: [
    ['Infravermelho', {}],
    ['Roxo', { tipo: 'Roxo' }],
    ['Redscale', { tipo: 'Redscale', halo: 45 }],
    ['Revelação cruzada', { tipo: 'Revelação cruzada', vinheta: 35 }],
    ['Câmera furada', { tipo: 'Revelação cruzada', vaza: 80, vinheta: 40, grao: 50 }],
  ],
  render(ctx) {
    const a = ctx.passe(`
      float s3(float x,float k) {
        x=clamp(x,0.,1.);
        float y=x*x*(3.-2.*x);
        return mix(x,y,k);
      }
      void main() {
        vec4 t=texture(T,uv);
        vec3 c=t.rgb*exp2(p_expo*.8);
        c=clamp((c-.5)*p_contraste+.5,0.,1.);
        vec3 h=rgb2hsv(c);
        float dh=abs(h.x*360.-88.);
        float lg=22.+p_verde*.62;
        float g=exp(-pow(dh/lg,2.)*1.2)*smoothstep(.05,.24,h.y);
        float L=lum(c);
        vec3 r;
        int k=int(p_tipo);
        if(k==0) {
          float ir=clamp(L*1.25+.12,0.,1.);
          vec3 f=vec3(ir,c.r*.45+ir*.05,c.g*.55+ir*.22);
          vec3 b=vec3(c.g*.45+c.r*.6,c.r*.35+c.g*.62,c.b*.9+.1);
          r=mix(b,f,g);
        } else if(k==1) {
          r=clamp(mat3(.5,.25,.15,.6,.1,.5,-.1,.65,.35)*c,0.,1.);
          vec3 q=vec3(L*.95+.1,L*.42,L*.92+.12);
          r=mix(r,q,g*.8);
        } else if(k==2) { float v=s3(L,.5); r=vec3(pow(v,.62)*1.06,pow(v,1.45)*.78+c.g*.06,pow(v,3.2)*.34); }
        else { r=vec3(s3(c.r,1.)*1.04,s3(c.g,.75)*1.02+.01,c.b*.66+.14); r=mix(vec3(lum(r)),r,1.25); }
        if(k<2&&p_tom!=0.) {
          vec3 q=rgb2hsv(clamp(r,0.,1.));
          q.x=fract(q.x+p_tom/360.);
          r=mix(r,hsv2rgb(q),g);
        }
        o=vec4(clamp(mix(c,r,p_forca*.01),0.,1.),t.a);
      }
    `);
    const H =
      ctx.p.halo > 0
        ? ctx.desfocar(
            ctx.passe(`void main(){ vec4 c=texture(T,uv); o=vec4(vec3(smoothstep(.62,1.,lum(c.rgb)))*c.a,1.); }`, { T: a }),
            9 * ctx.u,
          )
        : a;
    return ctx.passe(
      GRAO +
        `
          uniform sampler2D H;
          void main() {
            vec4 c=texture(T,uv);
            vec3 r=c.rgb;
            vec2 P=uv*R/U, Z=R/U;
            if(p_halo>0.) {
              float h=texture(H,uv).r;
              vec3 q=p_tipo>.5&&p_tipo<1.5?vec3(.75,.25,.85):vec3(1.,.32,.16);
              r=1.-(1.-r)*(1.-clamp(h*q*p_halo*.0055,0.,1.));
            }
            if(p_vaza>0.) {
              float lado=h11(p_semente*3.3), y=P.y/Z.y, x=lado<.5?P.x/Z.x:1.-P.x/Z.x;
              float on=vnoise(vec2(y*2.6+p_semente*1.7,p_semente));
              float e=exp(-x*(9.-on*6.))*smoothstep(.12,.75,on+.15);
              float f2=exp(-pow((x-.2-.5*h11(p_semente+4.))*7.+sin(y*3.)*.4,2.))*.35*vnoise(vec2(y*1.7,p_semente+8.));
              vec3 q=e*vec3(1.6,.62,.14)+f2*vec3(1.3,.3,.2);
              r=1.-(1.-r)*exp(-q*p_vaza*.022);
            }
            vec2 w=uv-.5;
            r*=1.-p_vinheta*.01*smoothstep(.12,.62,dot(w,w)*1.25);
            r+=grao(1.35,p_quadro+p_semente)*p_grao*.0085*(1.15-.5*lum(r));
            o=vec4(clamp(r,0.,1.),c.a);
          }
        `,
      { T: a, H },
    );
  },
};
