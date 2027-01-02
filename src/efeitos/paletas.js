// Paletas prontas. As de computadores e consoles antigos são as cores que o próprio aparelho mostrava.
const h = s => s.split(' ').map(c => '#' + c);
export const PALETAS = [
  ['Preto e branco', h('000000 ffffff')],
  ['Cinza', h('000000 555555 aaaaaa ffffff')],
  ['Portátil verde', h('0f380f 306230 8bac0f 9bbc0f')],
  ['Portátil cinza', h('1f1f1f 4d533c 8b956d c4cfa1')],
  ['CGA ciano', h('000000 55ffff ff55ff ffffff')],
  ['CGA quente', h('000000 55ff55 ff5555 ffff55')],
  ['EGA', h('000000 0000aa 00aa00 00aaaa aa0000 aa00aa aa5500 aaaaaa 555555 5555ff 55ff55 55ffff ff5555 ff55ff ffff55 ffffff')],
  ['Commodore 64', h('000000 ffffff 883932 67b6bd 8b3f96 55a049 40318d bfce72 8b5429 574200 b86962 505050 787878 94e089 7869c4 9f9f9f')],
  ['ZX Spectrum', h('000000 0000d7 d70000 d700d7 00d700 00d7d7 d7d700 d7d7d7')],
  ['Teletexto', h('000000 ff0000 00ff00 ffff00 0000ff ff00ff 00ffff ffffff')],
  ['Três tintas', h('1b1b3a e63946 f4c430 fff8e7')],
  ['Risografia', h('20243f 0078bf ff48b0 ffe800 fdfbf4')],
  ['Sépia', h('1f130a 5b3a1e a87c4f e9d3a6')],
  ['Âmbar', h('120700 5c2c00 c46a00 ffb000')],
  ['Fósforo', h('001a06 00591b 00b33c 7dff9b')],
  ['Neon', h('0b0014 3d00ff ff0090 00ffd0 fff700')],
  ['Pôr do sol', h('1a0b2e 6b1d5c d1495b f79256 fbd87f')],
  ['Gelo', h('020b1c 0b3c6f 3d8fc4 a8dcf0 ffffff')],
  ['Limão e azul', h('05060f 1a2bff c8ff2e f4f6ee')],
  ['Terra', h('1c1a17 4f4231 8a6e46 b9a66d e6dfc4')],
];
/** Lê cores de um arquivo de paleta: .hex, .gpl (GIMP), .pal (JASC), .txt ou .json. */
export function lerPaleta(t) {
  const C = [],
    junta = (r, g, b) => C.push('#' + [r, g, b].map(v => Math.min(255, +v).toString(16).padStart(2, '0')).join(''));
  if (/^\s*(GIMP Palette|JASC-PAL)/i.test(t)) {
    for (const l of t.split(/\r?\n/).slice(1)) {
      const q = /^\s*(\d{1,3})\s+(\d{1,3})\s+(\d{1,3})(\s|$)/.exec(l);
      if (q) junta(q[1], q[2], q[3]);
    }
  } else
    for (const l of t.split(/\r?\n/)) {
      if (/^\s*;/.test(l)) continue;
      for (const q of l.matchAll(/(?<![0-9a-f])#?(?:ff)?([0-9a-f]{6})(?![0-9a-f])/gi)) C.push('#' + q[1].toLowerCase());
    }
  return [...new Set(C)].slice(0, 32);
}
