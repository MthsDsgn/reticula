import { faixa, opcoes, cor, chave, grupo, fase, resto } from '../motor/contexto.js';
const F = ['Triângulo', 'Quadrado', 'Círculo', 'Pentágono', 'Hexágono'],
  A = p => p.regiao === 'Forma',
  K = p => p.regiao === '4 cantos';
// ── Matrizes 3×3 (linha a linha) para a região livre de quatro cantos ──
const mul = (a, b) => {
  const r = new Array(9);
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) r[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j];
  return r;
};
const det = m => m[0] * (m[4] * m[8] - m[5] * m[7]) - m[1] * (m[3] * m[8] - m[5] * m[6]) + m[2] * (m[3] * m[7] - m[4] * m[6]);
const inv = m => {
  const d = det(m) || 1e-12;
  return [
    m[4] * m[8] - m[5] * m[7],
    m[2] * m[7] - m[1] * m[8],
    m[1] * m[5] - m[2] * m[4],
    m[5] * m[6] - m[3] * m[8],
    m[0] * m[8] - m[2] * m[6],
    m[2] * m[3] - m[0] * m[5],
    m[3] * m[7] - m[4] * m[6],
    m[1] * m[6] - m[0] * m[7],
    m[0] * m[4] - m[1] * m[3],
  ].map(x => x / d);
};
const ap = (m, [x, y]) => {
    const w = m[6] * x + m[7] * y + m[8];
    return [(m[0] * x + m[1] * y + m[2]) / w, (m[3] * x + m[4] * y + m[5]) / w];
  },
  col = m => new Float32Array([m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]]),
  ID = [1, 0, 0, 0, 1, 0, 0, 0, 1];
