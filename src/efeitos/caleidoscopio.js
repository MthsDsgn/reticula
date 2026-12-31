import { faixa, opcoes, grupo, fase } from '../motor/contexto.js';
export default {
  id: 'caleidoscopio',
  nome: 'Caleidoscópio',
  ref: 'Kaleido',
  cat: 'Distorção',
  desc: 'Setores espelhados, repetidos ou em cata-vento ao redor de um centro.',
  mips: true,
  params: [
    opcoes('estilo', 'Estilo', ['Espelho', 'Repetição', 'Cata-vento'], 'Espelho'),
    faixa('seg', 'Setores', 3, 24, 1, 8),
    faixa('cx', 'Centro X', 0, 100, 0.5, 50, '%'),
    faixa('cy', 'Centro Y', 0, 100, 0.5, 50, '%'),
    faixa('giro', 'Rotação', -180, 180, 1, 0, '°'),
    faixa('fatia', 'Girar amostra', -180, 180, 1, 0, '°'),
    faixa('zoom', 'Zoom', 0.25, 3, 0.01, 1.15, '×'),
    faixa('distorcao', 'Distorção', 0, 100, 1, 8, '%'),
    faixa('mistura', 'Mistura', 0, 100, 1, 100, '%'),
    grupo('Animação'),
    faixa('vel', 'Velocidade da rotação', -2, 2, 0.05, 0.3, '×'),
  ],
  anima: (v, t, o) => ({ giro: v.giro + (360 / v.seg) * fase(v.vel, t, o) }),
  mexe: v => v.vel !== 0,
  alca: { x: 'cx', y: 'cy', de: v => v / 100, para: v => v * 100 },
  modelos: [
    ['Mandala', { seg: 12 }],
    ['Estrela', { seg: 5, zoom: 0.8 }],
    ['Cata-vento', { estilo: 'Cata-vento', seg: 10 }],
    ['Líquido', { distorcao: 70 }],
  ],
  glsl: `
    void main() {
      vec4 org=texture(T,uv);
      float mi=min(R.x,R.y);
      vec2 p=(uv-.5)*R/mi;
      float D=p_distorcao/100.;
      float r=length(p), a=atan(p.y,p.x)-radians(p_giro);
      a+=D*(sin(r*14.+a*3.)*.16+sin(r*31.-a*2.)*.05);
      r*=1.+D*.18*sin(a*p_seg+r*9.);
      int e=int(p_estilo);
      if(e==2) a+=r*2.2;
      float k=TAU/p_seg;
      float i=floor(a/k);
      float f=a-i*k;
      if(e==0) f=abs(f-k*.5);
      if(e==2) r*=1.+.12*f/k;
      f+=radians(p_fatia);
      vec2 q=vec2(cos(f),-sin(f))*r/p_zoom;
      vec2 u=vec2(p_cx,p_cy)/100.+q*mi/R;
      vec4 c=textureLod(T,espelha(u),max(0.,log2(1./p_zoom)));
      o=mix(org,c,p_mistura/100.);
    }
  `,
};
