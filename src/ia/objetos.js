// Objetos na foto e no vídeo: pede as caixas ao detector e monta, para o vídeo inteiro, o caminho de cada objeto.
// Como o caminho é calculado com o que vem antes e depois, o resultado é o mesmo na prévia, ao pular no tempo e na exportação.
const LADO = { Rápida: 416, Alta: 640 };
const NOMES =
  'pessoa|bicicleta|carro|moto|avião|ônibus|trem|caminhão|barco|semáforo|hidrante|placa pare|parquímetro|banco|pássaro|gato|cachorro|cavalo|ovelha|vaca|elefante|urso|zebra|girafa|mochila|guarda-chuva|bolsa|gravata|mala|frisbee|esqui|snowboard|bola|pipa|taco|luva|skate|prancha|raquete|garrafa|taça|copo|garfo|faca|colher|tigela|banana|maçã|sanduíche|laranja|brócolis|cenoura|cachorro-quente|pizza|rosquinha|bolo|cadeira|sofá|planta|cama|mesa|vaso sanitário|tela|notebook|mouse|controle|teclado|celular|micro-ondas|forno|torradeira|pia|geladeira|livro|relógio|vaso|tesoura|urso de pelúcia|secador|escova'.split(
    '|',
  );
export const nomeDe = c => NOMES[c] || 'objeto';
export const TIPOS = {
  Tudo: () => true,
  Pessoas: c => c === 0,
  Veículos: c => c >= 1 && c <= 8,
  Animais: c => c >= 14 && c <= 23,
  Coisas: c => c > 8 && (c < 14 || c > 23),
};

let trabalhador = null,
  proximo = 0;
const espera = new Map(),
  estados = new WeakMap(),
  /** aoMudar: há caixas novas para desenhar. aoFalhar: o detector não abriu. */
  sinais = { aoMudar: null, aoFalhar: null };
export { sinais };
function enviar(px, w, h, precisao) {
  if (!trabalhador) {
    trabalhador = new Worker(new URL('./trabalhador.js', import.meta.url), { type: 'module' });
    trabalhador.onmessage = ({ data }) => {
      const e = espera.get(data.id);
      espera.delete(data.id);
      if (data.erro) e?.[1](new Error(data.erro));
      else e?.[0](data.caixas);
    };
    trabalhador.onerror = ev => {
      for (const e of espera.values()) e[1](new Error(ev.message || 'o detector de objetos não abriu'));
      espera.clear();
      trabalhador = null;
    };
  }
  return new Promise((ok, erro) => {
    const id = ++proximo;
    espera.set(id, [ok, erro]);
    trabalhador.postMessage({ id, px: px.buffer, w, h, precisao }, [px.buffer]);
  });
}
let avisado = 0;
function mudou(ja) {
  if (avisado && !ja) return;
  clearTimeout(avisado);
  avisado = setTimeout(
    () => {
      avisado = 0;
      sinais.aoMudar?.();
    },
    ja ? 0 : 140,
  );
}
const medida = (w, h, precisao) => {
  const f = LADO[precisao] / Math.max(w, h);
  return [Math.max(8, Math.round(w * f)), Math.max(8, Math.round(h * f))];
};
function falhou(E, e) {
  E.erro = e;
  console.error('detector de objetos:', e);
  sinais.aoFalhar?.(e);
}

// ── Foto ──────────────────────────────────────────────────────────────────
/** Cada arquivo tem um estado por modelo, então trocar a precisão e voltar não refaz a análise. */
const doArquivo = fonte => estados.get(fonte) || (estados.set(fonte, {}), estados.get(fonte));
function estadoFoto(ctx, precisao) {
  const S = doArquivo(ctx.fonte);
  let E = (S.atual = S[precisao]);
  if (E) return E;
  const [w, h] = medida(ctx.fonte.w, ctx.fonte.h, precisao);
  E = { caixas: null };
  S.atual = S[precisao] = E;
  E.fim = enviar(ctx.amostra(ctx.fonte, w, h), w, h, precisao)
    .then(c => {
      E.caixas = c;
      mudou(true);
    })
    .catch(e => falhou(E, e));
  return E;
}

