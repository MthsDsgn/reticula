// Arquivo JPEG estragado, com a conta de verdade: blocos de 8 × 8, cosseno discreto, arredondamento
// pela tabela de qualidade e erros que se acumulam dali em diante, como acontece num arquivo corrompido.
import { faixa, chave, semente, grupo, fase, oculto } from '../motor/contexto.js';
const ENTRA = `
  uniform vec2 org;
  void main() {
    vec2 q=uv;
    float l=log2(max(org.x/R.x,1.));
    vec4 c=SL(q,l);
    // a cor é guardada em metade da resolução
    vec4 k=SL((floor(uv*R/2.)*2.+1.)/R,l+1.);
    c.rgb=mix(vec3(1.),c.rgb,c.a); k.rgb=mix(vec3(1.),k.rgb,k.a);
    o=vec4(lum(c.rgb)-.5,(k.b-lum(k.rgb))*.564,(k.r-lum(k.rgb))*.713,1.);
  }
`;
const DCT = `
  uniform vec2 eixo;
  uniform float vai;
  void main() {
    ivec2 i=ivec2(uv*R), e=ivec2(eixo), b=i-(i%8)*e;
    int n=(i.x*e.x+i.y*e.y)%8;
    vec3 s=vec3(0.);
    for(int k=0;k<8;k++) {
      vec3 t=texelFetch(T,b+e*k,0).rgb;
      int f=vai>.5?n:k, x=vai>.5?k:n;
      float c=f==0?.35355339:.5;
      s+=t*c*cos((float(x)*2.+1.)*float(f)*PI/16.);
    }
    o=vec4(s,1.);
  }
`;
const QUANT = `
  uniform float s0;
  void main() {
    ivec2 i=ivec2(uv*R), f=i%8;
    vec3 c=texelFetch(T,i,0).rgb;
    float q=p_qualidade<50.?50./max(p_qualidade,1.):2.-p_qualidade/50.;
    // aproxima as tabelas do padrão: passos maiores nos detalhes finos
    float a=float(f.x+f.y), L=(10.+a*a*.75+a*3.)*q, K=(17.+a*a*1.6+a*6.)*q;
    vec3 passo=clamp(vec3(L,min(K,99.*q),min(K,99.*q)),1.,255.*8.)/255.;
    c=round(c/passo)*passo;
    // coeficientes trocados: padrões xadrez e listras dentro do bloco
    vec2 bl=floor(vec2(i/8));
    if(h21(bl+s0*3.1)<p_coef/100.*.35) {
      ivec2 al=ivec2(floor(h22(bl+s0+7.)*vec2(5.)));
      if(f==al) c+=(h32(bl+s0+3.)-.5)*vec3(2.6,1.6,1.6)*(.3+p_coef/100.);
      if(h21(bl+9.+s0)<.25) c*=step(a,1.);
    }
    o=vec4(c,1.);
  }
`;
const SAI = `
  uniform sampler2D A;
  uniform vec2 g;              // tamanho em blocos
  uniform float pos[24], anda[24], dy[24], dc[24], dr[24];
  uniform int n;
  void main() {
    vec2 px=uv*g*8.;
    ivec2 b=ivec2(px)/8;
    float s=float(b.y)*g.x+float(b.x), d=0.;
    vec3 k=vec3(0.);
    for(int i=0;i<n;i++) if(s>=pos[i]) { d+=anda[i]; k+=vec3(dy[i],dc[i],dr[i]); }
    float z=mod(s-d,g.x*g.y);
    vec2 de=vec2(mod(z,g.x),floor(z/g.x));
    ivec2 i=ivec2(floor(de))*8+ivec2(px)%8;
    vec3 c=texelFetch(A,i,0).rgb;
    if(p_grade>0.) { vec2 l=mod(px,8.); c.x+=(step(l.x,1.)+step(l.y,1.))*.08*p_grade/100.; }
    c+=k;
    vec3 r=vec3(c.x+.5+1.403*c.z,c.x+.5-.344*c.y-.714*c.z,c.x+.5+1.773*c.y);
    o=vec4(p_estoura>.5?fract(r):clamp(r,0.,1.),texture(T,uv).a);
  }
`;
const r = (a, b) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
export default {
  id: 'jpeg',
  nome: 'JPEG corrompido',
  ref: 'JPEG glitch databending artefato compressão',
  cat: 'Sinal e tela',
  desc: 'Compressão pesada e arquivo estragado: blocos, faixas deslocadas e cores que mudam do nada.',
  params: [
    faixa('qualidade', 'Qualidade', 1, 95, 1, 12, '%'),
    faixa('bloco', 'Tamanho do pixel', 0.5, 12, 0.5, 2),
    faixa('grade', 'Marcar os blocos', 0, 100, 1, 0, '%'),
    grupo('Arquivo estragado'),
    faixa('erros', 'Erros no arquivo', 0, 24, 1, 9),
    faixa('desvio', 'Deslocamento', 0, 100, 1, 40, '%', p => p.erros > 0),
    faixa('luz', 'Mudança de luz', 0, 100, 1, 30, '%', p => p.erros > 0),
    faixa('cor', 'Mudança de cor', 0, 100, 1, 50, '%', p => p.erros > 0),
    faixa('coef', 'Blocos estourados', 0, 100, 1, 15, '%'),
    chave('estoura', 'Cores dando a volta', false),
    semente('semente', 'Semente', 3),
    grupo('Animação'),
    faixa('vel', 'Falhas por segundo', 0, 15, 1, 3),
    oculto('volta', 0),
  ],
  modelos: [
    ['Arquivo estragado', {}],
    ['Só compressão', { erros: 0, coef: 0, qualidade: 3, bloco: 2.5, vel: 0 }],
    ['Muito estragado', { erros: 22, desvio: 80, luz: 55, cor: 90, coef: 40 }],
    ['Cores viradas', { estoura: true, luz: 80, cor: 80, qualidade: 20 }],
    ['Blocos grandes', { bloco: 7, qualidade: 6, erros: 6 }],
  ],
  mexe: p => p.vel > 0 && (p.erros > 0 || p.coef > 0),
  anima: (p, t, o) => ({ volta: Math.floor(fase(p.vel, t, o) + 1e-6) % Math.max(1, Math.round(p.vel * (o.dur || 1))) }),
  render(ctx) {
    const { p } = ctx,
      px = Math.max(1, p.bloco * ctx.u),
      g = [Math.max(1, Math.ceil(ctx.w / px / 8)), Math.max(1, Math.ceil(ctx.h / px / 8))],
      op = { w: g[0] * 8, h: g[1] * 8, tipo: 'exato' },
      s0 = p.semente * 7.3 + p.volta * 1.7;
    let t = ctx.passe(ENTRA, { T: ctx.mips(), org: [ctx.w, ctx.h] }, op);
    t = ctx.passe(DCT, { T: t, eixo: [1, 0], vai: 1 }, op);
    t = ctx.passe(DCT, { T: t, eixo: [0, 1], vai: 1 }, op);
    t = ctx.passe(QUANT, { T: t, s0 }, op);
    t = ctx.passe(DCT, { T: t, eixo: [1, 0], vai: 0 }, op);
    t = ctx.passe(DCT, { T: t, eixo: [0, 1], vai: 0 }, op);
    const n = p.erros,
      total = g[0] * g[1],
      F = f => Float32Array.from({ length: 24 }, (_, i) => f(i)),
      m = (i, k) => r(i + 1, s0 + k) - 0.5;
    // erros em pares: o segundo desfaz parte do primeiro, então o estrago fica em faixas
    return ctx.passe(SAI, {
      A: t,
      g,
      n,
      pos: F(i => Math.floor((i % 2 ? r(i, s0) + 0.02 + 0.13 * r(i + 1, s0 + 5) : r(i + 1, s0)) * total)),
      anda: F(i => Math.round((i % 2 ? -m(i - 1, 1) : m(i, 1)) * g[0] * (p.desvio / 100))),
      dy: F(i => (i % 2 ? -m(i - 1, 2) : m(i, 2)) * 0.7 * (p.luz / 100)),
      dc: F(i => (i % 2 ? -m(i - 1, 3) : m(i, 3)) * 0.8 * (p.cor / 100)),
      dr: F(i => (i % 2 ? -m(i - 1, 4) : m(i, 4)) * 0.8 * (p.cor / 100)),
    });
  },
};
