import { faixa, opcoes, semente } from '../motor/contexto.js';
const so =
    (...m) =>
    p =>
      m.includes(p.modo),
  faixas = so('Canelado', 'Orgânico', 'Ondulado');
const GLSL = `
  uniform sampler2D B;
  vec4 am(vec2 u) { return texture(B, espelha(u)); }
  void main() {
    int m=int(p_modo);
    vec2 px=uv*R;
    float som=0., luz=0.;
    vec2 q=uv;
    if(m==0) {
      vec2 c=px-R*.5;
      float r=length(c), rm=p_raio*.985*min(R.x,R.y), n=floor(p_camadas);
      if(r<rm) {
        float k=r/rm*n, i=floor(k), f=k-i;
        float a=-p_rotacao*TAU*(n-i)/n;
        float d=(p_desloc)/25.;
        float rr=r+(f-.5)*rm/n*d*2.2+sin(k*PI)*rm*d*.12;
        a+=d*sin(i*2.4)*1.6;
        vec2 z=rot(a)*(c/max(r,1e-3)*rr);
        q=(z+R*.5)/R;
        float ls=p_sombraL*rm, ld=p_brilhoL*rm;
        float db=(1.-f)*rm/n, da=f*rm/n;
        vec2 dir=c/max(r,1e-3);
        float lad=dot(dir,normalize(vec2(-.6,-.8)));
        som=p_sombra*.55*exp(-da/max(ls*.3,.5))*(.55-.45*lad);
        luz=p_brilho*exp(-db/max(ld*.35,.5))*(.55+.45*lad);
      } else { som=p_sombra*.35*exp(-(r-rm)/max(p_sombraL*rm*.4,.5)); }
    } else if(m==1) {
      float s=p_semente*17.;
      vec2 d=vec2(0.);
      float I=p_inten/25.;
      for(int i=0;i<3;i++) {
        float e=float(i);
        vec2 g=vec2(mix(5.,14.,h11(s+e)),mix(14.,46.,h11(s+e+9.)));
        float ln=floor(uv.y*g.y);
        vec2 id=vec2(floor(uv.x*g.x+h11(ln+s)*3.),ln);
        vec2 h=h22(id+s+e*31.);
        if(h.x<.12+.36*I) d+=vec2((h.y-.5)*(.05+.42*I),0.)/(1.+e*.6);
      }
      q=uv+d;
    } else {
      float an=radians(p_angulo);
      vec2 e=vec2(cos(an),sin(an)), t=vec2(-e.y,e.x);
      float x=dot(px-R*.5,e), y=dot(px-R*.5,t), M=max(R.x,R.y);
      float larg=M*mix(.004,.032,p_tamanho*p_tamanho*.9+p_tamanho*.1);
      x+=p_desl*larg*4.;
      if(m==3) { x+= (vnoise(vec2(x/larg*.35,1.))-.5)*larg*3.; }
      if(m==4) { x+=sin(y/M*TAU*7.)*larg*2.2; }
      float k=x/larg, i=floor(k), f=k-i-.5;
      float amp=p_distorcao*larg*5.;
      if(m==3) amp*=mix(.35,1.6,h11(i+7.));
      float d=f*amp;
      if(m==3) d=sin(f*PI)*.5*amp;
      q=(px+e*d)/R;
      som=p_sombraF*smoothstep(.12,.5,f)*.55;
      luz=p_brilhoF*smoothstep(.36,.5,-f)*.6*(1.-smoothstep(.47,.5,-f)*.5);
    }
    vec4 c=am(q);
    c.rgb*=1.-som;
    c.rgb+=(1.-c.rgb)*luz;
    o=vec4(clamp(c.rgb,0.,1.),c.a);
  }
`;
export default {
  id: 'vidro',
  nome: 'Vidro',
  ref: 'Glassify',
  cat: 'Distorção',
  desc: 'Refração de vidro canelado, prismas concêntricos e cortes.',
  params: [
    opcoes('modo', 'Tipo de vidro', ['Radial', 'Estilhaço', 'Canelado', 'Orgânico', 'Ondulado'], 'Canelado'),
    faixa('camadas', 'Camadas', 1, 25, 1, 10, '', so('Radial')),
    faixa('desloc', 'Deslocamento', 0, 25, 1, 0, '', so('Radial')),
    faixa('rotacao', 'Rotação', 0, 1, 0.01, 0.2, '', so('Radial')),
    faixa('raio', 'Raio', 0.1, 0.7, 0.01, 0.3, '', so('Radial')),
    faixa('sombra', 'Sombra', 0, 1, 0.01, 0.3, '', so('Radial')),
    faixa('sombraL', 'Largura da sombra', 0.001, 0.05, 0.001, 0.03, '', so('Radial')),
    faixa('brilho', 'Reflexo', 0, 1, 0.01, 0.3, '', so('Radial')),
    faixa('brilhoL', 'Largura do reflexo', 0.001, 0.05, 0.001, 0.01, '', so('Radial')),
    semente('semente', 'Semente', 1, so('Estilhaço')),
    faixa('inten', 'Intensidade', 1, 25, 1, 4, '', so('Estilhaço')),
    faixa('tamanho', 'Tamanho das faixas', 0, 1, 0.01, 0.6, '', faixas),
    faixa('angulo', 'Ângulo', 0, 360, 1, 0, '°', faixas),
    faixa('distorcao', 'Distorção', 0, 1, 0.01, 0.5, '', faixas),
    faixa('desl', 'Deslocamento', -1, 1, 0.01, 0, '', faixas),
    faixa('desfoque', 'Desfoque', 0, 1, 0.01, 0, '', faixas),
    faixa('sombraF', 'Sombra nas junções', 0, 1, 0.01, 0.15, '', faixas),
    faixa('brilhoF', 'Reflexo nas junções', 0, 1, 0.01, 0.1, '', faixas),
  ],
  modelos: [
    ['Prisma radial', { modo: 'Radial' }],
    ['Box de banheiro', { modo: 'Canelado', tamanho: 0.9, distorcao: 0.6, desfoque: 0.15, sombraF: 0.3, brilhoF: 0.25 }],
    ['Ondas', { modo: 'Ondulado', tamanho: 0.7 }],
    ['Estilhaço', { modo: 'Estilhaço', inten: 8 }],
  ],
  render(ctx) {
    const B = ctx.p.desfoque > 0 && faixas(ctx.p) ? ctx.desfocar(ctx.src, ctx.p.desfoque * 14 * ctx.u) : ctx.src;
    return ctx.passe(GLSL, { B });
  },
};
