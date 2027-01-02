// Sorteio dos ajustes de um efeito. Fica perto do padrão na maior parte das vezes, para o resultado ser aproveitável.
import { padroes } from '../motor/contexto.js';
const FORA = new Set([
  'alvo',
  'manual',
  'mascara',
  'so',
  'transparente',
  'marcas',
  'sobre',
  'letra',
  'certeza',
  'precisao',
  'tx',
  'ty',
  'base',
]);
const cor = (h, s, l) => {
  const f = n => {
    const k = (n + h * 12) % 12;
    return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return (
    '#' +
    [0, 8, 4]
      .map(n =>
        Math.round(f(n) * 255)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
};
export function sortear(ef, atual, trava = {}, video = false, r = Math.random) {
  const v = { ...padroes(ef), ...structuredClone(atual) },
    tom = r();
  let n = 0;
  for (const p of ef.params) {
    if (!p.k || trava?.[p.k] || FORA.has(p.k) || (p.q && !p.q(v, video))) continue;
    if (p.t === 'faixa') {
      // a cada três ajustes, um volta ao padrão
      if (r() < 0.33 && !p.sorteio) v[p.k] = p.d;
      else {
        const lado = r() < 0.5 ? p.min : p.max,
          x = p.sorteio ? p.min + r() * (p.max - p.min) : p.d + (lado - p.d) * r() ** 2.2;
        v[p.k] = +Math.min(p.max, Math.max(p.min, Math.round((x - p.min) / p.passo) * p.passo + p.min)).toFixed(4);
      }
    } else if (p.t === 'op') v[p.k] = p.op[Math.floor(r() * p.op.length)][0];
    else if (p.t === 'chave') v[p.k] = r() < 0.25 ? !p.d : p.d;
    else if (p.t === 'cor')
      v[p.k] = cor((tom + [0, 0.5, 0.33, 0.08][n % 4] + r() * 0.06) % 1, 0.5 + r() * 0.5, n++ % 2 ? 0.05 + r() * 0.25 : 0.55 + r() * 0.35);
    else if (p.t === 'grad' && p.modelos?.length) v[p.k] = [...p.modelos[Math.floor(r() * p.modelos.length)][1]];
  }
  return v;
}
