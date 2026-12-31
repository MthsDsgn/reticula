import { renderizar } from '../motor/pilha.js';
import { padroes } from '../motor/contexto.js';
import { EFEITOS } from '../efeitos/indice.js';
import { esperar } from '../ia/objetos.js';

/**
 * Antes de exportar, espera o detector de objetos terminar, para nenhum quadro sair sem marcação.
 * todo: o vídeo inteiro. Sem isso, basta o trecho em volta do instante t.
 */
export async function prepararObjetos(m, doc, camadas, { t = 0, todo = false, progresso, sinal } = {}) {
  const usa = camadas.filter(c => !c.oculta && EFEITOS[c.efeito]?.objetos?.({ ...padroes(EFEITOS[c.efeito]), ...c.v }));
  if (!usa.length) return;
  const f = 256 / Math.max(doc.fonte.w, doc.fonte.h),
    saida = [Math.max(8, Math.round(doc.fonte.w * f)), Math.max(8, Math.round(doc.fonte.h * f))];
  // Um desenho pequeno basta para pedir a análise. A cópia das camadas evita mexer no rastreio que está na tela.
  m.soltar(renderizar(m, doc.fonte, structuredClone(usa), { saida, t }));
  await esperar(doc.fonte, { progresso, sinal, t: todo ? null : t });
}
