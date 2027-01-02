import { Contexto, padroes } from './contexto.js';
import { EFEITOS } from '../efeitos/indice.js';

export const MISTURAS = [
  'Normal',
  'Multiplicar',
  'Divisão',
  'Sobrepor',
  'Luz suave',
  'Luz forte',
  'Adicionar',
  'Diferença',
  'Escurecer',
  'Clarear',
  'Cor',
  'Luminosidade',
];
const COMPOR = `
  uniform sampler2D B;
  uniform float op;
  uniform int modo;
  vec3 mis(vec3 b, vec3 s) {
    if(modo==1) return b*s;
    if(modo==2) return b+s-b*s;
    if(modo==3) return mix(2.*b*s,1.-2.*(1.-b)*(1.-s),step(.5,b));
    if(modo==4) return mix(b-(1.-2.*s)*b*(1.-b), b+(2.*s-1.)*(mix(((16.*b-12.)*b+4.)*b,sqrt(b),step(.25,b))-b), step(.5,s));
    if(modo==5) return mix(2.*b*s,1.-2.*(1.-b)*(1.-s),step(.5,s));
    if(modo==6) return min(b+s,1.);
    if(modo==7) return abs(b-s);
    if(modo==8) return min(b,s);
    if(modo==9) return max(b,s);
    if(modo==10) return clamp(s+(lum(b)-lum(s)),0.,1.);
    if(modo==11) return clamp(b+(lum(s)-lum(b)),0.,1.);
    return s;
  }
  void main() {
    vec4 b=texture(B,uv), s=texture(T,uv);
    if(modo==0) {
      float a=mix(b.a,s.a,op);
      vec3 c=mix(b.rgb*b.a,s.rgb*s.a,op);
      o=vec4(a>1e-5?c/a:vec3(0.),a);
      return;
    }
    vec3 c=mix(b.rgb,mix(b.rgb,mis(b.rgb,s.rgb),s.a),op);
    o=vec4(c,mix(b.a,max(b.a,s.a),op));
  }
`;

export const CURVAS = {
  Linear: x => x,
  Suave: x => x * x * (3 - 2 * x),
  Acelera: x => x * x * x,
  Freia: x => 1 - (1 - x) ** 3,
  Degraus: x => Math.min(1, Math.floor(x * 6) / 5),
  Quica: x => {
    const n = 7.5625,
      d = 2.75;
    if (x < 1 / d) return n * x * x;
    if (x < 2 / d) return n * (x -= 1.5 / d) * x + 0.75;
    if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + 0.9375;
    return n * (x -= 2.625 / d) * x + 0.984375;
  },
};
export const CAMINHOS = ['Vai e volta', 'Só vai', 'Repete'];
/** Valor de um controle animado: a = { de, para, curva, modo, voltas }. */
export function animado(a, t, dur) {
  const x = dur ? Math.min(1, Math.max(0, t / dur)) : 0,
    n = Math.max(1, a.voltas || 1),
    f = a.modo === 'Só vai' ? x : x * n - Math.min(n - 1, Math.floor(x * n)),
    k = a.modo === 'Vai e volta' ? 1 - Math.abs(f * 2 - 1) : f;
  return a.de + (a.para - a.de) * (CURVAS[a.curva] || CURVAS.Suave)(k);
}
/** Valores de uma camada no instante t (segundos). */
function valoresEm(ef, v, t, o, anim) {
  const p = { ...padroes(ef), ...v };
  for (const [k, a] of Object.entries(anim || {})) {
    const q = ef.params.find(x => x.k === k && x.t === 'faixa');
    if (!q) continue;
    let x = Math.min(q.max, Math.max(q.min, animado(a, t, o.dur)));
    // contagens (colunas, cópias, semente) andam de um em um; porcentagens e ângulos deslizam
    if (q.passo >= 1 && !['%', '°'].includes(q.un)) x = Math.round(x / q.passo) * q.passo;
    p[k] = x;
  }
  return t > 0 && ef.anima ? { ...p, ...ef.anima(p, t, o) } : p;
}
export const animavel = camadas =>
  camadas.some(c => {
    const e = EFEITOS[c.efeito];
    if (c.oculta || !e) return false;
    return Object.keys(c.anim || {}).length > 0 || (e.anima && (!e.mexe || e.mexe({ ...padroes(e), ...c.v })));
  });
/** A camada de cima consegue sair em SVG? */
export const vetorial = camadas => {
  const c = camadas.filter(c => !c.oculta).at(-1),
    e = c && EFEITOS[c.efeito];
  if (!e?.vetorial || (c.opacidade ?? 100) < 100 || (c.mistura || 'Normal') !== 'Normal') return false;
  return typeof e.vetorial === 'function' ? e.vetorial({ ...padroes(e), ...c.v }) : true;
};
/** Aplica a pilha de camadas sobre 'fonte'. Devolve uma textura do motor. */
export function renderizar(m, fonte, camadas, { u, saida, t = 0, dur = 5, fechar = false, vetor } = {}) {
  let w = fonte.w,
    h = fonte.h;
  if (saida) [w, h] = saida;
  let atual =
    w !== fonte.w || h !== fonte.h ? m.redimensionar(fonte, w, h) : m.passe(`void main(){ o=texture(T,uv); }`, { T: fonte }, m.alvo(w, h));
  const un = u ?? Math.max(w, h) / 1000;
  const topo = camadas.filter(c => !c.oculta).at(-1);
  for (const c of camadas) {
    if (c.oculta) continue;
    const ef = EFEITOS[c.efeito];
    if (!ef) continue;
    const ctx = new Contexto(m, atual, ef, valoresEm(ef, c.v, t, { dur, fechar }, c.anim), un);
    let r;
    Object.assign(ctx, { t, dur, fechar, video: !!fonte.video, fonte, camada: c, vetor: c === topo ? vetor : null });
    try {
      r = ef.render ? ef.render(ctx) : ctx.passe(ef.glsl, ef.mips ? { T: ctx.mips() } : {});
    } catch (e) {
      ctx.encerrar();
      m.soltar(atual);
      throw e;
    }
    let f = r;
    const modo = MISTURAS.indexOf(c.mistura || 'Normal'),
      op = (c.opacidade ?? 100) / 100;
    if (op < 1 || modo > 0) f = m.passe(COMPOR, { T: r, B: atual, op, modo }, m.alvo(w, h));
    ctx.encerrar(f);
    if (f !== atual) m.soltar(atual);
    atual = f;
  }
  return atual;
}
