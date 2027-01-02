import { faixa, opcoes, cor, chave, grupo, fase, oculto } from '../motor/contexto.js';
// Quatro chapas, cada uma em seu ângulo. As tintas se multiplicam sobre o papel, como na impressão.
const GLSL = `
  uniform float cel;
  vec4 tintas(vec3 c) {
    c=clamp((c-.5)*p_contraste+.5+p_brilho/100.,0.,1.);
    vec3 q=1.-c;
    float k=min(min(q.r,q.g),q.b)*p_preto/100.;
    return vec4((q-k)/max(1.-k,1e-3),k);
  }
  float pontoDe(vec2 l, float v) { // l em células, de -.5 a .5
    int f=int(p_forma);
    v=clamp(v*(1.+p_ganho/100.),0.,1.);
    if(v<=.004) return 1e3;
    if(f==1) return abs(l.y)-v*.5;
    if(f==2) { l=abs(l); return (l.x+l.y-sqrt(v)*(v>.5?1.06:1.))*.7071; }
    if(f==3) return max(abs(l.x),abs(l.y))-sqrt(v)*.5;
    // ponto redondo: a área acompanha o tom; perto do cheio, o papel vira o ponto
    return v<.6?length(l)-sqrt(v/PI):sqrt((1.-v)/PI)-length(.5-abs(l));
  }
  float chapa(int n, float ang, vec2 des) {
    vec2 c0=R*.5, px=uv*R-des*U;
    mat2 m=rot(radians(ang+p_giro));
    vec2 q=m*(px-c0)/cel, id=floor(q)+.5;
    vec2 centro=(transpose(m)*(id*cel)+c0)/R;
    vec4 s=media(centro,vec2(cel));
    float v=tintas(s.rgb)[n]*s.a;
    return cobre(pontoDe(q-id,v)*cel);
  }
  void main() {
    float a=p_registro;
    vec2 d1=a*vec2(cos(p_volta*TAU),.6*sin(p_volta*TAU)), d2=a*vec2(-.7,.8*cos(p_volta*TAU)), d3=a*vec2(.3,-1.);
    vec4 k=vec4(0.);
    int so=int(p_mostra);
    if(so==0||so==1) k.x=chapa(0,15.,d1);
    if(so==0||so==2) k.y=chapa(1,75.,d2);
    if(so==0||so==3) k.z=chapa(2,0.,d3);
    if(so==0||so==4) k.w=chapa(3,45.,vec2(0.));
    k*=p_densidade/100.;
    vec3 t=mix(vec3(1.),p_cC,k.x)*mix(vec3(1.),p_cM,k.y)*mix(vec3(1.),p_cY,k.z)*mix(vec3(1.),p_cK,k.w);
    float al=texture(T,uv).a;
    if(p_transparente>.5) { float m=1.-min(min(t.r,t.g),t.b); o=vec4(m>0.?clamp((t-(1.-m))/m,0.,1.):t,m*al); }
    else o=vec4(p_papel*t,1.);
  }
`;
export default {
  id: 'cmyk',
  nome: 'Meio-tom CMYK',
  ref: 'halftone quadricromia offset gibi revista',
  cat: 'Impressão',
  desc: 'Impressão em quatro tintas: ciano, magenta, amarelo e preto, cada uma com a retícula em um ângulo.',
  params: [
    faixa('tam', 'Tamanho da retícula', 3, 60, 0.5, 11),
    opcoes('forma', 'Ponto', ['Redondo', 'Linha', 'Losango', 'Quadrado'], 'Redondo'),
    faixa('giro', 'Ângulo das chapas', 0, 90, 1, 0, '°'),
    faixa('registro', 'Fora de registro', 0, 20, 0.5, 0),
    faixa('ganho', 'Ganho de ponto', -50, 100, 1, 10, '%'),
    faixa('preto', 'Quantidade de preto', 0, 100, 1, 70, '%'),
    grupo('Ajustes da imagem'),
    faixa('brilho', 'Brilho', -50, 50, 1, 0),
    faixa('contraste', 'Contraste', 0.5, 3, 0.05, 1.1),
    grupo('Tintas'),
    opcoes('mostra', 'Chapa', ['Todas', 'Ciano', 'Magenta', 'Amarelo', 'Preto'], 'Todas'),
    cor('cC', 'Ciano', '#00a6e0'),
    cor('cM', 'Magenta', '#e5147f'),
    cor('cY', 'Amarelo', '#ffe600'),
    cor('cK', 'Preto', '#1c1a1d'),
    faixa('densidade', 'Densidade', 10, 100, 1, 96, '%'),
    chave('transparente', 'Sem papel', false),
    cor('papel', 'Papel', '#f7f3e8', p => !p.transparente),
    grupo('Animação'),
    faixa('vel', 'Chapas em movimento', 0, 2, 0.05, 0, '', p => p.registro > 0),
    oculto('volta', 0),
  ],
  modelos: [
    ['Revista', { tam: 7 }],
    ['Gibi', { tam: 15, contraste: 1.6, ganho: 20, papel: '#f2e6c9', registro: 2.5 }],
    ['Fora de registro', { tam: 10, registro: 9, vel: 0.3 }],
    ['Linhas', { forma: 'Linha', tam: 10 }],
    ['Duas tintas', { cC: '#1d3bff', cM: '#ff4f5e', cY: '#ffffff', preto: 20, tam: 12 }],
  ],
  mips: true,
  mexe: p => p.vel > 0 && p.registro > 0,
  anima: (p, t, o) => ({ volta: p.registro > 0 ? fase(p.vel, t, o) : 0 }),
  render: ctx => ctx.passe(GLSL, { T: ctx.mips(), cel: ctx.p.tam * ctx.u }),
};
