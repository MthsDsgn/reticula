// Codificador PNG de 16 bits por canal (o navegador embutido só grava 8 bits).
const zlib = require('zlib');
const T = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = b => {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = T[(c ^ b[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const bloco = (t, d) => {
  const b = Buffer.alloc(12 + d.length);
  b.writeUInt32BE(d.length, 0);
  b.write(t, 4, 'latin1');
  d.copy(b, 8);
  b.writeUInt32BE(crc(b.subarray(4, 8 + d.length)), 8 + d.length);
  return b;
};
module.exports = (px, w, h, { alfa = true, nivel = 6 } = {}) =>
  new Promise((ok, erro) => {
    const c = alfa ? 4 : 3,
      bpp = c * 2,
      L = w * bpp,
      cru = Buffer.alloc(h * (L + 1)),
      ant = Buffer.alloc(L),
      at = Buffer.alloc(L);
    for (let y = 0; y < h; y++) {
      let k = y * w * 4,
        j = 0;
      for (let x = 0; x < w; x++, k += 4)
        for (let q = 0; q < c; q++) {
          const v = px[k + q];
          at[j++] = v >> 8;
          at[j++] = v & 255;
        }
      const o = y * (L + 1);
      cru[o] = 2;
      for (let i = 0; i < L; i++) cru[o + 1 + i] = (at[i] - ant[i]) & 255;
      at.copy(ant);
    }
    zlib.deflate(cru, { level: nivel }, (e, z) => {
      if (e) return erro(e);
      const hd = Buffer.alloc(13);
      hd.writeUInt32BE(w, 0);
      hd.writeUInt32BE(h, 4);
      hd[8] = 16;
      hd[9] = alfa ? 6 : 2;
      ok(
        Buffer.concat([
          Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
          bloco('IHDR', hd),
          bloco('sRGB', Buffer.from([0])),
          bloco('IDAT', z),
          bloco('IEND', Buffer.alloc(0)),
        ]),
      );
    });
  });