// ── Vídeo ─────────────────────────────────────────────────────────────────
// Intervalo entre os quadros analisados: 0,1 s em vídeos curtos, até 0,2 s nos longos, para a espera não crescer demais.
const passoDe = dur => Math.max(0.1, Math.min(0.2, dur / 450), dur / 3000);
function estadoVideo(fonte, t, precisao) {
  const S = doArquivo(fonte);
  let E = S[precisao];
  if (!E) {
    const passo = passoDe(fonte.duracao),
      total = Math.max(1, Math.floor((fonte.duracao - 0.02) / passo) + 1);
    E = { passo, total, feitos: 0, caixas: Array(total), tons: [], versao: 0, foco: 0, parado: false };
    S[precisao] = E;
    E.fim = percorrer(E, fonte, precisao).catch(e => falhou(E, e));
  }
  // só o modelo em uso trabalha; o outro espera a vez
  if (S.atual !== E) S.atual = E;
  E.foco = Math.min(E.total - 1, Math.max(0, Math.floor(t / E.passo) - 13));
  return E;
}
/** Percorre o vídeo num elemento à parte, começando perto do ponto que está na tela. */
async function percorrer(E, fonte, precisao) {
  const v = document.createElement('video');
  v.muted = true;
  v.preload = 'auto';
  v.src = fonte.url;
  await new Promise((ok, e) => {
    v.onloadeddata = ok;
    v.onerror = () => e(new Error('o vídeo não pôde ser analisado'));
  });
  const [w, h] = medida(fonte.w, fonte.h, precisao),
    k = new OffscreenCanvas(w, h),
    x = k.getContext('2d', { willReadFrequently: true }),
    pedidas = new Uint8Array(E.total),
    voando = new Set();
  x.imageSmoothingQuality = 'medium';
  const proxima = () => {
    for (let i = E.foco; i < E.total; i++) if (!pedidas[i]) return i;
    for (let i = 0; i < E.foco; i++) if (!pedidas[i]) return i;
    return -1;
  };
  for (let i = proxima(); i >= 0 && !E.parado && !E.erro; i = proxima()) {
    pedidas[i] = 1;
    await new Promise(ok => {
      const z = setTimeout(ok, 3000);
      v.onseeked = () => {
        clearTimeout(z);
        ok();
      };
      v.currentTime = Math.min(i * E.passo + 0.001, v.duration - 0.001);
    });
    if (E.parado) break;
    while (doArquivo(fonte).atual !== E && !E.parado) await new Promise(r => setTimeout(r, 200));
    x.drawImage(v, 0, 0, w, h);
    const px = new Uint8Array(x.getImageData(0, 0, w, h).data.buffer);
    E.tons[i] = tons(px, w, h);
    const p = enviar(px, w, h, precisao)
      .then(c => {
        E.caixas[i] = c;
        E.feitos++;
        E.versao++;
        mudou();
      })
      .catch(e => falhou(E, e))
      .finally(() => voando.delete(p));
    voando.add(p);
    if (voando.size > 1) await Promise.race(voando);
  }
  await Promise.all(voando);
  v.removeAttribute('src');
  v.load();
  mudou(true);
}
/** Miniatura de 8 × 6 em cinza: serve para perceber cortes de cena. */
function tons(px, w, h) {
  const r = new Float32Array(48);
  for (let j = 0; j < 48; j++) {
    const x0 = Math.floor(((j % 8) * w) / 8),
      y0 = Math.floor((((j / 8) | 0) * h) / 6);
    let s = 0,
      n = 0;
    for (let y = y0; y < y0 + h / 6 - 1; y += 3)
      for (let x = x0; x < x0 + w / 8 - 1; x += 3, n++) {
        const i = (y * w + x) * 4;
        s += px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11;
      }
    r[j] = s / n;
  }
  return r;
}
const iou = (a, b) => {
  const x = Math.min(a.x + a.w / 2, b.x + b.w / 2) - Math.max(a.x - a.w / 2, b.x - b.w / 2),
    y = Math.min(a.y + a.h / 2, b.y + b.h / 2) - Math.max(a.y - a.h / 2, b.y - b.h / 2);
  return x <= 0 || y <= 0 ? 0 : (x * y) / (a.w * a.h + b.w * b.h - x * y);
};
const FORTE = 0.32;
/** Liga as caixas de um instante ao outro. Um objeto que some por até 1,2 s continua sendo o mesmo. */
export function montar(E) {
  const todas = [],
    memoria = Math.max(2, Math.round(1.2 / E.passo));
  let vivas = [];
  for (let k = 0; k < E.total; k++) {
    if (!E.caixas[k]) {
      vivas = [];
      continue;
    }
    if (E.tons[k] && E.tons[k - 1]) {
      let d = 0;
      for (let i = 0; i < 48; i++) d += Math.abs(E.tons[k][i] - E.tons[k - 1][i]);
      if (d / 48 > 38) vivas = [];
    }
    const livres = new Set(
      E.caixas[k].map(([x, y, w, h, tipo, nota]) => ({ k, x: x + w / 2, y: y + h / 2, w, h, tipo, nota })).filter(q => q.nota > 0.15),
    );
    for (const f of vivas) {
      const u = f.pts.at(-1),
        n = Math.min(k - u.k, 5);
      f.prev = { x: u.x + f.vx * n, y: u.y + f.vy * n, w: u.w, h: u.h };
      f.livre = true;
    }
    for (const forte of [true, false]) {
      const pares = [];
      for (const f of vivas)
        if (f.livre)
          for (const q of livres) {
            if (q.nota >= FORTE !== forte) continue;
            const i = iou(f.prev, q),
              falta = k - f.pts.at(-1).k,
              dist = Math.hypot((q.x - f.prev.x) / ((q.w + f.prev.w) / 2), (q.y - f.prev.y) / ((q.h + f.prev.h) / 2)),
              area = (q.w * q.h) / (f.prev.w * f.prev.h),
              igual = f.pts.at(-1).tipo === q.tipo;
            if (area > 3.2 || area < 0.31) continue;
            if (forte ? i > 0.12 || (igual && dist < 0.55 + 0.08 * Math.min(falta, 5)) : i > 0.35 && igual)
              pares.push([1 - i + dist * 0.3 + (igual ? 0 : 0.35), f, q]);
          }
      pares.sort((a, b) => a[0] - b[0]);
      for (const [, f, q] of pares) {
        if (!f.livre || !livres.has(q)) continue;
        const u = f.pts.at(-1),
          n = q.k - u.k,
          a = f.pts.length === 1 ? 1 : 0.45;
        f.vx += ((q.x - u.x) / n - f.vx) * a;
        f.vy += ((q.y - u.y) / n - f.vy) * a;
        f.pts.push(q);
        f.livre = false;
        livres.delete(q);
      }
    }
    for (const q of livres)
      if (q.nota >= FORTE) {
        const f = { pts: [q], vx: 0, vy: 0 };
        vivas.push(f);
        todas.push(f);
      }
    vivas = vivas.filter(f => k - f.pts.at(-1).k < memoria);
  }
  let id = 0;
  return todas
    .filter(f => f.pts.length >= Math.min(3, E.total))
    .map(f => {
      const votos = {};
      for (const q of f.pts) votos[q.tipo] = (votos[q.tipo] || 0) + q.nota;
      const notas = f.pts.map(q => q.nota).sort((a, b) => b - a);
      return {
        id: ++id,
        pts: f.pts,
        tipo: +Object.entries(votos).sort((a, b) => b[1] - a[1])[0][0],
        nota: notas[Math.floor(notas.length * 0.25)],
      };
    });
}
/** Posição de um caminho no instante k (em passos). Ajusta uma reta aos pontos vizinhos: suaviza sem atrasar. */
function posicao(f, k, sigma) {
  const P = f.pts;
  let a = 0,
    b = P.length - 1;
  while (b - a > 1) {
    const m = (a + b) >> 1;
    if (P[m].k <= k) a = m;
    else b = m;
  }
  const A = P[a],
    B = P[b],
    r = B.k === A.k ? 0 : Math.min(1, Math.max(0, (k - A.k) / (B.k - A.k)));
  if (sigma < 0.3) return Object.fromEntries(['x', 'y', 'w', 'h'].map(q => [q, A[q] + (B[q] - A[q]) * r]));
  // num buraco do caminho, a janela se alarga para alcançar os dois lados
  sigma = Math.max(sigma, (B.k - A.k) / 2);
  while (a > 0 && k - P[a - 1].k < sigma * 3) a--;
  while (b < P.length - 1 && P[b + 1].k - k < sigma * 3) b++;
  let s0 = 0,
    s1 = 0,
    s2 = 0;
  const v = { x: 0, y: 0, w: 0, h: 0 },
    d = { x: 0, y: 0, w: 0, h: 0 };
  for (let i = a; i <= b; i++) {
    const t = P[i].k - k,
      g = Math.exp((-0.5 * t * t) / (sigma * sigma)) * (0.3 + P[i].nota);
    s0 += g;
    s1 += g * t;
    s2 += g * t * t;
    for (const q in v) {
      v[q] += g * P[i][q];
      d[q] += g * t * P[i][q];
    }
  }
  const z = s0 * s2 - s1 * s1;
  for (const q in v) v[q] = z > 1e-6 && q !== 'w' && q !== 'h' ? (s2 * v[q] - s1 * d[q]) / z : v[q] / s0;
  return v;
}

