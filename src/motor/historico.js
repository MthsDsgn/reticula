// Quadros anteriores de um vídeo, para efeitos que misturam instantes diferentes.
const linhas = new WeakMap();
/** Guarda o quadro atual e devolve os instantes pedidos (segundos atrás). Sem quadro perto o bastante, repete o atual. */
export function instantes(ctx, atras) {
  // A fila fica presa à camada: some junto com ela.
  const { m, t, src, camada } = ctx;
  let L = linhas.get(camada);
  if (!L) linhas.set(camada, (L = []));
  // Limita a memória a uns 500 MB: em 4K guarda menos quadros, mais espaçados.
  const max = Math.max(...atras),
    cabem = Math.max(8, Math.min(48, Math.floor(5e8 / (src.w * src.h * 4)))),
    passo = max / (cabem - 2);
  // Descarta o que ficou velho e, se o tempo voltou, o que está no futuro.
  for (let i = L.length - 1; i >= 0; i--)
    if (L[i].t > t + 1e-4 || L[i].t < t - max - 0.35) {
      m.apagar(L[i].tex);
      L.splice(i, 1);
    }
  let u = L.at(-1);
  const mesmo = u && Math.abs(u.t - t) < 1e-3;
  if (mesmo && u.tex.w !== src.w) {
    m.apagar(u.tex);
    L.pop();
    u = null;
  }
  if (!(mesmo && u)) {
    if (!L.length || t - L.at(-1).t >= passo - 1e-3)
      L.push({ t, tex: m.passe('void main(){ o=texture(T,uv); }', { T: src }, m.alvo(src.w, src.h, 'leve')) });
  } else m.passe('void main(){ o=texture(T,uv); }', { T: src }, u.tex);
  return atras.map(a => {
    const alvo = t - a;
    let r = null;
    for (const q of L) if (!r || Math.abs(q.t - alvo) < Math.abs(r.t - alvo)) r = q;
    return r && Math.abs(r.t - alvo) < Math.max(0.06, a * 0.5) ? r.tex : src;
  });
}
