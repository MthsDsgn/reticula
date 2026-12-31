// Imagens extras escolhidas pelo usuário (por exemplo, a segunda foto da Dupla exposição).
// As camadas guardam só o código da imagem, então desfazer e refazer continuam leves.
const guardadas = new Map();
let n = 0;
export function guardarImagem(fonte, nome) {
  const id = 'foto' + ++n;
  guardadas.set(id, { fonte, nome });
  return id;
}
export const imagem = id => guardadas.get(id);
const texturas = new WeakMap();
/** Textura da imagem no motor pedido, criada uma vez só. Devolve null se o código não existir mais. */
export function texturaDe(m, id) {
  const g = guardadas.get(id);
  if (!g) return null;
  let t = texturas.get(m);
  if (!t) texturas.set(m, (t = new Map()));
  if (!t.has(id)) t.set(id, m.mipmaps(m.textura(g.fonte)));
  return t.get(id);
}
