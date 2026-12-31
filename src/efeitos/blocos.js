import { faixa, chave } from '../motor/contexto.js';
export default {
  id: 'blocos',
  nome: 'Blocos de montar',
  ref: 'Blocks',
  cat: 'Mosaico',
  desc: 'Mosaico de peças plásticas com pinos em relevo e sombras laterais.',
  mips: true,
  params: [
    faixa('tam', 'Tamanho da peça', 6, 120, 1, 24),
    faixa('pino', 'Altura do pino', 0, 1.5, 0.01, 1),
    faixa('sombra', 'Sombras laterais', 0, 1.5, 0.01, 1),
    faixa('luz', 'Ângulo da luz', 0, 360, 1, 45, '°'),
    faixa('tons', 'Reduzir cores', 0, 12, 1, 0),
    chave('sat', 'Realçar plástico', false),
  ],
  modelos: [
    ['Retrato', { tam: 14 }],
    ['Peças grandes', { tam: 56 }],
    ['Liso', { pino: 0, sombra: 0.5 }],
    ['Caixa de peças', { tons: 5, sat: true, tam: 20 }],
  ],
  glsl: `
    void main() {
      float n=max(1.,round(R.x/max(p_tam*U,2.)));
      vec2 cel=vec2(R.x/n);
      vec2 q=uv*R/cel, id=floor(q), l=fract(q)-.5;
      vec4 m=media((id+.5)*cel/R,cel);
      vec3 c=m.rgb;
      if(p_sat>.5) {
        vec3 h=rgb2hsv(c);
        h.y=min(1.,h.y*1.35+.02);
        c=hsv2rgb(h);
      }
      if(p_tons>1.) c=floor(c*p_tons+.5)/p_tons;
      float px=1./cel.x;
      float a=radians(p_luz);
      vec2 L=vec2(-cos(a),-sin(a));
      vec2 e=.5-abs(l);
      float b=.06;
      float s=p_sombra;
      float tx=smoothstep(b,0.,e.x)*sign(l.x), ty=smoothstep(b,0.,e.y)*sign(l.y);
      float bor=dot(vec2(tx,ty),L);
      c*=1.+clamp(bor,-1.,1.)*s*(bor>0.?.28:.42);
      float vao=cobre((min(e.x,e.y)-.012)*cel.x);
      c*=1.-vao*.5*min(1.,s);
      float r=.31, d=length(l);
      vec2 dir=l/max(d,1e-3);
      float P=p_pino;
      vec2 so=l+L*.07*P;
      float proj=smoothstep(r+.05,r-.03,length(so))*smoothstep(r-px,r+px,d);
      c*=1.-proj*.42*min(1.,P)*s/max(s,.4);
      float an=smoothstep(r+px,r-px,d)*smoothstep(r-.085,r-.03,d);
      float lad=dot(dir,L);
      c+=an*max(lad,0.)*.42*P*(c*.6+.25);
      c*=1.-an*max(-lad,0.)*.45*min(P,1.2);
      float topo=smoothstep(r-.05,r-.08,d);
      c*=1.+topo*.05*P*(1.+dot(l,L)*2.);
      o=vec4(clamp(c,0.,1.),step(.02,m.a));
    }
  `,
};
