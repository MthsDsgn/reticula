import { faixa, chave, semente, grupo, fase, oculto } from '../motor/contexto.js';
const A = p => p.analog,
  D = p => p.digital,
  C = p => p.crt,
  B = p => p.bloom;
const GLSL = `
  uniform sampler2D G;
  float s;
  vec4 am(vec2 u) {
    vec4 c=texture(T,clamp(u,0.,1.));
    vec2 e=abs(u-.5)-.5;
    return c*vec4(vec3(1.-step(0.,max(e.x,e.y))),1.);
  }
  vec2 sinal(vec2 u) {
    if(p_analog>.5) {
      float k=p_aInt;
      float j=(vnoise(vec2(u.y*60.,s*3.))-.5)*.012*k;
      float o1=(fbm(vec2(u.y*5.+s,s*1.7))-.5);
      j+=o1*o1*sign(o1)*k*1.1;
      float f=fract(s*.37+p_rastreio*.1);
      float b=exp(-pow((u.y-f)*16.,2.));
      j+=b*(vnoise(vec2(u.y*120.,s*9.))-.35)*.16*k;
      u.x+=j;
    }
    return u;
  }
  void main() {
    s=p_semente*1.618;
    float sd=floor(p_semente*5.+.01);
    vec2 u=uv;
    float fora=0., vin=1.;
    if(p_crt>.5) {
      vec2 c=uv*2.-1.;
      vec2 d=c.yx*c.yx;
      c*=1.+d*vec2(p_curva*.32,p_curva*.38)+p_curva*.06;
      u=c*.5+.5;
      vec2 e=abs(u-.5)-.5;
      fora=smoothstep(-1.2/R.y,1.2/R.y,max(e.x,e.y));
      vec2 v=u*(1.-u);
      vin=pow(sat1(v.x*v.y*16.),p_vinheta*.9);
    }
    vec2 q=sinal(u);
    float ca=p_analog>.5?p_ca*.045:0.;
    vec3 cor=vec3(0.);
    if(p_digital>.5) {
      for(int i=0;i<3;i++) {
        float fi=float(i);
        vec2 g=vec2(mix(3.,9.,h11(sd+fi)),mix(14.,40.,h11(sd+fi+5.)));
        vec2 id=floor(u*g+vec2(h11(sd+fi*3.)*4.,0.));
        float a=h21(id+sd*7.+fi*19.);
        if(a>1.-p_cobertura*.11) {
          vec2 h=h22(id+sd);
          q.x+=(h.x-.5)*.3;
          if(h.y>.6) q.y=floor(q.y*g.y)/g.y;
          if(h.y<.25) cor+=(h32(id+sd)-.5)*.6;
          ca+=.012*h.x;
        }
      }
    }
    vec4 m=am(q);
    vec3 c=vec3(am(q+vec2(ca,0.)).r,m.g,am(q-vec2(ca,0.)).b);
    if(p_analog>.5) { vec3 b2=am(q+vec2(ca*1.8+.004*p_aInt,0.)).rgb; c=mix(c,max(c,b2*.8),.3*p_aInt); }
    c+=cor;
    if(p_mono>.5) c=vec3(sat1((lum(c)-.5)*1.25+.5));
    if(p_bloom>.5) c+=texture(G,u).rgb*p_bInt*.6;
    if(p_ruido>0.) {
      vec2 g=floor(uv*R/max(1.,U*1.1));
      float n=h21(g+s*31.+p_quadro*7.)-.5;
      c+=n*p_ruido*(.55+.5*(1.-lum(c)));
    }
    if(p_linhas>0.) {
      float y=u.y*p_freq+p_fase;
      float l=.5+.5*cos(y*TAU);
      c*=mix(1.,.12+1.05*l,p_linhas);
      c*=1.+p_linhas*.62;
    }
    if(p_mascara>0.) {
      float x=mod(floor(uv.x*R.x/max(1.,U*1.)),3.);
      vec3 k=vec3(x<.5,x>.5&&x<1.5,x>1.5);
      c*=mix(vec3(1.),k*1.7+.35,p_mascara);
    }
    c*=vin;
    o=vec4(mix(clamp(c,0.,1.),vec3(0.),fora),max(m.a,fora));
  }
`;
export default {
  id: 'crt',
  nome: 'Tela de tubo',
  ref: 'Scanline',
  cat: 'Sinal e tela',
  desc: 'Linhas de varredura, fita VHS, blocos corrompidos e curvatura de CRT.',
  params: [
    semente('semente', 'Instante do sinal', 3),
    faixa('freq', 'Linhas na tela', 40, 720, 2, 140),
    faixa('linhas', 'Intensidade das linhas', 0, 1, 0.01, 0.35),
    faixa('fase', 'Rolagem das linhas', 0, 1, 0.01, 0),
    faixa('ruido', 'Ruído', 0, 1, 0.01, 0.3),
    chave('mono', 'Monocromático', false),
    grupo('Analógico (VHS)'),
    chave('analog', 'Ativar', true),
    faixa('aInt', 'Intensidade', 0, 1, 0.01, 0.3, '', A),
    faixa('ca', 'Aberração cromática', 0, 1, 0.01, 0.3, '', A),
    faixa('rastreio', 'Posição do rastreio', 0, 10, 0.1, 3, '', A),
    grupo('Digital'),
    chave('digital', 'Ativar', true),
    faixa('cobertura', 'Cobertura dos blocos', 0, 1, 0.01, 0.12, '', D),
    grupo('Tubo (CRT)'),
    chave('crt', 'Ativar', true),
    faixa('curva', 'Curvatura', 0, 1, 0.01, 0.33, '', C),
    faixa('vinheta', 'Vinheta', 0, 1, 0.01, 0.3, '', C),
    faixa('mascara', 'Máscara de fósforo', 0, 1, 0.01, 0),
    grupo('Brilho difuso'),
    chave('bloom', 'Ativar', true),
    faixa('bInt', 'Intensidade', 0, 1, 0.01, 0.22, '', B),
    faixa('bRaio', 'Raio', 1, 40, 1, 12, '', B),
    faixa('bLim', 'Limiar', 0, 1, 0.01, 0.68, '', B),
    oculto('quadro'),
    grupo('Animação'),
    faixa('velL', 'Rolagem das linhas', -2, 2, 0.05, 0.4),
    faixa('velR', 'Velocidade do rastreio', 0, 3, 0.05, 1),
    faixa('ciclo', 'Duração do ciclo', 1, 10, 0.5, 5, ' s'),
    faixa('falha', 'Tempo com falha', 0, 100, 5, 60, '%'),
  ],
  anima(v, t, o) {
    const on = (t % v.ciclo) / v.ciclo < v.falha / 100;
    return {
      semente: v.semente + t * v.velR * 0.45,
      fase: v.fase + fase(v.velL, t, o),
      quadro: Math.floor(t * 24),
      analog: v.analog && on,
      digital: v.digital && on,
    };
  },
  modelos: [
    ['Completo', {}],
    ['Só VHS', { digital: false, aInt: 0.6, ca: 0.6, ruido: 0.3 }],
    ['Só digital', { analog: false, crt: false, linhas: 0, ruido: 0, cobertura: 0.35 }],
    ['Sutil', { digital: false, aInt: 0.08, ca: 0.12, curva: 0.18, ruido: 0.08, linhas: 0.3, bInt: 0.5 }],
    ['Vigilância', { mono: true, digital: false, ruido: 0.4, ca: 0, freq: 220 }],
  ],
  render(ctx) {
    let G = ctx.src;
    if (ctx.p.bloom) {
      G = ctx.desfocar(
        ctx.passe(`
          void main() { vec4 c=texture(T,uv); o=vec4(c.rgb*smoothstep(p_bLim-.1,p_bLim+.1,lum(c.rgb))*c.a,1.); }
        `),
        ctx.p.bRaio * ctx.u,
      );
    }
    return ctx.passe(GLSL, { G });
  },
};
