import { Muxer, ArrayBufferTarget } from '../terceiros/mp4-muxer.mjs';
import { renderizar } from '../motor/pilha.js';
import { hex } from '../motor/motor.js';
const ACHATA = `
  uniform vec3 fundo;
  void main() { vec4 c=texture(T,uv); o=vec4(mix(fundo,clamp(c.rgb,0.,1.),c.a),1.); }
`;
/** Escolhe um perfil H.264 que esta máquina consegue gravar. */
async function codificador(w, h, fps, bitrate) {
  for (const codec of ['avc1.640034', 'avc1.640033', 'avc1.640028', 'avc1.4d0028']) {
    const c = { codec, width: w, height: h, framerate: fps, bitrate, latencyMode: 'quality' };
    try {
      if ((await VideoEncoder.isConfigSupported(c)).supported) return c;
    } catch {
      /* tenta o próximo */
    }
  }
  throw new Error('este computador não oferece codificação H.264 para ' + w + '×' + h);
}
/** Áudio do vídeo original, regravado em AAC (ou Opus, quando não há AAC). Devolve null se não houver som. */
async function audioDe(arquivo, dur) {
  if (!arquivo) return null;
  let b;
  try {
    b = await new OfflineAudioContext(2, 48000, 48000).decodeAudioData(await arquivo.arrayBuffer());
  } catch {
    return null;
  }
  const ch = Math.min(2, b.numberOfChannels);
  for (const [codec, nome] of [
    ['mp4a.40.2', 'aac'],
    ['opus', 'opus'],
  ]) {
    const c = { codec, sampleRate: 48000, numberOfChannels: ch, bitrate: 192000 };
    try {
      if ((await AudioEncoder.isConfigSupported(c)).supported)
        return { c, nome, ch, dados: [...Array(ch).keys()].map(i => b.getChannelData(i)), n: Math.min(b.length, Math.round(dur * 48000)) };
    } catch {
      /* sem suporte */
    }
  }
  return null;
}
/** Grava um MP4 quadro a quadro, sem perder nenhum. progresso(0..1); sinal.cancelado interrompe. */
export async function gerarVideo(m, doc, camadas, { w, h, fps, dur, q = 85, fundo = '#000000', fechar, irQuadro, progresso, sinal = {} }) {
  w -= w % 2;
  h -= h % 2;
  const total = Math.max(1, Math.round(dur * fps)),
    bitrate = Math.round(w * h * fps * (0.05 + 0.25 * (q / 100) ** 2)),
    conf = await codificador(w, h, fps, bitrate),
    som = await audioDe(doc.video && doc.arquivo, dur),
    alvo = new ArrayBufferTarget();
  let falha = null;
  const mux = new Muxer({
    target: alvo,
    video: { codec: 'avc', width: w, height: h, frameRate: fps },
    ...(som ? { audio: { codec: som.nome, sampleRate: 48000, numberOfChannels: som.ch } } : {}),
    fastStart: 'in-memory',
    firstTimestampBehavior: 'offset',
  });
  const enc = new VideoEncoder({ output: (c, i) => mux.addVideoChunk(c, i), error: e => (falha = e) });
  enc.configure(conf);
  const cf = hex(fundo);
  for (let i = 0; i < total; i++) {
    if (sinal.cancelado) {
      enc.close();
      return null;
    }
    if (falha) throw falha;
    const t = i / fps;
    await irQuadro?.(t);
    const r = renderizar(m, doc.fonte, camadas, { saida: [w, h], t, dur, fechar }),
      a = m.passe(ACHATA, { T: r, fundo: cf }, m.alvo(w, h)),
      b = m.ler(a);
    m.soltar(r);
    m.soltar(a);
    const f = new VideoFrame(b, {
      format: 'RGBX',
      codedWidth: w,
      codedHeight: h,
      timestamp: Math.round((i * 1e6) / fps),
      duration: Math.round(1e6 / fps),
      colorSpace: { primaries: 'bt709', transfer: 'iec61966-2-1', matrix: 'rgb', fullRange: true },
    });
    enc.encode(f, { keyFrame: i % (fps * 2) === 0 });
    f.close();
    while (enc.encodeQueueSize > 3 && !falha) await new Promise(r => setTimeout(r, 2));
    if (i % 2 === 0) {
      progresso?.(i / total);
      await new Promise(r => setTimeout(r));
    }
  }
  await enc.flush();
  if (falha) throw falha;
  enc.close();
  if (som) {
    let err = null;
    const ae = new AudioEncoder({ output: (c, i) => mux.addAudioChunk(c, i), error: e => (err = e) });
    ae.configure(som.c);
    for (let p = 0; p < som.n; p += 48000) {
      const n = Math.min(48000, som.n - p),
        d = new Float32Array(n * som.ch);
      som.dados.forEach((x, k) => d.set(x.subarray(p, p + n), k * n));
      const a = new AudioData({
        format: 'f32-planar',
        sampleRate: 48000,
        numberOfFrames: n,
        numberOfChannels: som.ch,
        timestamp: Math.round(p / 0.048),
        data: d,
      });
      ae.encode(a);
      a.close();
    }
    await ae.flush();
    if (err) throw err;
    ae.close();
  }
  mux.finalize();
  progresso?.(1);
  return { ext: 'mp4', dados: alvo.buffer, w, h, quadros: total, som: som?.nome || null };
}
/** Carrega um vídeo e garante que o primeiro quadro já foi decodificado (só 'loadeddata' ainda entrega preto). */
export async function carregarVideo(blob) {
  const v = document.createElement('video');
  v.muted = true;
  v.playsInline = true;
  v.preload = 'auto';
  v.src = URL.createObjectURL(blob);
  try {
    await new Promise((ok, e) => {
      v.onloadeddata = ok;
      v.onerror = e;
      setTimeout(e, 15000);
    });
  } catch {
    URL.revokeObjectURL(v.src);
    return null;
  }
  const vai = t =>
    new Promise(ok => {
      const z = setTimeout(ok, 2500);
      v.addEventListener(
        'seeked',
        () => {
          clearTimeout(z);
          ok();
        },
        { once: true },
      );
      v.currentTime = t;
    });
  if (!isFinite(v.duration)) {
    await vai(1e7);
    await new Promise(r => setTimeout(r, 50));
  }
  await vai(0.002);
  return v;
}
