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

/** Valores de uma camada no instante t (segundos). */
function valoresEm(ef, v, t, o) {
  const p = { ...padroes(ef), ...v };
  return t > 0 && ef.anima ? { ...p, ...ef.anima(p, t, o) } : p;
}
export const animavel = camadas =>
  camadas.some(c => {
    const e = EFEITOS[c.efeito];
    return !c.oculta && e?.anima && (!e.mexe || e.mexe({ ...padroes(e), ...c.v }));
  });
/** Aplica a pilha de camadas sobre 'fonte'. Devolve uma textura do motor. */
export function renderizar(m, fonte, camadas, { u, saida, t = 0, dur = 5, fechar = false } = {}) {
  let w = fonte.w,
    h = fonte.h;
  if (saida) [w, h] = saida;
  let atual =
    w !== fonte.w || h !== fonte.h ? m.redimensionar(fonte, w, h) : m.passe(`void main(){ o=texture(T,uv); }`, { T: fonte }, m.alvo(w, h));
  const un = u ?? Math.max(w, h) / 1000;
  for (const c of camadas) {
    if (c.oculta) continue;
    const ef = EFEITOS[c.efeito];
    if (!ef) continue;
    const ctx = new Contexto(m, atual, ef, valoresEm(ef, c.v, t, { dur, fechar }), un);
    let r;
    Object.assign(ctx, { t, dur, fechar, video: !!fonte.video, fonte, camada: c });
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
