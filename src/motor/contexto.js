import { hex } from './motor.js';

/** Ferramentas entregues a cada efeito durante a renderização de uma camada. */
export class Contexto {
  constructor(motor, src, efeito, valores, u) {
    Object.assign(this, { m: motor, src, ef: efeito, p: valores, u, w: src.w, h: src.h, temporarios: [], avulsas: [] });
    this.uniforms = { U: u, ...uniformsDe(efeito.params, valores) };
  }
  alvo(w = this.w, h = this.h, tipo) {
    const a = this.m.alvo(w, h, tipo);
    this.temporarios.push(a);
    return a;
  }
  passe(fs, extra = {}, op = {}) {
    const d = op.destino || this.alvo(op.w, op.h, op.tipo);
    return this.m.passe(fs, { T: this.src, ...this.uniforms, ...extra }, d, { params: this.ef.params, ...op });
  }
  mips(t = this.src) {
    return this.m.mipmaps(t);
  }
  ler(t) {
    return this.m.ler(t);
  }
  dados(...a) {
    const t = this.m.dados(...a);
    this.avulsas.push(t);
    return t;
  }
  /** Desenha com Canvas 2D e devolve como textura. */
  desenhar(fn, w = this.w, h = this.h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    fn(c.getContext('2d'), w, h);
    const t = this.m.textura(c);
    this.avulsas.push(t);
    return t;
  }
  /** Desfoque gaussiano; sigma em pixels. Reduz a resolução em raios grandes. */
  desfocar(t, sigma) {
    if (sigma < 0.3) return t;
    const f = Math.max(1, Math.min(32, sigma / 5)),
      w = Math.max(2, Math.round(t.w / f)),
      h = Math.max(2, Math.round(t.h / f));
    let a = t;
    if (f > 1) a = this.passe(REDUZ, { T: this.mips(t), lod: Math.log2(f) }, { w, h });
    const s = (sigma * w) / t.w;
    const b = this.passe(GAUSS, { T: a, eixo: [1 / w, 0], s }, { w, h });
    return this.passe(GAUSS, { T: b, eixo: [0, 1 / h], s: (sigma * h) / t.h }, { w, h });
  }
  /** Imagem reduzida (média de área) lida pela CPU. */
  amostra(t, w, h) {
    const f = Math.max(t.w / w, t.h / h);
    return this.ler(this.passe(REDUZ4, { T: this.mips(t), lod: Math.log2(Math.max(1, f / 2)) }, { w, h, tipo: 'exato' }));
  }
  encerrar(resultado) {
    for (const a of new Set(this.temporarios)) if (a !== resultado) this.m.soltar(a);
    this.avulsas.forEach(t => {
      if (t !== resultado) this.m.apagar(t);
    });
  }
}
const REDUZ = `uniform float lod; void main(){ o=textureLod(T,uv,lod); }`;
const REDUZ4 = `
  uniform float lod;
  void main() {
    vec2 d=.25/R;
    o=(textureLod(T,uv+d,lod)+textureLod(T,uv-d,lod)+textureLod(T,uv+vec2(d.x,-d.y),lod)+textureLod(T,uv+vec2(-d.x,d.y),lod))*.25;
  }
`;
const GAUSS = `
  uniform vec2 eixo;
  uniform float s;
  void main() {
    int n=int(ceil(s*3.));
    vec4 a=vec4(0.);
    float W=0.;
    for(int i=-n;i<=n;i++) {
      float w=exp(-.5*float(i*i)/(s*s));
      vec4 t=texture(T,uv+eixo*float(i));
      a+=t*w;
      W+=w;
    }
    o=a/W;
  }
`;

function uniformsDe(params, v) {
  const u = {};
  for (const p of params) {
    const x = v[p.k] ?? p.d;
    if (p.t === 'cor') u['p_' + p.k] = hex(x);
    else if (p.t === 'grad') {
      const g = new Float32Array(24);
      const l = x.length < 2 ? [x[0], x[0]] : x;
      l.slice(0, 8).forEach((c, i) => g.set(hex(c), i * 3));
      u['p_' + p.k] = g;
      u['p_' + p.k + '_n'] = Math.min(8, l.length);
    } else if (p.t === 'op')
      u['p_' + p.k] = Math.max(
        0,
        p.op.findIndex(q => q[0] === x),
      );
    else if (p.t === 'texto' || p.t === 'dado' || p.t === 'imagem' || p.t === 'grupo') continue;
    else u['p_' + p.k] = +x;
  }
  return u;
}

/** Atalhos para declarar parâmetros. q = função que diz quando o controle aparece. */
export const faixa = (k, n, min, max, passo, d, un = '', q) => ({ t: 'faixa', k, n, min, max, passo, d, un, q });
export const opcoes = (k, n, op, d, q) => ({ t: 'op', k, n, op: op.map(x => (Array.isArray(x) ? x : [x, x])), d, q });
export const chave = (k, n, d, q) => ({ t: 'chave', k, n, d, q });
export const cor = (k, n, d, q) => ({ t: 'cor', k, n, d, q });
export const gradiente = (k, n, d, modelos, q) => ({ t: 'grad', k, n, d, modelos, q });
export const texto = (k, n, d, q, longo) => ({ t: 'texto', k, n, d, q, longo });
export const semente = (k = 'semente', n = 'Semente', d = 1, q) => ({
  t: 'faixa',
  k,
  n,
  min: 1,
  max: 100,
  passo: 1,
  d,
  un: '',
  sorteio: true,
  q,
});
/** Parâmetro interno, sem controle na tela (usado pela animação). */
export const oculto = (k, d = 0) => ({ t: 'oculto', k, d });
/** Fase da animação. Com o.fechar, arredonda para voltas inteiras e o vídeo repete sem emenda. */
export const fase = (vel, t, o = {}) =>
  vel === 0 ? 0 : o.fechar ? (Math.sign(vel) * Math.max(1, Math.round(Math.abs(vel) * o.dur)) * t) / o.dur : vel * t;
export const resto = (x, n = 1) => ((x % n) + n) % n;
export const grupo = n => ({ t: 'grupo', n });
export const padroes = ef => Object.fromEntries(ef.params.filter(p => p.k).map(p => [p.k, structuredClone(p.d)]));
