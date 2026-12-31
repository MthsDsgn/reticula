import { faixa, opcoes, cor } from '../motor/contexto.js';
export default {
  id: 'pincelada',
  nome: 'Pinceladas',
  ref: 'BrushKit',
  cat: 'Textura',
  desc: 'Repinta a imagem com pinceladas que acompanham os contornos.',
  params: [
    opcoes('estilo', 'Fluxo', ['Seguir contornos', 'Diagonal', 'Redemoinho'], 'Seguir contornos'),
    faixa('dens', 'Densidade', 20, 260, 1, 96),
    faixa('compr', 'Comprimento', 0.2, 3, 0.05, 1.35, '×'),
    faixa('larg', 'Largura', 10, 100, 1, 55, '%'),
    faixa('dir', 'Direção', -180, 180, 1, -25, '°'),
    faixa('detalhe', 'Seguir detalhes', 0, 100, 1, 70, '%'),
    faixa('rug', 'Rugosidade', 0, 100, 1, 40, '%'),
    faixa('varc', 'Variação de cor', 0, 100, 1, 25, '%'),
    faixa('mistura', 'Mistura', 0, 100, 1, 85, '%'),
    cor('tela', 'Cor da tela', '#e6d4ad'),
  ],
  modelos: [
    ['Óleo', { dens: 120, compr: 2.6, larg: 90, mistura: 100, rug: 60 }],
    ['Impressionista', { dens: 70, compr: 1.8, larg: 75, varc: 60, mistura: 100 }],
    ['Riscado', { estilo: 'Diagonal', larg: 22, compr: 3, dens: 110 }],
    ['Vento estrelado', { estilo: 'Redemoinho', compr: 3, larg: 60, dens: 80, mistura: 100 }],
  ],
  render(ctx) {
    const cel = ctx.w / ctx.p.dens,
      B = ctx.desfocar(ctx.src, Math.max(0.6, cel * 0.32));
    ctx.mips();
    return ctx.passe(
      `
        uniform sampler2D B;
        uniform float cel;
        float l(vec2 u) { return lum(texture(B,clamp(u,0.,1.)).rgb); }
        float angulo(vec2 id, vec2 c) {
          float b=radians(p_dir);
          int e=int(p_estilo);
          if(e==1) return b+(h21(id+2.)-.5)*.12;
          if(e==2) { vec2 v=c-R*.5; return atan(v.y,v.x)+PI*.5+b+length(v)/max(R.x,R.y)*1.5; }
          vec2 d=vec2(cel*.6)/R, u=c/R;
          vec2 g=vec2(l(u+vec2(d.x,0.))-l(u-vec2(d.x,0.)),l(u+vec2(0.,d.y))-l(u-vec2(0.,d.y)));
          float m=length(g);
          float a=atan(g.y,g.x)+PI*.5;
          float w=smoothstep(.002,.05,m*p_detalhe/70.)*step(.5,p_detalhe);
          vec2 va=vec2(cos(2.*a),sin(2.*a))*w+vec2(cos(2.*b),sin(2.*b))*(1.-w)*.6;
          return atan(va.y,va.x)*.5+(h21(id+2.)-.5)*.25;
        }
        void main() {
          vec4 org=texture(T,uv);
          vec2 q=uv*R/cel, id0=floor(q);
          vec3 loc=media(uv,vec2(cel*1.3)).rgb;
          vec4 best=vec4(mix(loc,p_tela,.4),0.);
          float pr=-1., som=0.;
          int K=p_compr>1.6?2:1;
          for(int y=-K;y<=K;y++)for(int x=-K;x<=K;x++) {
            vec2 id=id0+vec2(x,y);
            vec2 c=(id+.5+(h22(id)-.5)*.14);
            float a=angulo(id,c*cel);
            vec2 d=rot(a)*(q-c);
            float L=.54*p_compr*mix(.8,1.1,h21(id+5.)), W=.74*p_larg/100.*mix(.92,1.08,h21(id+6.));
            float rug=p_rug/100.;
            float fio=vnoise(vec2(d.y/W*5.+h21(id)*50.,d.x*1.3));
            float dd=sdCaixa(d,vec2(max(L-W*.55,.02),W*.45))-W*.55;
            dd+=rug*(fio-.5)*.16+rug*smoothstep(L*.3,L,abs(d.x))*(fio)*.14;
            float cb=cobre(dd*cel);
            float z=h21(id+11.)+cb*.001;
            if(cb>.01 && z>pr) {
              vec4 m=media(c*cel/R,vec2(cel*.6));
              vec3 k=m.rgb;
              vec3 v=h32(id+9.)-.5;
              k+=v*p_varc/100.*.1+(v.x)*p_varc/100.*.16;
              k*=1.+(fio-.5)*rug*.34;
              k*=1.+smoothstep(W*.2,W,abs(d.y))*rug*.12*sign(-d.y);
              vec3 ant=best.rgb;
              float an=best.a;
              best=vec4(mix(ant,k,cb),max(an,cb));
              pr=z;
            }
          }
          vec3 r=best.rgb;
          o=vec4(clamp(mix(org.rgb,r,p_mistura/100.),0.,1.),org.a);
        }
      `,
      { B, cel },
    );
  },
};
