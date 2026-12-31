import { faixa, opcoes, chave, cor, gradiente, grupo, oculto, fase } from '../motor/contexto.js';
import { MAPAS } from './recolorir.js';
// Cada linha é uma curva cuja altura vem da luz da foto. O shader percorre, para cada pixel, só as linhas que podem
// passar por ele, de trás para a frente. Pintar o fundo abaixo de cada curva esconde as que ficam atrás.
export default {
  id: 'ruttetra',
  nome: 'Linhas em relevo',
  ref: 'Rutt-Etra',
  cat: 'Sinal e tela',
  desc: 'A foto vira linhas que sobem onde há luz, como no sintetizador de vídeo Rutt-Etra dos anos 70.',
  params: [
    faixa('linhas', 'Quantidade de linhas', 12, 240, 1, 92),
    faixa('altura', 'Altura do relevo', -100, 100, 1, 34, '%'),
    faixa('esp', 'Espessura', 0.4, 8, 0.1, 1.6),
    faixa('suave', 'Suavizar o relevo', 0, 30, 0.5, 3),
    faixa('contraste', 'Contraste', 0.5, 2.5, 0.01, 1.1, '×'),
    chave('esconde', 'Esconder as linhas de trás', true),
    opcoes('modoCor', 'Cor das linhas', ['Original', 'Sólida', 'Mapa de tons'], 'Original'),
    cor('tinta', 'Tinta', '#ffffff', p => p.modoCor === 'Sólida'),
    gradiente('mapa', 'Gradiente (sombra → luz)', MAPAS[11][1], MAPAS, p => p.modoCor === 'Mapa de tons'),
    faixa('ganho', 'Brilho das linhas', 0, 200, 1, 115, '%'),
    cor('fundo', 'Cor de fundo', '#000000'),
    faixa('glow', 'Brilho difuso', 0, 100, 1, 35, '%'),
    oculto('fasea'),
    grupo('Animação'),
    faixa('onda', 'Ondulação', 0, 100, 1, 25, '%'),
    faixa('vel', 'Velocidade da onda', -2, 2, 0.05, 0.4),
  ],
  anima: (v, t, o) => ({ fasea: fase(v.vel, t, o) }),
  mexe: v => v.vel !== 0 && v.onda > 0,
  modelos: [
    ['Sintetizador', {}],
    ['Fósforo verde', { modoCor: 'Sólida', tinta: '#5cff9a', fundo: '#02100a', glow: 60 }],
    ['Sinal de rádio', { modoCor: 'Sólida', linhas: 64, altura: 48, esp: 2.2, suave: 6, glow: 0 }],
    ['Neon', { modoCor: 'Mapa de tons', linhas: 120, altura: 55, glow: 70 }],
    ['Só linhas', { esconde: false, linhas: 150, altura: 25, esp: 1 }],
  ],
  render(ctx) {
    const { p } = ctx,
      B = ctx.mips(ctx.passe(`void main(){ o=texture(T,uv); }`, { T: ctx.desfocar(ctx.src, Math.max(0.6, p.suave * ctx.u)) })),
      sm = ctx.w < ctx.h ? ctx.w : ctx.h;
    const a = ctx.passe(
      `
        uniform sampler2D B;
        uniform float sm;
        float alt(float x,float y) {
          float v=(lum(texture(B,clamp(vec2(x,y),0.,1.)).rgb)-.5)*p_contraste+.5;
          return clamp(v,0.,1.);
        }
        void main() {
          float s=R.y/p_linhas, A=abs(p_altura)*.0045*sm, sg=p_altura<0.?-1.:1., on=p_onda*.0004*R.y, y=uv.y*R.y, e=max(p_esp*U,.7)*.5, dx=max(1.,U)/R.x;
          float x=uv.x, folga=A*.7+on*2.+e*4.;
          int k0=int(floor((y-folga)/s))-1, k1=int(ceil((y+folga)/s))+1;
          vec3 c=p_fundo;
          if(k1-k0>150) k0=k1-150;
          for(int k=k0;k<=k1;k++) {
            float yk=(float(k)+.5)*s, v=yk/R.y;
            float w=on*(sin(v*17.+x*7.+p_fasea*TAU)-sin(v*17.+x*7.)), h=alt(x,v), hd=alt(x+dx,v), he=alt(x-dx,v);
            float cy=yk+A*sg*(.4-h)+w;
            float inc=(hd-he)*A/(2.*dx*R.x);
            float d=y-cy;
            if(p_esconde>.5) c=mix(c,p_fundo,clamp(d+.5,0.,1.));
            float l=clamp(e+.5-abs(d)/sqrt(1.+inc*inc),0.,1.);
            if(l<=0.) continue;
            vec3 q;
            if(p_modoCor<.5) q=texture(B,clamp(vec2(x,v),0.,1.)).rgb*1.1+.08;
            else if(p_modoCor<1.5) q=p_tinta*(.6+.4*h);
            else q=rampa(p_mapa,p_mapa_n,h*.85+.15);
            c=mix(c,clamp(q*p_ganho*.01,0.,1.),l*min(1.,p_esp*U*1.4+.15));
          }
          o=vec4(c,max(texture(T,uv).a,step(.5,p_esconde)));
        }
      `,
      { B, sm },
    );
    if (p.glow <= 0) return a;
    return ctx.passe(
      `
        uniform sampler2D G,H;
        void main() {
          vec4 c=texture(T,uv);
          vec3 g=(max(texture(G,uv).rgb-p_fundo,0.)*1.3+max(texture(H,uv).rgb-p_fundo,0.)*1.2)*p_glow*.012;
          o=vec4(1.-(1.-c.rgb)*exp(-g),c.a);
        }
      `,
      { T: a, G: ctx.desfocar(a, 3 * ctx.u), H: ctx.desfocar(a, 11 * ctx.u) },
    );
  },
};
