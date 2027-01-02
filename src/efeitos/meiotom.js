import { faixa, opcoes, chave, cor, semente, grupo } from '../motor/contexto.js';
import { emTons } from './reticulas.js';
const TEXTURAS = [
  'Nenhuma',
  'Floyd-Steinberg',
  'Jarvis, Judice e Ninke',
  'Stucki',
  'Burkes',
  'Atkinson',
  'Bayer',
  'Ruído azul',
  'Ruído branco',
];
const FORMAS = [
  'Quadrado',
  'Círculo',
  'Cruz',
  'Triângulo',
  'Linha',
  'Espiral',
  'Hexágono',
  'Anel',
  'Traço',
  'Polar',
  'Cápsula',
  'Coração',
  'Losango',
];
/** Formas que moram em uma grade comum: aceitam textura de pontilhado. */
const GRADE = p => !['Espiral', 'Polar', 'Hexágono'].includes(p.forma);
/** Formas que também sabem sair em vetor. */
const VETOR = p => GRADE(p) && p.forma !== 'Coração' && !p.sobrepor && !p.quadriculado;

/** Distribuição em girassol: grade auxiliar que guarda, por quadro de 0,6 célula, o ponto que cai nele. */
function girassol(ctx, larg, alt) {
  const b = 0.6,
    gw = Math.ceil(larg / b) + 2,
    gh = Math.ceil(alt / b) + 2,
    d = new Float32Array(gw * gh * 2).fill(-99),
    cx = larg / 2,
    cy = alt / 2,
    rmax = Math.hypot(cx, cy) + 1,
    n = Math.ceil(Math.PI * rmax * rmax),
    au = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const r = Math.sqrt((i + 0.5) / Math.PI),
      x = cx + r * Math.cos(i * au),
      y = cy + r * Math.sin(i * au),
      gx = Math.floor(x / b) + 1,
      gy = Math.floor(y / b) + 1;
    if (gx >= 0 && gy >= 0 && gx < gw && gy < gh) {
      const k = (gy * gw + gx) * 2;
      d[k] = x;
      d[k + 1] = y;
    }
  }
  return ctx.dados(d, gw, gh, 'rg32f');
}
const VALOR = `
  uniform float cel;
  // a grade gira em torno do centro da imagem
  vec2 girada(vec2 px, vec2 tam) { return (rot(radians(p_angulo))*(px-tam*.5)+tam*.5)/cel; }
  vec2 naImagem(vec2 c, vec2 tam) { return (rot(-radians(p_angulo))*(c*cel-tam*.5)+tam*.5)/tam; }
  float luz(vec4 m) {
    float v=lum(m.rgb)*m.a;
    if(p_brilho!=0.||p_contraste!=0.||p_gama!=1.) {
      float k=p_contraste>=0.?1.+p_contraste/25.:1.+p_contraste/110.;
      v=pow(clamp((v-.5)*k+.5+p_brilho/200.,0.,1.),1./p_gama);
    }
    if(p_inverter>.5) v=1.-v;
    if(p_limiarOn>.5) v=step(p_limiar,v);
    return v;
  }
`;
/** Luz de cada célula da grade, para o pontilhado e para o vetor. Cobre a imagem mesmo com a grade girada. */
const CELULAS =
  VALOR +
  `
  uniform vec2 org;
  uniform float cor;
  void main() {
    vec2 c=floor(uv*R)-floor(R*.5)+floor(org*.5/cel)+.5, u=naImagem(c,org);
    vec4 s=vec4(0.);
    float l=log2(max(cel/3.,1.));
    for(int y=0;y<3;y++) for(int x=0;x<3;x++) s+=SL(u+(vec2(x,y)-1.)/3.*cel/org,l);
    s/=9.;
    o=cor>.5?s:vec4(vec3(luz(s)),1.);
  }
`;
const GLSL =
  VALOR +
  `
  uniform sampler2D F, G, V;
  uniform float usaV;
  float valor(vec2 c, out vec4 m) {
    m=media(naImagem(c,R), vec2(cel));
    if(usaV>.5) { ivec2 z=textureSize(V,0); return texelFetch(V,ivec2(floor(c)-floor(R*.5/cel))+z/2,0).r; }
    return luz(m);
  }
  float ponto2(vec2 v) { return dot(v,v); }
  float coracao(vec2 p) {
    p.y=-p.y;
    p.x=abs(p.x);
    p=p*1.05+vec2(0.,.55);
    if(p.y+p.x>1.) return length(p-vec2(.25,.75))-.35355;
    return sqrt(min(ponto2(p-vec2(0.,1.)),ponto2(p-.5*max(p.x+p.y,0.))))*sign(p.x-p.y);
  }
  float tri(vec2 p) {
    const float k=1.7320508;
    p.x=abs(p.x)-1.;
    p.y=-p.y+1./k;
    if(p.x+k*p.y>0.) p=vec2(p.x-k*p.y,-k*p.x-p.y)*.5;
    p.x-=clamp(p.x,-2.,0.);
    return -length(p)*sign(p.y);
  }
  float hexa(vec2 p) { p=abs(p.yx); return max(dot(p,vec2(.5,.8660254)),p.x)-.8660254; }
  float forma(int f, vec2 l, float s, vec2 id) { // l e s em células; devolve SDF em células
    vec2 q=rot(-radians(p_rotacao))*l;
    if(f==0) return sdCaixa(q,vec2(s));
    if(f==2) return min(sdCaixa(q,vec2(s*.56,s*.19)),sdCaixa(q,vec2(s*.19,s*.56)));
    if(f==3) return tri(q/max(s,1e-3)-vec2(0.,.12))*s;
    if(f==4) return abs(q.y)-s*.5;
    if(f==7) return abs(length(q)-s*.72)-s*.28;
    if(f==8) {
      float a=floor(h21(id+3.7)*8.)*PI/8.;
      vec2 t=rot(a)*q;
      return abs(t.y)-s*.5;
    }
    if(f==10) return sdCaixa(q,vec2(s*.55,0.))-s*.42;
    if(f==11) return coracao(q/max(s*1.35,1e-3))*s*1.35;
    if(f==12) { q=abs(q); return (q.x+q.y-s*1.2)*.7071; }
    if(f==6) return hexa(q/max(s*1.05,1e-3))*s*1.05;
    return length(q)-s;
  }
  void main() {
    int f=int(p_forma);
    vec2 q=girada(uv*R,R);
    float v=0., cob=0.;
    vec4 m=vec4(0.);
    vec2 id=floor(q);
    if(f==5) {
      vec2 b=floor(q/.6)+1.;
      float best=-1e3;
      for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++) {
        ivec2 k=ivec2(b)+ivec2(x,y);
        ivec2 z=textureSize(G,0);
        if(k.x<0||k.y<0||k.x>=z.x||k.y>=z.y) continue;
        vec2 c=texelFetch(G,k,0).xy;
        if(c.x<-9.) continue;
        float dl=length(q-c);
        if(dl>1.2) continue;
        vec4 mm;
        float vv=valor(c,mm);
        float e=vv*p_escala-dl;
        if(e>best) {
          best=e;
          v=vv;
          m=mm;
          id=floor(c*7.);
        }
      }
      cob=v>0.?cobre(-best*cel):0.;
    } else if(f==9) {
      vec2 c=q-R/cel*.5;
      float r=length(c)/1.5;
      float fr=abs(fract(r)-.5);
      m=media(uv,vec2(cel*.6));
      v=luz(m);
      id=vec2(floor(r));
      cob=cobre((fr-v*p_escala)*cel*1.5);
    } else if(f==6) {
      float h=.8660254, best=1e3, l0=floor(q.y/h);
      for(int j=-1;j<=1;j++) {
        float ln=l0+float(j), off=mod(ln,2.)*.5;
        vec2 c=vec2(floor(q.x-off)+.5+off,(ln+.5)*h);
        for(int i=-1;i<=1;i++) {
          vec2 cc=c+vec2(i,0);
          vec4 mm;
          float vv=valor(cc,mm);
          float e=forma(6,q-cc,vv*p_escala,cc);
          if(e<best) {
            best=e;
            v=vv;
            m=mm;
            id=cc*2.;
          }
        }
      }
      cob=v>0.?cobre(best*cel):0.;
    } else {
      vec2 c=id+.5;
      v=valor(c,m);
      cob=v>0.?cobre(forma(f,q-c,v*p_escala,id)*cel):0.;
    }
    vec3 tinta=p_cor;
    int mc=int(p_modoCor);
    if(mc==1) tinta=m.rgb;
    if(mc==2) tinta=hsv2rgb(vec3(h21(id+p_semente*13.),mix(.5,1.,h21(id+5.)),mix(.55,1.,h21(id+9.))));
    if(mc==3) { float t=p_inverterTons>.5?1.-v:v; tinta=mix(p_sombras,p_altas,t); }
    vec4 fundo=vec4(p_fundo,p_transparente>.5?0.:1.);
    if(p_quadriculado>.5) {
      vec2 g=abs(fract(q)-.5);
      float k=cobre((.5-max(g.x,g.y))*cel-.1)*.22;
      fundo=vec4(mix(fundo.rgb,p_cor,k),max(fundo.a,k));
    }
    if(p_sobrepor>.5) {
      vec4 org=texture(F,uv);
      float a=org.a*p_opOriginal/100.;
      fundo=vec4(mix(fundo.rgb,org.rgb,a),max(fundo.a,a));
    }
    float a=cob+fundo.a*(1.-cob);
    o=vec4(a>0.?(tinta*cob+fundo.rgb*fundo.a*(1.-cob))/a:p_fundo,a);
  }
`;
export default {
  id: 'meiotom',
  nome: 'Meio-tom',
  ref: 'ToneKit',
  cat: 'Impressão',
  desc: 'Retícula de pontos, linhas e formas cujo tamanho segue a luz da imagem.',
  params: [
    opcoes('forma', 'Forma', FORMAS, 'Círculo'),
    faixa('amostra', 'Amostras no menor lado', 6, 260, 1, 60),
    faixa('escala', 'Escala', 0, 1.2, 0.01, 0.56),
    faixa('rotacao', 'Rotação da forma', 0, 360, 1, 0, '°'),
    faixa('angulo', 'Ângulo da grade', 0, 180, 1, 0, '°', p => !['Espiral', 'Polar'].includes(p.forma)),
    chave('inverter', 'Inverter luz', false),
    chave('limiarOn', 'Modo de limiar', false),
    faixa('limiar', 'Limiar', 0, 1, 0.01, 0.5, '', p => p.limiarOn),
    grupo('Ajustes da luz'),
    faixa('brilho', 'Brilho', -100, 100, 1, 0),
    faixa('contraste', 'Contraste', -100, 100, 1, 0),
    faixa('gama', 'Gama', 0.1, 3, 0.05, 1),
    faixa('suaviza', 'Suavização', 0, 20, 0.5, 0),
    opcoes('textura', 'Textura de pontilhado', TEXTURAS, 'Nenhuma', GRADE),
    faixa('niveis', 'Tamanhos de ponto', 2, 8, 1, 3, '', p => GRADE(p) && p.textura !== 'Nenhuma'),
    grupo('Cor'),
    opcoes('modoCor', 'Cor dos pontos', ['Sólida', 'Original', 'Aleatória', 'Mapa de tons'], 'Sólida'),
    cor('cor', 'Tinta', '#ffffff', p => p.modoCor === 'Sólida' || p.quadriculado),
    semente('semente', 'Semente', 1, p => p.modoCor === 'Aleatória'),
    cor('sombras', 'Sombras', '#2b1a6b', p => p.modoCor === 'Mapa de tons'),
    cor('altas', 'Altas luzes', '#ffb199', p => p.modoCor === 'Mapa de tons'),
    chave('inverterTons', 'Inverter tons', false, p => p.modoCor === 'Mapa de tons'),
    grupo('Fundo'),
    chave('transparente', 'Fundo transparente', false),
    cor('fundo', 'Cor de fundo', '#000000', p => !p.transparente),
    chave('quadriculado', 'Quadriculado de apoio', false),
    chave('sobrepor', 'Sobrepor original', false),
    faixa('opOriginal', 'Opacidade do original', 0, 100, 1, 100, '%', p => p.sobrepor),
    faixa('desfoque', 'Desfoque do original', 0, 40, 0.5, 0, '', p => p.sobrepor),
  ],
  modelos: [
    ['Jornal', { forma: 'Círculo', amostra: 120, escala: 0.62, cor: '#141210', fundo: '#efe8d8', inverter: true }],
    ['Pop art', { amostra: 46, escala: 0.7, modoCor: 'Mapa de tons', fundo: '#101033' }],
    ['Linhas', { forma: 'Linha', amostra: 80, escala: 0.9 }],
    ['Girassol', { forma: 'Espiral', amostra: 80, escala: 0.62 }],
    ['Meio-tom com ruído', { amostra: 130, escala: 0.6, textura: 'Floyd-Steinberg', cor: '#111111', fundo: '#ffffff', inverter: true }],
    ['Losangos a 45°', { forma: 'Losango', angulo: 45, amostra: 100, escala: 0.72, cor: '#0b2cff', fundo: '#f4efe4', inverter: true }],
    ['Cores reais', { modoCor: 'Original', amostra: 90, escala: 0.62 }],
  ],
  vetorial: VETOR,
  render(ctx) {
    const { p, w, h } = ctx,
      cel = Math.min(w, h) / p.amostra;
    const src = ctx.mips(p.suaviza ? ctx.desfocar(ctx.src, p.suaviza * ctx.u) : ctx.src),
      F = p.sobrepor ? ctx.desfocar(ctx.src, p.desfoque * ctx.u) : ctx.src,
      G = p.forma === 'Espiral' ? girassol(ctx, w / cel, h / cel) : ctx.src,
      pontilha = GRADE(p) && p.textura !== 'Nenhuma';
    let V = ctx.src;
    if (pontilha || ctx.vetor) {
      const n = Math.ceil(Math.hypot(w, h) / cel) + 4,
        celulas = cor => ctx.ler(ctx.passe(CELULAS, { T: src, cel, org: [w, h], cor }, { w: n, h: n, tipo: 'exato' })),
        b = celulas(0);
      let v = new Uint8Array(n * n);
      for (let i = 0; i < v.length; i++) v[i] = b[i * 4];
      if (pontilha)
        v = emTons(
          Float32Array.from(v, q => q / 255),
          n,
          n,
          p.textura,
          p.niveis,
        );
      V = ctx.dados(v, n, n, 'r8');
      if (ctx.vetor) ctx.vetor.svg = vetor(p, w, h, cel, n, v, p.modoCor === 'Original' ? celulas(1) : null);
    }
    return ctx.passe(GLSL, { T: src, F, G, V, usaV: +pontilha, cel });
  },
};
const frac = x => x - Math.floor(x),
  /** O mesmo sorteio do shader (h21), para as cores do vetor baterem com as da tela. */
  h21 = (x, y) => {
    let a = frac(x * 0.1031),
      b = frac(y * 0.1031),
      c = a;
    const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33);
    a += d;
    b += d;
    c += d;
    return frac((a + b) * c);
  };
