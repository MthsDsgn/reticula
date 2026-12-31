import { faixa, opcoes, chave, semente, grupo, fase, oculto } from '../motor/contexto.js';
const h = n => {
  n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d);
  n = Math.imul(n ^ (n >>> 12), 0x297a2d39);
  return ((n ^ (n >>> 15)) >>> 0) / 4294967296;
};
/** Ordena trechos verticais de chaves (w×h), do maior para o menor valor, e devolve, para cada pixel, o deslocamento até a origem da cor. */
function ordenar(k, w, h2, { lim, sel, compr, osc, grupos, inverter, semente: sd, fase = 0, selecao = k }) {
  const out = new Int16Array(w * h2),
    lo = (lim - sel) * 255,
    hi = (lim + sel) * 255,
    buf = new Uint32Array(h2);
  for (let x = 0; x < w; x++) {
    const g = Math.floor(x / Math.max(1, grupos)),
      max = Math.max(2, Math.round(compr * (1 + (h(g * 31 + sd) - 0.5) * osc * 1.4 + (h(x * 7 + sd) - 0.5) * osc * 0.5))),
      ini = Math.round(((h(x * 13 + sd * 5) * osc + fase) % 1) * max);
    let y = -ini;
    while (y < h2) {
      const fimJ = Math.min(h2, y + max);
      let a = Math.max(0, y);
      y = fimJ;
      while (a < fimJ) {
        while (a < fimJ && (selecao[(a * w + x) * 4] < lo || selecao[(a * w + x) * 4] > hi || !k[(a * w + x) * 4 + 3])) a++;
        let b = a;
        while (b < fimJ && selecao[(b * w + x) * 4] >= lo && selecao[(b * w + x) * 4] <= hi && k[(b * w + x) * 4 + 3]) b++;
        const n = b - a;
        if (n > 1) {
          for (let i = 0; i < n; i++) {
            const v = k[((a + i) * w + x) * 4];
            buf[i] = (((inverter ? v : 255 - v) << 16) | i) >>> 0;
          }
          buf.subarray(0, n).sort();
          for (let i = 0; i < n; i++) out[(a + i) * w + x] = (buf[i] & 65535) - i;
        }
        a = Math.max(b, a + 1);
      }
    }
  }
  return out;
}
/** Média das chaves ao longo da tira (raio r), para um pixel ruidoso não partir o trecho nem embaralhar a ordem. */
export function suavizar(k, w, h2, r) {
  if (r < 1) return k;
  const o = new Uint8Array(k.length),
    S = new Float64Array(h2 + 1),
    N = new Float64Array(h2 + 1);
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h2; y++) {
      const i = (y * w + x) * 4,
        a = k[i + 3] ? 1 : 0;
      S[y + 1] = S[y] + k[i] * a;
      N[y + 1] = N[y] + a;
    }
    for (let y = 0; y < h2; y++) {
      const a = Math.max(0, y - r),
        b = Math.min(h2, y + r + 1),
        n = N[b] - N[a],
        i = (y * w + x) * 4;
      o[i] = n ? Math.round((S[b] - S[a]) / n) : 0;
      o[i + 3] = k[i + 3];
    }
  }
  return o;
}
const GIRA = `uniform vec2 org; uniform float an; vec2 paraOrig(vec2 p){ return rot(an)*(p-R*.5)+org*.5; }`;
export default {
  id: 'pixelsort',
  nome: 'Pixel sort',
  ref: 'PixelSort',
  cat: 'Sinal e tela',
  desc: 'Ordena pixels em faixas por luminosidade, matiz ou saturação.',
  params: [
    opcoes('estilo', 'Critério', ['Luminosidade', 'Matiz', 'Saturação'], 'Luminosidade'),
    faixa('compr', 'Comprimento', 4, 1000, 1, 70, ' px'),
    faixa('lim', 'Limiar', 0, 100, 1, 48, '%'),
    faixa('sel', 'Faixa de seleção', 1, 50, 1, 30, '%'),
    faixa('dir', 'Direção', 0, 180, 1, 0, '°'),
    faixa('larg', 'Largura da faixa', 1, 40, 1, 12, ' px'),
    faixa('alt', 'Altura do bloco', 1, 40, 1, 1, ' px'),
    faixa('cont', 'Continuidade', 0, 100, 1, 50, '%'),
    faixa('osc', 'Oscilação', 0, 100, 1, 22, '%'),
    faixa('grupos', 'Faixas por grupo', 1, 16, 1, 4),
    chave('inverter', 'Inverter ordem', false),
    semente(),
    faixa('mistura', 'Mistura', 0, 100, 1, 100, '%'),
    oculto('fase'),
    grupo('Animação'),
    faixa('vel', 'Velocidade da animação', 0, 2, 0.01, 0.2, '×'),
  ],
  anima: (v, t, o) => ({ fase: fase(v.vel, t, o) }),
  mexe: v => v.vel > 0,
  modelos: [
    ['Clássico fino', { larg: 1, alt: 1, cont: 0, compr: 260, osc: 60, grupos: 1 }],
    ['Faixas', {}],
    ['Blocos', { alt: 6, cont: 0, compr: 150 }],
    ['Horizontal', { dir: 90, larg: 2, alt: 2, cont: 0, compr: 400, osc: 70 }],
    ['Tudo derretendo', { larg: 2, alt: 2, cont: 0, sel: 50, lim: 50, compr: 900, osc: 100 }],
  ],
  render(ctx) {
    ctx.mips();
    const { p, u } = ctx,
      an = (p.dir * Math.PI) / 180,
      ca = Math.abs(Math.cos(an)),
      sa = Math.abs(Math.sin(an)),
      rw = Math.max(1, Math.round(ctx.w * ca + ctx.h * sa)),
      rh = Math.max(1, Math.round(ctx.w * sa + ctx.h * ca)),
      lp = Math.max(1, Math.round(p.larg * u)),
      gw = Math.ceil(rw / lp),
      ap = Math.max(1, Math.round(p.alt * u)),
      gh = Math.ceil(rh / ap);
    const ks = ctx.ler(
      ctx.passe(
        GIRA +
          `
            uniform float lp, ap;
            uniform vec2 RR;
            void main() {
              vec2 g=floor(uv*R);
              vec4 s=vec4(0.);
              int n=int(min(lp,4.)), nv=int(min(ap,3.));
              for(int j=0;j<nv;j++) for(int i=0;i<n;i++) {
                vec2 p=vec2((g.x+(float(i)+.5)/float(n))*lp,(g.y+(float(j)+.5)/float(nv))*ap);
                vec2 q=(rot(an)*(p-RR*.5)+org*.5)/org;
                float d=step(0.,q.x)*step(q.x,1.)*step(0.,q.y)*step(q.y,1.);
                s+=vec4(texture(T,q).rgb*d,d);
              }
              if(s.a<.5) { o=vec4(0.); return; }
              vec3 c=s.rgb/s.a;
              vec3 h=rgb2hsv(c);
              int e=int(p_estilo);
              o=vec4(e==0?lum(c):e==1?h.x:h.y,0.,0.,1.);
            }
          `,
        { org: [ctx.w, ctx.h], an, lp, ap, RR: [rw, rh] },
        { w: gw, h: gh, tipo: 'exato' },
      ),
    );
    const kz = suavizar(ks, gw, gh, Math.round(((p.cont / 100) * Math.min(p.compr, 200) * 0.14 * u) / ap)),
      mac = (p.cont / 100) * 0.5,
      K = ctx.dados(kz, gw, gh, 'rgba8'),
      D = ctx.dados(
        ordenar(ks, gw, gh, {
          lim: p.lim / 100,
          sel: (p.sel / 100) * (1 + mac),
          compr: (p.compr * u) / ap,
          osc: p.osc / 100,
          grupos: p.grupos,
          inverter: p.inverter,
          semente: p.semente,
          fase: p.fase,
          selecao: kz,
        }),
        gw,
        gh,
        'r16i',
      );
    return ctx.passe(
      `
        uniform highp isampler2D D;
        uniform sampler2D K;
        uniform float mac, an, lp, ap;
        uniform vec2 RR;
        void main() {
          vec2 px=uv*R;
          vec2 q=rot(-an)*(px-R*.5)+RR*.5;
          ivec2 k=ivec2(floor(q.x/lp),floor(q.y/ap));
          vec4 b=texture(T,uv);
          if(k.x<0||k.y<0||k.x>=textureSize(D,0).x||k.y>=textureSize(D,0).y) { o=b; return; }
          int d=texelFetch(D,k,0).r;
          if(d==0&&mac<=0.) { o=b; return; }
          vec2 z=vec2(q.x,q.y+float(d)*ap);
          if(lp>2.) z.x=(float(k.x)+.5)*lp;
          if(ap>2.) z.y=(float(k.y+d)+.5)*ap;
          vec2 u=(rot(an)*(z-RR*.5)+R*.5)/R;
          vec4 c=vec4(0.);
          if(lp>2.&&ap>2.) c=media(clamp(u,.5/R,1.-.5/R),vec2(min(lp,ap)));
          else if(lp>2.&&mac>0.) {
            vec2 t=(rot(an)*vec2(1.,0.))*lp/R;
            for(int i=0;i<7;i++) c+=textureLod(T,clamp(u+t*((float(i)+.5)/7.-.5),.5/R,1.-.5/R),max(0.,log2(lp/7.)))/7.;
          } else c=texture(T,clamp(u,.5/R,1.-.5/R));
          o=vec4(mix(b.rgb,c.rgb,p_mistura/100.*(mac>0.?1.-smoothstep(1.-mac*.6,1.+mac,abs(texelFetch(K,k,0).r-p_lim/100.)/(p_sel/100.)):1.)),b.a);
        }
      `,
      { D, K, mac, an, lp, ap, RR: [rw, rh] },
    );
  },
};
