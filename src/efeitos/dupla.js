import { faixa, opcoes, chave, cor, grupo, oculto, fase } from '../motor/contexto.js';
import { texturaDe } from '../motor/imagens.js';
import { GRAO, quadro24 } from './pecas.js';
const S = p => p.modo === 'Silhueta';
// Sem segunda foto, usa a própria imagem espelhada e ampliada, para o efeito funcionar já na primeira vez.
export default {
  id: 'dupla',
  nome: 'Dupla exposição',
  ref: 'Double exposure',
  cat: 'Fotografia',
  desc: 'Duas fotos no mesmo quadro. Escolha a segunda foto; sem ela, a imagem se sobrepõe a si mesma.',
  params: [
    { t: 'imagem', k: 'foto', n: 'Segunda foto', d: null },
    opcoes('modo', 'Como juntar', ['Silhueta', 'Clarear', 'Escurecer', 'Meio a meio'], 'Silhueta'),
    faixa('limiar', 'Corte da silhueta', 0, 100, 1, 50, '%', S),
    faixa('suave', 'Suavidade do corte', 1, 100, 1, 26, '%', S),
    chave('inverter', 'Usar as partes claras', false, S),
    cor('papel', 'Fundo', '#eee8de', S),
    faixa('mistura', 'Presença da segunda foto', 0, 100, 1, 78, '%'),
    faixa('luz', 'Exposição da segunda foto', -1.5, 1.5, 0.05, 0.2),
    chave('pb', 'Primeira foto em preto e branco', false),
    grupo('Encaixe da segunda foto'),
    faixa('escala', 'Escala', 50, 400, 1, 100, '%'),
    faixa('px', 'Posição X', 0, 100, 0.5, 50, '%'),
    faixa('py', 'Posição Y', 0, 100, 0.5, 50, '%'),
    faixa('rot', 'Rotação', -180, 180, 1, 0, '°'),
    chave('espelhar', 'Espelhar', false),
    faixa('grao', 'Grão', 0, 100, 1, 22, '%'),
    oculto('anda'),
    oculto('quadro'),
    grupo('Animação'),
    faixa('vel', 'Segunda foto em movimento', 0, 1, 0.01, 0.15),
  ],
  anima: (v, t, o) => ({ anda: fase(v.vel, t, o), quadro: quadro24(t) }),
  mexe: v => v.vel > 0 && v.mistura > 0,
  alca: { x: 'px', y: 'py', de: v => v / 100, para: v => v * 100 },
  modelos: [
    ['Silhueta', {}],
    ['Filme', { modo: 'Clarear', mistura: 70 }],
    ['Sombra', { modo: 'Escurecer', mistura: 80 }],
    ['Memória', { modo: 'Meio a meio', pb: true, mistura: 55 }],
    ['Recorte claro', { inverter: true, papel: '#14131a', limiar: 55 }],
  ],
  render(ctx) {
    const F = texturaDe(ctx.m, ctx.p.foto),
      X = F || ctx.mips(),
      B = ctx.desfocar(ctx.src, 1.4 * ctx.u);
    return ctx.passe(
      GRAO +
        `
          uniform sampler2D X,B;
          uniform float propria;
          uniform vec2 tx;
          void main() {
            vec4 c=texture(T,uv);
            float a=p_anda*TAU;
            vec2 q=uv*R-vec2(p_px,p_py)*.01*R-vec2(sin(a)*26.,(1.-cos(a))*9.)*U;
            q=rot(-radians(p_rot+sin(a)*1.5))*q;
            if((p_espelhar>.5)!=(propria>.5)) q.x=-q.x;
            float cob=max(R.x/tx.x,R.y/tx.y)*p_escala*.01*(1.+.03*(1.-cos(a)))*(propria>.5?1.7:1.);
            vec2 w=q/(cob*tx)+.5;
            vec4 z=textureLod(X,espelha(w),max(0.,-log2(cob)));
            vec3 s=srgb2lin(mix(vec3(1.),clamp(z.rgb,0.,1.),z.a))*exp2(p_luz);
            s=lin2srgb(s/(1.+max(p_luz,0.)*s*.25));
            s=clamp(s,0.,1.);
            vec3 b=p_pb>.5?vec3(lum(c.rgb)):c.rgb;
            float k=p_mistura*.01;
            vec3 r;
            int m=int(p_modo);
            if(m==0) {
              float v=lum(texture(B,uv).rgb);
              if(p_inverter>.5) v=1.-v;
              float L=p_limiar*.01, h=p_suave*.005+.01;
              float si=1.-smoothstep(L-h,L+h,v);
              vec3 d=1.-(1.-s*k)*(1.-(p_inverter>.5?b*.55:b*mix(1.,.6,k)));
              r=mix(p_papel,d,si);
            } else if(m==1) r=1.-(1.-b)*(1.-s*k);
            else if(m==2) r=b*mix(vec3(1.),s,k);
            else r=mix(b,s,k);
            r+=grao(1.3,p_quadro)*p_grao*.0085;
            o=vec4(clamp(r,0.,1.),m==0?1.:c.a);
          }
        `,
      { X, B, propria: F ? 0 : 1, tx: [X.w, X.h] },
    );
  },
};
