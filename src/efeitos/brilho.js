import { faixa, opcoes, cor, chave, grupo, fase, oculto } from '../motor/contexto.js';
const ACESO = `
  void main() {
    vec4 c=texture(T,uv);
    float l=p_fonte<.5?lum(c.rgb):max(max(c.r,c.g),c.b);
    float a=smoothstep(p_limiar/100.-p_passagem/200.,p_limiar/100.+p_passagem/200.+.001,l)*c.a;
    vec3 t=p_tinta<.5?mix(vec3(lum(c.rgb)),c.rgb,p_sat/100.):p_cor*l;
    o=vec4(srgb2lin(clamp(t,0.,1.))*a,1.);
  }
`;
const SOMA = `
  uniform sampler2D A, B, C;
  uniform float pulso;
  void main() {
    vec4 b=texture(T,uv);
    float q=p_queda/100.;
    vec3 g=texture(A,uv).rgb*mix(.9,.25,q)+texture(B,uv).rgb*mix(.35,.5,q)+texture(C,uv).rgb*mix(.12,.75,q);
    g*=p_forca/100.*pulso*.75;
    vec3 base=srgb2lin(clamp(b.rgb,0.,1.))*b.a*(1.-p_escurece/100.);
    if(p_so>.5) base=vec3(0.);
    vec3 s=p_junta<.5?base+g:1.-(1.-clamp(base,0.,1.))*(1.-clamp(g,0.,1.));
    // segura o estouro sem perder a cor
    float m=max(max(s.r,s.g),s.b);
    if(m>1.) s=mix(s/m,vec3(1.),min((m-1.)*.18,.85));
    float a=max(b.a,clamp(max(max(g.r,g.g),g.b)*1.4,0.,1.));
    o=vec4(lin2srgb(s)/(p_junta<.5||a>.99?1.:max(a,.001)),a);
  }
`;
export default {
  id: 'brilho',
  nome: 'Brilho',
  ref: 'glow bloom neon epsilon',
  cat: 'Luz e cor',
  desc: 'As partes claras acendem e espalham luz. Combina com pontilhado, texto e ASCII.',
  params: [
    faixa('limiar', 'A partir de qual luz', 0, 100, 1, 72, '%'),
    faixa('passagem', 'Passagem suave', 0, 100, 1, 25, '%'),
    opcoes('fonte', 'Medir por', ['Luminosidade', 'Canal mais forte'], 'Luminosidade'),
    faixa('raio', 'Raio', 1, 80, 0.5, 14),
    faixa('forca', 'Intensidade', 0, 300, 1, 110, '%'),
    faixa('queda', 'Alcance', 0, 100, 1, 50, '%'),
    faixa('estica', 'Esticar', -100, 100, 1, 0, '%'),
    opcoes('junta', 'Mistura', ['Somar', 'Clarear'], 'Somar'),
    faixa('escurece', 'Escurecer a imagem', 0, 100, 1, 0, '%', p => !p.so),
    chave('so', 'Mostrar só o brilho', false),
    grupo('Cor'),
    opcoes('tinta', 'Cor do brilho', ['Da imagem', 'Única'], 'Da imagem'),
    faixa('sat', 'Saturação do brilho', 0, 300, 5, 130, '%', p => p.tinta === 'Da imagem'),
    cor('cor', 'Cor', '#ff7a2f', p => p.tinta === 'Única'),
    grupo('Animação'),
    faixa('pulsa', 'Pulsar', 0, 100, 1, 0, '%'),
    faixa('vel', 'Voltas por segundo', 0.1, 6, 0.1, 0.8, '', p => p.pulsa > 0),
    oculto('volta', 0),
  ],
  modelos: [
    ['Suave', {}],
    ['Neon', { limiar: 62, fonte: 'Canal mais forte', raio: 18, forca: 170, sat: 240, escurece: 55 }],
    ['Anamórfico', { estica: 85, tinta: 'Única', cor: '#4f9dff', limiar: 70, raio: 20, forca: 200 }],
    ['Brasa', { tinta: 'Única', cor: '#ff5a1f', limiar: 45, raio: 30, queda: 80, pulsa: 40 }],
  ],
  mexe: p => p.pulsa > 0,
  anima: (p, t, o) => ({ volta: p.pulsa > 0 ? fase(p.vel, t, o) : 0 }),
  render(ctx) {
    const { p, w, h } = ctx,
      // o estiramento vem de desfocar uma cópia achatada
      k = 1 + Math.abs(p.estica) / 12,
      W = Math.max(8, Math.round(p.estica > 0 ? w / k : w)),
      H = Math.max(8, Math.round(p.estica < 0 ? h / k : h)),
      a = ctx.passe(ACESO, { T: ctx.mips() }, { w: W, h: H }),
      s = p.raio * ctx.u * (p.estica ? 1 / Math.sqrt(k) : 1),
      A = ctx.desfocar(a, s),
      B = ctx.desfocar(A, s * 2.2),
      C = ctx.desfocar(B, s * 5);
    return ctx.passe(SOMA, { A, B, C, pulso: 1 - (p.pulsa / 100) * (0.5 - 0.5 * Math.cos(p.volta * Math.PI * 2)) });
  },
};
