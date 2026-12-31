// Roda o detector de objetos fora da janela principal, para a prévia não travar.
// Modelos YOLOX (Apache 2.0): Tiny, com entrada de 416 × 416, e S, com 640 × 640. Recebem BGR de 0 a 255 e conhecem 80 tipos de objeto.
import * as ort from '../terceiros/onnxruntime/ort.wasm.min.mjs';

const MODELOS = { Rápida: ['yolox_tiny', 416], Alta: ['yolox_s', 640] },
  MINIMO = 0.12,
  SALTOS = [8, 16, 32];
ort.env.wasm.wasmPaths = new URL('../terceiros/onnxruntime/', import.meta.url).href;
ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.max(2, Math.min(6, (navigator.hardwareConcurrency || 4) >> 1)) : 1;
const sessoes = {};
const abrir = nome =>
  (sessoes[nome] ||= fetch(new URL(`../../assets/modelos/${nome}.onnx`, import.meta.url))
    .then(r => r.arrayBuffer())
    .then(b => ort.InferenceSession.create(b, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' })));

const sobreposicao = (a, b) => {
  const x = Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]),
    y = Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]);
  if (x <= 0 || y <= 0) return 0;
  return (x * y) / (a[2] * a[3] + b[2] * b[3] - x * y);
};

/** px: bytes RGBA de w × h, com o lado maior igual à entrada do modelo. Devolve caixas [x, y, largura, altura, tipo, certeza], de 0 a 1. */
async function detectar(px, w, h, precisao) {
  const [nome, N] = MODELOS[precisao],
    s = await abrir(nome),
    e = new Float32Array(3 * N * N).fill(114),
    n = N * N;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4,
        j = y * N + x;
      e[j] = px[i + 2];
      e[j + n] = px[i + 1];
      e[j + 2 * n] = px[i];
    }
  const r = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', e, [1, 3, N, N]) }),
    o = r[s.outputNames[0]].data,
    achados = [];
  let k = 0;
  for (const salto of SALTOS) {
    const lado = N / salto;
    for (let gy = 0; gy < lado; gy++)
      for (let gx = 0; gx < lado; gx++, k += 85) {
        const obj = o[k + 4];
        if (obj < MINIMO) continue;
        let tipo = 0,
          nota = 0;
        for (let c = 0; c < 80; c++) if (o[k + 5 + c] > nota) ((nota = o[k + 5 + c]), (tipo = c));
        nota *= obj;
        if (nota < MINIMO) continue;
        const lw = Math.exp(o[k + 2]) * salto,
          lh = Math.exp(o[k + 3]) * salto,
          x0 = Math.max(0, (o[k] + gx) * salto - lw / 2),
          y0 = Math.max(0, (o[k + 1] + gy) * salto - lh / 2),
          x1 = Math.min(w, x0 + lw),
          y1 = Math.min(h, y0 + lh);
        if (x1 - x0 > 2 && y1 - y0 > 2) achados.push([x0 / w, y0 / h, (x1 - x0) / w, (y1 - y0) / h, tipo, nota]);
      }
  }
  // Fica a melhor caixa de cada objeto. Tipos diferentes só se anulam quando a caixa é quase a mesma (carro e caminhão, por exemplo).
  achados.sort((a, b) => b[5] - a[5]);
  const fica = [];
  for (const a of achados) if (fica.length < 60 && !fica.some(b => sobreposicao(a, b) > (a[4] === b[4] ? 0.45 : 0.7))) fica.push(a);
  return fica;
}
self.onmessage = async ({ data: { id, px, w, h, precisao } }) => {
  try {
    self.postMessage({ id, caixas: await detectar(new Uint8Array(px), w, h, precisao) });
  } catch (e) {
    self.postMessage({ id, erro: String(e?.message || e) });
  }
};