/** Homografia que leva o quadrado unitário aos quatro cantos (sentido horário a partir do superior esquerdo). */
function homografia([[x0, y0], [x1, y1], [x2, y2], [x3, y3]]) {
  const dx1 = x1 - x2,
    dx2 = x3 - x2,
    sx = x0 - x1 + x2 - x3,
    dy1 = y1 - y2,
    dy2 = y3 - y2,
    sy = y0 - y1 + y2 - y3,
    d = dx1 * dy2 - dx2 * dy1 || 1e-9,
    g = (sx * dy2 - dx2 * sy) / d,
    h = (dx1 * sy - sx * dy1) / d;
  return [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h, 1];
}
/** Potência fracionária M^t (0 ≤ t < 1) por raízes quadradas sucessivas: dá o avanço contínuo do ciclo. */
function potencia(m, t) {
  const c = Math.cbrt(det(m)) || 1;
  let a = m.map(x => x / c),
    r = ID;
  for (let b = 0; b < 16 && t > 0; b++) {
    let y = a,
      z = ID;
    for (let i = 0; i < 24; i++) {
      const iy = inv(y),
        iz = inv(z);
      [y, z] = [y.map((v, k) => (v + iz[k]) / 2), z.map((v, k) => (v + iy[k]) / 2)];
    }
    a = y;
    t *= 2;
    if (t >= 1) {
      r = mul(r, a);
      t -= 1;
    }
  }
  return r.every(Number.isFinite) ? r : ID;
}
/** O quadrilátero precisa ser convexo, no sentido horário e caber na imagem. */
export const valido = q => {
  for (let i = 0; i < 4; i++) {
    const a = q[i],
      b = q[(i + 1) % 4],
      c = q[(i + 2) % 4];
    if ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) < 0.002) return false;
  }
  return q.every(p => p[0] >= 0 && p[1] >= 0 && p[0] <= 1 && p[1] <= 1);
};
const GLSL = `
  vec2 asp;
  vec2 S2;
  float ang;
  vec2 C;
  uniform mat3 H, Hi, P;
  uniform float ladoQ;
  vec2 dentro(vec2 p) { return rot(-ang)*(p-C)/S2; } // região -> imagem inteira
  vec2 fora(vec2 p) { return rot(ang)*(p*S2)+C; }
  float dist(vec2 q) {
    int f=int(p_forma);
    q/=asp;
    if(f==1) return max(abs(q.x),abs(q.y))-1.;
    if(f==2) return length(q)-1.;
    float n=f==0?3.:f==3?5.:6.;
    float a=atan(q.x,q.y), k=TAU/n;
    if(f==0) q=(q+vec2(0.,-.22))/1.35, a=atan(q.x,q.y);
    return cos(floor(.5+a/k)*k-a)*length(q)-cos(k*.5);
  }
  vec2 cexp(vec2 z) { return exp(z.x)*vec2(cos(z.y),sin(z.y)); }
  vec3 hom(mat3 m, vec2 p) { vec3 q=m*vec3(p,1.); return vec3(q.xy/q.z,q.z); }
  bool cabe(vec2 u) { return u.x>=0.&&u.y>=0.&&u.x<=1.&&u.y<=1.; }
  void pinta(vec2 u,float esc,float ln,bool vazio) {
    vec4 c=textureLod(T,clamp(u,.5/R,1.-.5/R),max(log2(max(esc,1e-6)),0.));
    if(vazio) c=vec4(p_fundo,1.);
    o=vec4(mix(c.rgb,p_corBorda,ln),max(c.a,ln));
  }
  void main() {
    float mi=min(R.x,R.y);
    asp=R/mi;
    float ln=0.;
    bool vazio=false;
    if(p_regiao>.5) {
      vec3 q=hom(P,uv);
      vec2 p=q.xy;
      float k=ladoQ, esc=pow(k,p_avanco)/p_zoom;
      if(!cabe(p)&&p_borr>.5) vazio=true;
      for(int i=0;i<16&&!vazio;i++) {
        if(cabe(p)) break;
        p=hom(H,p).xy;
        esc*=k;
      }
      for(int i=0;i<26&&!vazio;i++) {
        vec3 z=hom(Hi,p);
        vec2 e=min(z.xy,1.-z.xy);
        float d=min(e.x,e.y)*k*mi/esc;
        if(p_borda>0.) ln=max(ln,cobre(abs(d)-p_borda*U*.5));
        if(!cabe(z.xy)) break;
        p=z.xy;
        esc/=k;
      }
      pinta(p,esc,ln,vazio);
      return;
    }
    int m=int(p_modo);
    ang=radians(p_giro)+(m==1?radians(p_torcao):0.);
    S2=vec2(p_sx,p_sy)*p_raio;
    C=vec2(p_cx,p_cy)*asp;
    vec2 p=(uv*2.-1.)*asp;
    vec2 fp=C;
    for(int i=0;i<40;i++) fp=fora(fp);
    float k=sqrt(S2.x*S2.y);
    vec2 z=(p-fp)/p_zoom;
    z=rot(ang*p_avanco)*z*pow(vec2(k),vec2(p_avanco));
    float esc=pow(k,p_avanco)/p_zoom;
    if(m==2) {
      float r=max(length(z),1e-5), a=atan(z.y,z.x);
      float lk=-log(k);
      vec2 lz=vec2(log(r),a);
      float al=lk/TAU;
      vec2 w=vec2(lz.x+al*lz.y, lz.y-al*lz.x);
      z=cexp(w);
      esc*=length(z)/r;
    }
    p=z+fp;
    for(int i=0;i<14;i++) {
      vec2 q=abs(p/asp);
      if(max(q.x,q.y)<=1.) break;
      if(p_borr>.5) { vazio=true; break; }
      p=fora(p);
      esc*=k;
    }
    for(int i=0;i<24&&!vazio;i++) {
      vec2 q=dentro(p);
      float d=dist(q);
      float dp=d*k/esc*mi*.5;
      if(p_borda>0.) ln=max(ln,cobre(abs(dp)-p_borda*U*.5));
      if(d>0.) break;
      p=q;
      esc/=k;
    }
    pinta(p/asp*.5+.5,esc,ln,vazio);
  }
`;
export default {
  id: 'loop',
  nome: 'Loop infinito',
  ref: 'LoopFlow',
  cat: 'Distorção',
  desc: 'Efeito Droste: a imagem se repete dentro dela mesma, encaixada ou em espiral. Na região de 4 cantos, arraste os pontos sobre a imagem.',
  params: [
    opcoes('regiao', 'Região', ['Forma', '4 cantos'], 'Forma'),
    {
      t: 'dado',
      k: 'cantos',
      d: [
        [0.36, 0.3],
        [0.66, 0.27],
        [0.69, 0.67],
        [0.4, 0.71],
      ],
    },
    opcoes('modo', 'Transformação', ['Encaixe', 'Torcido', 'Espiral contínua'], 'Encaixe', A),
    opcoes('forma', 'Forma do encaixe', F, 'Quadrado', A),
    faixa('raio', 'Raio do encaixe', 0.08, 0.9, 0.005, 0.32, '', A),
    faixa('sx', 'Escala X', 0.3, 2, 0.01, 1, '', A),
    faixa('sy', 'Escala Y', 0.3, 2, 0.01, 1, '', A),
    faixa('giro', 'Rotação do encaixe', -180, 180, 1, 0, '°', A),
    faixa('torcao', 'Torção por cópia', -90, 90, 1, 12, '°', p => A(p) && p.modo === 'Torcido'),
    faixa('cx', 'Centro X', -0.8, 0.8, 0.01, 0, '', A),
    faixa('cy', 'Centro Y', -0.8, 0.8, 0.01, 0, '', A),
    faixa('avanco', 'Avanço do ciclo', 0, 1, 0.005, 0),
    faixa('zoom', 'Zoom', 0.3, 2, 0.01, 1),
    faixa('borda', 'Contorno do encaixe', 0, 20, 0.5, 0),
    cor('corBorda', 'Cor do contorno', '#ffffff', p => p.borda > 0),
    chave('borr', 'Margens com cor de fundo', false),
    cor('fundo', 'Fundo', '#000000', p => p.borr),
    grupo('Animação'),
    faixa('vel', 'Velocidade', -1, 1, 0.01, 0.3),
  ],
  anima: (v, t, o) => ({ avanco: resto(v.avanco + fase(v.vel, t, o)) }),
  mexe: v => v.vel !== 0,
  alca: { x: 'cx', y: 'cy', de: v => v / 2 + 0.5, para: v => (v - 0.5) * 2, q: A },
  cantos: { k: 'cantos', q: K, valido },
  modelos: [
    ['Quadro no quadro', {}],
    ['Vórtice', { modo: 'Torcido', torcao: 18, raio: 0.5 }],
    ['Galeria', { modo: 'Espiral contínua', raio: 0.28 }],
    ['Túnel', { forma: 'Círculo', raio: 0.7, avanco: 0.3 }],
    ['Cartão no fundo', { raio: 0.55, zoom: 0.7, borr: true, fundo: '#1c1633', borda: 4 }],
    ['Moldura livre', { regiao: '4 cantos', borda: 3 }],
  ],
  render(ctx) {
    ctx.mips();
    const { p } = ctx;
    let H = ID,
      Hi = ID,
      P = ID,
      ladoQ = 1;
    if (K(p)) {
      const q = valido(p.cantos)
        ? p.cantos
        : [
            [0.36, 0.3],
            [0.66, 0.27],
            [0.69, 0.67],
            [0.4, 0.71],
          ];
      H = homografia(q);
      Hi = inv(H);
      let f = [0.5, 0.5];
      for (let i = 0; i < 80; i++) f = ap(H, f);
      const z = 1 / p.zoom;
      P = mul(potencia(H, resto(p.avanco)), [z, 0, f[0] * (1 - z), 0, z, f[1] * (1 - z), 0, 0, 1]);
      let a = 0;
      q.forEach((c, i) => {
        const n = q[(i + 1) % 4];
        a += c[0] * n[1] - n[0] * c[1];
      });
      ladoQ = Math.sqrt(Math.abs(a / 2));
    }
    return ctx.passe(GLSL, { H: col(H), Hi: col(Hi), P: col(P), ladoQ });
  },
};