const numerar = L =>
  Object.assign(
    L.map((q, i) => ({ ...q, n: i + 1 })),
    { total: L.length },
  );
/**
 * Objetos no instante atual: { id, n, tipo, nota, al, x, y, w, h }, com x e y no centro, tudo de 0 a 1.
 * n é o número mostrado, sem buracos; total é quantos objetos há no arquivo todo.
 */
export function objetosEm(ctx, { certeza = 40, tipos = 'Tudo', suavizar = 50, precisao = 'Rápida' } = {}) {
  const passa = TIPOS[tipos] || TIPOS.Tudo,
    min = certeza / 100;
  if (!ctx.fonte?.video) {
    const E = estadoFoto(ctx, precisao);
    return numerar(
      (E.caixas || [])
        .map(([x, y, w, h, tipo, nota], i) => ({ id: i + 1, tipo, nota, al: 1, x: x + w / 2, y: y + h / 2, w, h }))
        .filter(q => q.nota >= min && passa(q.tipo)),
    );
  }
  if (!ctx.fonte.url || !isFinite(ctx.fonte.duracao)) return [];
  const E = estadoVideo(ctx.fonte, ctx.t || 0, precisao);
  if (E.montada !== E.versao) {
    E.caminhos = montar(E);
    E.montada = E.versao;
  }
  const k = (ctx.t || 0) / E.passo,
    some = 0.16 / E.passo,
    sigma = ((suavizar / 100) * 0.32) / E.passo,
    out = Object.assign([], { total: 0 });
  for (const f of E.caminhos) {
    if (f.nota < min || !passa(f.tipo)) continue;
    out.total++;
    const a = f.pts[0].k,
      b = f.pts.at(-1).k;
    if (k < a - some || k > b + some) continue;
    const al = Math.min(1, a === 0 ? 1 : (k - a + some) / some, b >= E.total - 2 ? 1 : (b + some - k) / some);
    if (al > 0.02) out.push({ id: f.id, n: out.total, tipo: f.tipo, nota: f.nota, al, ...posicao(f, Math.min(b, Math.max(a, k)), sigma) });
  }
  return out;
}
/** Nomes do que já foi encontrado na foto. Usado nos testes da interface. */
export const achados = fonte => ((fonte && estados.get(fonte)?.atual?.caixas) || []).filter(q => q?.[5] >= 0.45).map(q => nomeDe(q[4]));
/** Andamento da análise: null quando não há nada em curso. */
export function andamento(fonte) {
  const E = fonte && estados.get(fonte)?.atual;
  if (!E || E.erro) return null;
  if (!fonte.video) return E.caixas ? null : 0;
  return E.feitos >= E.total ? null : E.feitos / E.total;
}
/** Espera a análise terminar, ou só o trecho em volta de t. progresso(0..1); sinal.cancelado interrompe a espera. */
export async function esperar(fonte, { progresso, sinal = {}, t = null } = {}) {
  const E = estados.get(fonte)?.atual;
  if (!E) return;
  if (!fonte.video) await E.fim;
  else {
    const c = t === null ? 0 : Math.round(t / E.passo),
      a = t === null ? 0 : Math.max(0, c - 12),
      b = t === null ? E.total - 1 : Math.min(E.total - 1, c + 12),
      pronto = () => {
        for (let i = a; i <= b; i++) if (!E.caixas[i]) return false;
        return true;
      };
    while (!pronto() && !E.erro && !sinal.cancelado) {
      progresso?.(E.feitos / E.total);
      await new Promise(r => setTimeout(r, 60));
    }
  }
  if (E.erro) throw new Error('o reconhecimento de objetos falhou: ' + E.erro.message);
}
/** Abandona a análise de um arquivo que foi fechado. */
export function esquecer(fonte) {
  for (const E of Object.values((fonte && estados.get(fonte)) || {})) E.parado = true;
  if (fonte) estados.delete(fonte);
}
