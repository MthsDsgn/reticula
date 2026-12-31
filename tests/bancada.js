import { Motor } from '../src/motor/motor.js';
import { renderizar } from '../src/motor/pilha.js';
import { guardarImagem } from '../src/motor/imagens.js';
// Bancada: app://…/bancada.html?plano=<arquivo.json em tests/>  -> grava folhas de comparação
const q = new URLSearchParams(location.search);
const plano = await (await fetch(q.get('plano') || 'plano.json')).json();
const c = document.createElement('canvas');
c.width = c.height = 16;
const m = new Motor(c);
console.log('GPU', m.placa, 'float', m.flutuante, 'max', m.maximo);
const im = new Image();
im.src = 'imagens/astronauta.png';
await im.decode();
let F = m.textura(im);
for (const f of plano) {
  if (f.dois) {
    const d = new Image();
    d.src = f.dois;
    await d.decode();
    const id = guardarImagem(await createImageBitmap(d), f.dois);
    for (const it of f.itens) if (it[1] === 'dupla') it[2] = { ...it[2], foto: id };
  }
  if (f.img) {
    const i2 = new Image();
    i2.src = f.img;
    await i2.decode();
    F = m.textura(i2);
  }
  const L = f.w || 360,
    A = f.h || 270,
    cols = f.cols || 4,
    k = document.createElement('canvas');
  k.width = cols * L;
  k.height = Math.ceil(f.itens.length / cols) * A;
  const x = k.getContext('2d');
  for (const [i, it] of f.itens.entries()) {
    const [n, ef, v] = it;
    try {
      const S = f.res || 1132,
        r = f.livre
          ? renderizar(m, F, [{ efeito: ef, v }], { saida: [Math.round(L * 2.5), Math.round(A * 2.5)] })
          : renderizar(m, F, [{ efeito: ef, v }], { saida: [S, S] });
      const b = m.ler(r);
      m.soltar(r);
      const SW = f.livre ? Math.round(L * 2.5) : S,
        SH = f.livre ? Math.round(A * 2.5) : S,
        d = new ImageData(new Uint8ClampedArray(b.buffer), SW, SH),
        z = document.createElement('canvas');
      z.width = SW;
      z.height = SH;
      z.getContext('2d').putImageData(d, 0, 0);
      if (f.solto) {
        const bb = await new Promise(r => z.toBlob(r, 'image/png'));
        await nativo.gravar('saida/solto/' + n + '.png', new Uint8Array(await bb.arrayBuffer()));
      }
      const X = (i % cols) * L,
        Y = ((i / cols) | 0) * A;
      x.fillStyle = '#a0a';
      x.fillRect(X, Y, L - 4, A - 4);
      if (f.livre) {
        x.imageSmoothingQuality = 'high';
        x.drawImage(z, 0, 0, SW, SH, X, Y, L - 4, A - 4);
      } else if (f.cheio) {
        const cy = S * 0.126;
        x.drawImage(z, 0, f.quad ? 0 : cy, S, f.quad ? S : S * 0.748, X, Y, L - 4, A - 4);
      } else x.drawImage(z, f.x || 0, (f.y || 0) + (f.quad ? 0 : S * 0.126), L - 4, A - 4, X, Y, L - 4, A - 4);
      x.fillStyle = '#000c';
      x.fillRect(X, Y, n.length * 8 + 8, 18);
      x.fillStyle = '#0f0';
      x.font = '13px monospace';
      x.fillText(n, X + 4, Y + 13);
    } catch (e) {
      console.log('ERRO', n, e.message.slice(0, 900));
    }
  }
  const bl = await new Promise(r => k.toBlob(r, 'image/jpeg', 0.9));
  await nativo.gravar('saida/' + f.nome + '.jpg', new Uint8Array(await bl.arrayBuffer()));
  console.log('ok', f.nome);
}
nativo.fim(0);
