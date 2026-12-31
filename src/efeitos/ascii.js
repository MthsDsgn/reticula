import { faixa, opcoes, chave, cor, texto, grupo, gradiente } from '../motor/contexto.js';
const SEQ = {
  Padrão: ' .:-=+*#%@',
  Blocos: ' ░▒▓█',
  Simples: ' .:oO@',
  Binário: ' 01',
  Densa: ' .\'`^",:;Il!i><~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$',
  Mínima: ' .:-=+',
  Retrô: ' .-:=+*#%',
  Símbolos: ' .○●△▲◇◆□■',
  Personalizada: null,
};
// Fonte embutida: o resultado sai igual em qualquer computador.
if (typeof document !== 'undefined') {
  const f = new FontFace('Roboto Mono', `url(${new URL('../../assets/fontes/roboto-mono-variavel.woff2', import.meta.url)})`, {
    weight: '100 700',
  });
  document.fonts.add(await f.load());
}
const FONTES = {
  Monoespaçada: '"Roboto Mono", ui-monospace, "Cascadia Mono", "DejaVu Sans Mono", monospace',
  'Courier New': '"Courier New", "Liberation Mono", monospace',
  Consolas: 'Consolas, "DejaVu Sans Mono", monospace',
  'Lucida Console': '"Lucida Console", "DejaVu Sans Mono", monospace',
};
const GLSL = `
  uniform sampler2D A, F, Q;
  uniform vec2 cel, at;
  uniform float n, tam;
  float L(vec2 c) { vec4 m=media(c,cel); return sat1((lum(m.rgb)*m.a-.5)*p_contraste+.5+p_brilho); }
  void main() {
    vec2 q=uv*R/cel, id=floor(q), l=(fract(q)-.5)*cel/tam+.5;
    vec2 c=(id+.5)*cel/R, d=cel/R;
    vec4 m=media(c,cel);
    float v=L(c), a=0., vis=1.;
    if(p_bordas>.5) {
      float tl=L(c-d),t=L(c-vec2(0,d.y)),tr=L(c+vec2(d.x,-d.y)),lf=L(c-vec2(d.x,0)),r=L(c+vec2(d.x,0)),bl=L(c+vec2(-d.x,d.y)),b=L(c+vec2(0,d.y)),br=L(c+d);
      vec2 g=vec2(tr+2.*r+br-tl-2.*lf-bl, bl+2.*b+br-tl-2.*t-tr);
      v=sat1(length(g)*.9);
      vis=step(p_limiarB*.6,v);
    }
    if(p_inverter>.5) v=1.-v;
    float lb=p_limiarB*.6;
    int i=p_bordas>.5?clamp(1+int(sat1((v-lb)/(1.01-lb))*(n-1.)),1,int(n)-1):p_uniforme>.5?int(texelFetch(Q,ivec2(int(v*255.+.5),0),0).r*255.+.5):clamp(int(v*n),0,int(n)-1);
    if(vis>.5 && l.x>0.&&l.x<1.&&l.y>0.&&l.y<1.) {
      vec2 k=vec2(float(i%16),float(i/16));
      a=textureGrad(A,(k+l)/at,vec2(1./tam,0.)/at,vec2(0.,1./tam)/at).r;
    }
    vec3 t=p_cor;
    int mc=int(p_modoCor);
    if(mc==1) t=m.rgb/max(pow(max(m.r,max(m.g,m.b)),.75),.05);
    /* o tom já vem da densidade do caractere: sem isso escureceria duas vezes */ if(mc==2) t=rampa(p_tons,p_tons_n,v);
    vec4 fundo=vec4(p_fundo,p_transparente>.5?0.:1.);
    if(p_sobrepor>.5) {
      vec4 org=texture(F,uv);
      float w=org.a*p_opOriginal/100.;
      fundo=vec4(mix(fundo.rgb,org.rgb,w),max(fundo.a,w));
    }
    if(p_fundoChar>.5 && vis>.5 && i>0) fundo=vec4(p_corFundoChar,1.);
    float s=a+fundo.a*(1.-a);
    o=vec4(s>0.?(t*a+fundo.rgb*fundo.a*(1.-a))/s:p_fundo,s);
  }
`;
/** Para cada tom, o caractere cuja tinta mais se aproxima dele. Evita faixas claras e escuras alternadas nos degradês. */
const tabelas = new Map();
function tabela(chars, fonte, peso) {
  const k = peso + fonte + chars.join('');
  if (tabelas.has(k)) return tabelas.get(k);
  const q = 40,
    c = document.createElement('canvas');
  c.width = c.height = q;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.font = `${peso} ${q * 0.98}px ${fonte}`;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillStyle = '#fff';
  const D = chars.map(s => {
      x.clearRect(0, 0, q, q);
      x.fillText(s, q / 2, q / 2);
      const d = x.getImageData(0, 0, q, q).data;
      let t = 0;
      for (let i = 3; i < d.length; i += 4) t += d[i];
      return t;
    }),
    M = Math.max(...D, 1),
    T = new Uint8Array(256);
  for (let v = 0; v < 256; v++) {
    let b = 0,
      e = 9;
    D.forEach((d, i) => {
      const f = Math.abs(d / M - v / 255);
      if (f < e - 1e-6) {
        e = f;
        b = i;
      }
    });
    T[v] = b;
  }
  if (tabelas.size > 60) tabelas.clear();
  tabelas.set(k, T);
  return T;
}
export default {
  id: 'ascii',
  nome: 'ASCII',
  ref: 'ASCIIKit',
  cat: 'Impressão',
  desc: 'Reconstrói a imagem com caracteres de densidades diferentes.',
  params: [
    opcoes('seq', 'Sequência', Object.keys(SEQ), 'Padrão'),
    texto('custom', 'Seus caracteres (do escuro ao claro)', ' .:-=+*#%@', p => p.seq === 'Personalizada'),
    opcoes('fonte', 'Fonte', Object.keys(FONTES), 'Monoespaçada'),
    faixa('peso', 'Peso da fonte', 100, 700, 50, 700),
    faixa('escala', 'Escala da fonte', 0.15, 4, 0.01, 0.9, '×'),
    faixa('espaco', 'Espaço entre caracteres', 0.5, 2, 0.05, 0.6),
    faixa('linha', 'Altura da linha', 0.8, 2, 0.05, 0.95),
    faixa('contraste', 'Contraste', 0, 2, 0.05, 1.25),
    faixa('brilho', 'Brilho', -1, 1, 0.02, 0),
    chave('inverter', 'Inverter', false),
    chave('uniforme', 'Degradê uniforme', true),
    chave('bordas', 'Detectar bordas', false),
    faixa('limiarB', 'Limiar das bordas', 0, 1, 0.01, 0.3, '', p => p.bordas),
    grupo('Cor'),
    opcoes('modoCor', 'Cor dos caracteres', ['Sólida', 'Original', 'Mapa de tons'], 'Sólida'),
    cor('cor', 'Tinta', '#ffffff', p => p.modoCor === 'Sólida'),
    gradiente(
      'tons',
      'Tons (sombra → luz)',
      ['#1f6f5c', '#e9ffb8'],
      [
        ['Mata', ['#1f6f5c', '#e9ffb8']],
        ['Aurora', ['#3b2a8c', '#00b8a9', '#f8f3d4']],
        ['Brasa', ['#6b1d1d', '#ff7a3d', '#ffe9a8']],
        ['Neon', ['#7b00ff', '#ff00aa', '#00ffff', '#ffffff']],
      ],
      p => p.modoCor === 'Mapa de tons',
    ),
    grupo('Fundo'),
    chave('transparente', 'Fundo transparente', false),
    cor('fundo', 'Cor de fundo', '#000000', p => !p.transparente),
    chave('fundoChar', 'Fundo do caractere', false),
    cor('corFundoChar', 'Cor do fundo do caractere', '#1a1a1a', p => p.fundoChar),
    chave('sobrepor', 'Sobrepor original', false),
    faixa('opOriginal', 'Opacidade do original', 0, 100, 1, 100, '%', p => p.sobrepor),
    faixa('desfoque', 'Desfoque do original', 0, 40, 0.5, 0, '', p => p.sobrepor),
  ],
  modelos: [
    ['Terminal', { cor: '#6dff9c', fundo: '#04110a', seq: 'Densa', escala: 0.5 }],
    ['Contornos', { seq: 'Binário', bordas: true, sobrepor: true, escala: 0.6 }],
    ['Binário na foto', { seq: 'Binário', bordas: true, sobrepor: true, escala: 2.7, espaco: 1, linha: 1.2, peso: 450, limiarB: 0.62 }],
    ['Cores reais', { modoCor: 'Original', seq: 'Densa', escala: 0.62, espaco: 0.54, linha: 0.82, brilho: 0.08 }],
    ['Blocos', { seq: 'Blocos', espaco: 1, linha: 1 }],
  ],
  render(ctx) {
    const { p } = ctx,
      seq = (p.seq === 'Personalizada' ? p.custom : SEQ[p.seq]) || ' .',
      chars = [...seq].slice(0, 96),
      tam = (ctx.w / 100) * p.escala;
    ctx.mips();
    const A = ctx.m.glifos(chars.join(''), { fonte: FONTES[p.fonte], peso: String(p.peso), q: 96, escala: 0.98 }),
      F = p.sobrepor ? ctx.desfocar(ctx.src, p.desfoque * ctx.u) : ctx.src;
    return ctx.passe(GLSL, {
      A,
      F,
      Q: ctx.dados(tabela(chars, FONTES[p.fonte], p.peso), 256, 1, 'r8'),
      cel: [tam * p.espaco, tam * p.linha],
      at: [A.col, A.lin],
      n: chars.length,
      tam: p.seq === 'Blocos' ? tam * Math.max(p.espaco, p.linha) : tam,
    });
  },
};
