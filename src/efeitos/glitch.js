import { faixa, semente, grupo } from '../motor/contexto.js';
const GLSL = `
  vec4 am(vec2 u) { return texture(T, vec2(fract(u.x),clamp(u.y,0.,1.))); }
  void main() {
    float s=floor(p_semente)*7.13;
    vec2 q=uv;
    float sr=p_rgb*(.7+.6*h11(s+1.)), amp=0., lin=0.;
    if(p_pulo>0.) q.y=fract(q.y+p_pulo*(.15+.85*h11(s+2.)));
    if(p_agita>0.) q.x+=(h11(s+3.)-.5)*p_agita*2.;
    if(p_onda>0.) { float w=vnoise(vec2(q.y*9.,s))-.5+.5*(vnoise(vec2(q.y*31.,s+4.))-.5); q.x+=w*p_onda*.35; }
    if(p_varre>0.) {
      float l=floor(q.y*R.y/max(1.,U*1.6));
      float j=h11(l*.731+s)*2.-1.;
      q.x+=j*pow(abs(j),1.5)*p_varre*1.6;
    }
    if(p_faixa>0.) {
      float l=floor(q.y*170.);
      float a=h11(l+s*1.7), g=h11(floor(l/3.)+s);
      float j=(a*.6+g*.4);
      amp=p_faixa*1.7*(.5+.5*smoothstep(1.-p_faixa*1.4,1.,j))*mix(.35,1.,g);
      lin=l;
      if(j>1.-p_faixa*.3) q.x+=(h11(l*3.1+s)-.5)*.16*(.3+p_faixa);
    }
    if(p_linha>0.) {
      float y=0.;
      for(int i=0;i<2;i++) {
        float n=i==0?17.:41.;
        float l=floor(q.y*n+h11(s+float(i))*5.);
        float a=h11(l*1.37+s+float(i)*9.);
        if(a>1.-p_linha*.26) {
          float x=floor(q.x*mix(2.,9.,h11(l+s)));
          y+=(h11(x*2.3+l+s)-.5)*.5;
          sr+=.01*p_linha;
        }
      }
      q.x+=y;
    }
    if(p_bloco>0.) {
      for(int i=0;i<2;i++) {
        vec2 g=i==0?vec2(8.,9.):vec2(17.,23.);
        vec2 id=floor(q*g);
        float a=h21(id+s+float(i)*50.);
        if(a>1.-p_bloco*.16) { vec2 d=h22(id*1.3+s)-.5; q+=d*vec2(.32,.06); }
      }
    }
    if(p_ladrilho>0.) {
      vec2 g=vec2(20.,20.*R.y/R.x);
      vec2 id=floor(q*g);
      if(h21(id+s*2.)>1.-p_ladrilho*.09) q+=(h22(id+s)-.5)*vec2(1.2,.8);
    }
    vec4 c;
    c.r=am(q+vec2(sr,0.)).r;
    vec4 m=am(q);
    c.g=m.g;
    c.b=am(q-vec2(sr,0.)).b;
    c.a=m.a;
    if(amp>0.) {
      vec3 z=vec3(0.);
      for(int i=0;i<7;i++) {
        float f=(h11(lin*1.7+float(i)*13.1+s)-.5)*.17*amp;
        z+=vec3(am(q+vec2(f+sr,0.)).r,am(q+vec2(f,0.)).g,am(q+vec2(f-sr,0.)).b);
      }
      c.rgb=mix(c.rgb,z/7.,min(1.,amp*3.));
    }
    if(p_ruido>0.) {
      vec2 g=floor(uv*R/max(1.,U));
      float n=h21(g+s)*.75+h21(vec2(g.y,s))*.07+h21(g.yx+s*3.)*.18;
      c.rgb=mix(c.rgb,c.rgb*(.35+n*1.35)+ (n-.5)*.28,p_ruido*1.4);
    }
    o=vec4(clamp(c.rgb,0.,1.),c.a);
  }
`;
export default {
  id: 'glitch',
  nome: 'Glitch digital',
  ref: 'Super-G',
  cat: 'Sinal e tela',
  desc: 'Dez interferências independentes, da franja sutil ao sinal destruído.',
  params: [
    semente('semente', 'Instante da falha', 1),
    faixa('rgb', 'Separação RGB', 0, 0.1, 0.001, 0.012),
    faixa('faixa', 'Faixas digitais', 0, 1, 0.01, 0.2),
    faixa('bloco', 'Blocos de imagem', 0, 1, 0.01, 0.3),
    faixa('linha', 'Blocos de linhas', 0, 1, 0.01, 0.2),
    faixa('varre', 'Oscilação da varredura', 0, 0.5, 0.005, 0),
    faixa('pulo', 'Pulo de tela', 0, 1, 0.01, 0),
    faixa('agita', 'Agitação de tela', 0, 0.2, 0.002, 0),
    faixa('ladrilho', 'Ladrilhos soltos', 0, 0.5, 0.01, 0.1),
    faixa('onda', 'Ondulação', 0, 0.5, 0.01, 0),
    faixa('ruido', 'Ruído analógico', 0, 0.5, 0.01, 0.1),
    grupo('Animação'),
    faixa('vel', 'Falhas por segundo', 0, 24, 1, 8),
  ],
  anima: (v, t) => ({ semente: v.semente + Math.floor(t * v.vel) }),
  mexe: v => v.vel > 0,
  modelos: [
    ['Sutil', { rgb: 0.005, faixa: 0.06, bloco: 0, linha: 0, ladrilho: 0, ruido: 0.04 }],
    ['Cyberpunk', { rgb: 0.022, faixa: 0.3, linha: 0.5, bloco: 0.4 }],
    ['Sinal perdido', { varre: 0.12, onda: 0.3, ruido: 0.35, faixa: 0.4, rgb: 0.03 }],
  ],
  glsl: GLSL,
};