/** A mesma grade, com cada ponto como desenho vetorial. */
function vetor(p, w, h, cel, n, v, cores) {
  const ang = (-p.angulo * Math.PI) / 180,
    C = Math.cos(ang),
    S = Math.sin(ang),
    ox = Math.floor(w / 2 / cel) - Math.floor(n / 2) + 0.5,
    oy = Math.floor(h / 2 / cel) - Math.floor(n / 2) + 0.5,
    N = x => +x.toFixed(2),
    hx = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)),
    junta = c =>
      '#' +
      c
        .map(x =>
          Math.round(Math.min(255, Math.max(0, x)))
            .toString(16)
            .padStart(2, '0'),
        )
        .join(''),
    pinta = (i, s, X, Y) => {
      if (p.modoCor === 'Original') return junta([cores[i * 4], cores[i * 4 + 1], cores[i * 4 + 2]]);
      if (p.modoCor === 'Mapa de tons') {
        const t = p.inverterTons ? 1 - s : s,
          a = hx(p.sombras),
          b = hx(p.altas);
        return junta(a.map((q, k) => q + (b[k] - q) * t));
      }
      if (p.modoCor === 'Aleatória') {
        const k = p.semente * 13,
          H = h21(X + k, Y + k),
          sa = 0.5 + 0.5 * h21(X + 5, Y + 5),
          va = 0.55 + 0.45 * h21(X + 9, Y + 9);
        return junta([1, 2 / 3, 1 / 3].map(d => 255 * va * (1 - sa + sa * Math.min(1, Math.max(0, Math.abs(frac(H + d) * 6 - 3) - 1)))));
      }
      return p.cor;
    };
  const G = new Map();
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const s = v[j * n + i] / 255,
        k = s * p.escala;
      if (k <= 0.004) continue;
      const a = (i + ox) * cel - w / 2,
        b = (j + oy) * cel - h / 2,
        X = a * C - b * S + w / 2,
        Y = a * S + b * C + h / 2;
      if (X < -cel || Y < -cel || X > w + cel || Y > h + cel) continue;
      const r = k * cel,
        cx = Math.floor(i + ox),
        cy = Math.floor(j + oy);
      let giro = p.rotacao - p.angulo,
        d;
      const ret = (x, y) => `<rect x="${N(-x)}" y="${N(-y)}" width="${N(2 * x)}" height="${N(2 * y)}"/>`;
      switch (p.forma) {
        case 'Círculo':
          d = `<circle r="${N(r)}"/>`;
          giro = 0;
          break;
        case 'Anel':
          d = `<circle r="${N(r * 0.72)}" fill="none" stroke="currentColor" stroke-width="${N(r * 0.56)}"/>`;
          giro = 0;
          break;
        case 'Cruz':
          d = ret(r * 0.56, r * 0.19) + ret(r * 0.19, r * 0.56);
          break;
        case 'Triângulo':
          d = `<path d="M0 ${N(-r * 1.035)}L${N(r)} ${N(r * 0.697)}H${N(-r)}z"/>`;
          break;
        case 'Linha':
          d = ret(cel / 2 + 0.05, Math.min(cel / 2, r / 2));
          break;
        case 'Traço':
          giro = p.rotacao - p.angulo - (Math.floor(h21(cx + 3.7, cy + 3.7) * 8) * 180) / 8;
          d = ret(cel / 2, Math.min(cel / 2, r / 2));
          break;
        case 'Cápsula':
          d = `<rect x="${N(-r * 0.97)}" y="${N(-r * 0.42)}" width="${N(r * 1.94)}" height="${N(r * 0.84)}" rx="${N(r * 0.42)}"/>`;
          break;
        case 'Losango':
          d = `<path d="M0 ${N(-r * 1.2)}L${N(r * 1.2)} 0L0 ${N(r * 1.2)}L${N(-r * 1.2)} 0z"/>`;
          break;
        default:
          d = ret(r, r);
      }
      const c = pinta(j * n + i, s, cx, cy);
      if (!G.has(c)) G.set(c, []);
      G.get(c).push(`<g transform="translate(${N(X)} ${N(Y)})${giro ? ` rotate(${N(giro)})` : ''}">${d}</g>`);
    }
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">` +
    (p.transparente ? '' : `<rect width="${w}" height="${h}" fill="${p.fundo}"/>`) +
    [...G].map(([c, d]) => `<g fill="${c}" color="${c}">${d.join('')}</g>`).join('') +
    '</svg>'
  );
}
