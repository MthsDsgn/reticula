// Interface: estado do documento, camadas, painel, marcações sobre a imagem e atalhos.
// O desenho em si é feito pelo motor (src/motor); aqui só se decide o que e quando desenhar.
import { Motor } from '../motor/motor.js';
import { renderizar, MISTURAS, animavel, CURVAS, CAMINHOS } from '../motor/pilha.js';
import { LISTA, EFEITOS, CATEGORIAS } from '../efeitos/indice.js';
import { padroes, faixa } from '../motor/contexto.js';
import { coresDe } from '../efeitos/reticulas.js';
import { sortear } from './sorteio.js';
import { controle, el, enfeitar } from './controles.js';
import { LISTA_GRADE, sortearCelulas } from '../efeitos/grade.js';
import { paramsSub } from '../efeitos/subfiltros.js';
import { dialogoExportar } from './exportar.js';
import { carregarVideo } from './video.js';
import { esfera } from './esfera.js';
import { fundo } from './fundo.js';
import { sinais, andamento, esquecer, achados } from '../ia/objetos.js';
import { ICONES_CATEGORIA, ICONES_CAMADA } from './icones.js';
import { AJUSTES_MINIATURA } from './miniaturas.js';
const $ = s => document.querySelector(s),
  tela = $('#tela'),
  palco = $('#palco'),
  sobre = $('#sobre'),
  corpo = $('#corpo');
let m;
try {
  m = new Motor(tela);
} catch (e) {
  document.body.innerHTML = `<p style="padding:40px;font-size:16px">Não foi possível iniciar a placa de vídeo. Atualize o driver de vídeo e abra o Retícula de novo.<br><br>${e.message}</p>`;
  throw e;
}

// ── Estado ────────────────────────────────────────────────────────────────
const doc = { fonte: null, nome: 'imagem', w: 0, h: 0 };
let camadas = [],
  sel = -1,
  prox = 1,
  hist = [],
  pos = -1,
  exportado = -1,
  aba = 'ed',
  celSel = 0,
  regSel = -1,
  res = null,
  vis = { z: 1, x: 0, y: 0, ajusta: true },
  semMarcas = false,
  tAgora = 0,
  tocando = false,
  durAnim = 5,
  comp = { on: false, p: 0.5, orig: false },
  tempo = 0;
const clone = v => structuredClone(v),
  foto = () => ({ camadas: clone(camadas), sel });
window.__alterado = () => doc.fonte && pos !== exportado && camadas.length > 0;
function registrar(nome, junta) {
  const u = hist[pos];
  if (junta && u && u.junta === junta && pos === hist.length - 1 && performance.now() - u.t < 1200) {
    u.e = foto();
    u.t = performance.now();
  } else {
    hist = hist.slice(0, pos + 1);
    hist.push({ nome, e: foto(), junta, t: performance.now() });
    if (hist.length > 120) hist.shift();
    pos = hist.length - 1;
    if (exportado > pos) exportado = -1;
  }
  botoes();
  if (aba === 'hi') painel();
}
function irPara(i) {
  if (i < 0 || i >= hist.length) return;
  pos = i;
  const e = clone(hist[i].e);
  camadas = e.camadas;
  sel = e.sel;
  botoes();
  painel();
  marcar();
  pedir();
}
const botoes = () => {
  $('#desfazer').disabled = pos <= 0;
  $('#refazer').disabled = pos >= hist.length - 1;
  $('#exportar').disabled = !doc.fonte;
  for (const i of ['dividir', 'verOriginal', 'menos', 'mais', 'zoom']) $('#' + i).disabled = !doc.fonte;
};

// ── Renderização: leve durante o arraste, em resolução cheia ao parar ───────
let fila = 0,
  tCheio,
  usoLeve = false;
function pedir(leve) {
  usoLeve = !!leve;
  clearTimeout(tCheio);
  if (!fila)
    fila = requestAnimationFrame(() => {
      fila = 0;
      processar(usoLeve);
      if (usoLeve) tCheio = setTimeout(() => processar(false), 180);
    });
}
function tamanho(leve) {
  const M = Math.max(doc.w, doc.h),
    telaPx = Math.min(2600, Math.max(palco.clientWidth, palco.clientHeight) * devicePixelRatio),
    lim = leve ? 1100 : Math.min(4096, m.maximo, Math.max(M, telaPx)),
    f = leve ? Math.min(1, lim / M) : lim / M;
  return [Math.max(1, Math.round(doc.w * f)), Math.max(1, Math.round(doc.h * f))];
}
function processar(leve) {
  if (!doc.fonte || m.perdido) return;
  const t = performance.now();
  try {
    const r = renderizar(m, doc.fonte, camadas, { saida: tamanho(leve), t: tAgora, dur: duracao() });
    if (res) m.soltar(res);
    res = r;
  } catch (e) {
    console.error(e);
    avisar('Este ajuste não pôde ser processado: ' + e.message.slice(0, 160), true);
    return;
  }
  desenhar();
  mostrarAnalise();
  if (!leve) {
    m.sincronizar();
    tempo = performance.now() - t;
    info();
  }
}
const VISTA = `
  uniform sampler2D B;
  uniform vec4 v;
  uniform float corte;
  void main() {
    vec2 s=vec2(uv.x,1.-uv.y)*R;
    vec2 u=(s-v.xy)/v.zw;
    if(u.x<0.||u.y<0.||u.x>1.||u.y>1.) { o=vec4(0.); return; }
    vec4 c=s.x<corte?texture(B,u):texture(T,u);
    vec2 q=floor(s/9.);
    vec3 x=vec3(mod(q.x+q.y,2.)<.5?.32:.24);
    o=vec4(mix(x,c.rgb,c.a),1.);
  }
`;
const caixa = () => {
  const w = palco.clientWidth,
    h = palco.clientHeight - ($('#tempo').hidden ? 0 : 60);
  if (vis.ajusta) {
    vis.z = Math.min((w - 40) / doc.w, (h - 40) / doc.h, 8);
    vis.x = vis.y = 0;
  }
  const W = doc.w * vis.z,
    H = doc.h * vis.z;
  return { x: (w - W) / 2 + vis.x, y: (h - H) / 2 + vis.y, w: W, h: H };
};
function desenhar() {
  if (!doc.fonte || !res) return;
  const d = devicePixelRatio,
    w = Math.round(palco.clientWidth * d),
    h = Math.round(palco.clientHeight * d);
  if (tela.width !== w || tela.height !== h) {
    tela.width = w;
    tela.height = h;
  }
  const c = caixa(),
    corte = comp.orig ? 1e6 : comp.on ? (c.x + c.w * comp.p) * d : -1;
  m.mipmaps(res);
  m.mipmaps(doc.fonte);
  const gl = m.gl;
  for (const t of [res, doc.fonte]) {
    gl.bindTexture(gl.TEXTURE_2D, t.tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, vis.z * d > 2.5 ? gl.NEAREST : gl.LINEAR);
  }
  m.passe(VISTA, { T: res, B: doc.fonte, v: [c.x * d, c.y * d, c.w * d, c.h * d], corte }, null);
  gl.bindTexture(gl.TEXTURE_2D, res.tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.bindTexture(gl.TEXTURE_2D, doc.fonte.tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  $('#zoom').textContent = Math.round(vis.z * 100 * d) + '%';
  if (!semMarcas) marcacoes(c);
}
function info() {
  $('#info').textContent = doc.fonte
    ? `${doc.nome} · ${doc.w} × ${doc.h} · ${tempo < 1000 ? Math.round(tempo) + ' ms' : (tempo / 1000).toFixed(1).replace('.', ',') + ' s'}`
    : '';
}
let tAv;
function avisar(t, erro, acao) {
  const a = $('#aviso');
  a.className = erro ? 'erro' : '';
  a.textContent = t;
  if (acao) a.append(el('button', { onclick: acao[1] }, acao[0]));
  clearTimeout(tAv);
  tAv = setTimeout(() => (a.textContent = ''), erro ? 9000 : 6000);
}
m.aoPerder = () => avisar('A placa de vídeo reiniciou. Guarde seus ajustes como predefinição, se quiser, e abra o Retícula de novo.', true);

// ── Análise de objetos: roda ao fundo e atualiza a tela conforme encontra ──
function mostrarAnalise() {
  const a = $('#analise'),
    usa = camadas.some(c => !c.oculta && EFEITOS[c.efeito]?.objetos?.({ ...padroes(EFEITOS[c.efeito]), ...c.v })),
    k = usa ? andamento(doc.fonte) : null;
  a.hidden = k === null;
  if (k === null) return;
  a.firstElementChild.value = k;
  a.lastElementChild.textContent = doc.video ? `Procurando objetos no vídeo: ${Math.floor(k * 100)}%` : 'Procurando objetos';
}
sinais.aoMudar = () => {
  mostrarAnalise();
  if (!tocando && !buscando && $('#dlg').open === false) pedir();
};
sinais.aoFalhar = e => {
  mostrarAnalise();
  avisar('O reconhecimento de objetos não abriu neste computador (' + e.message.slice(0, 120) + '). O resto continua funcionando.', true);
};

// ── Tempo: animação de efeitos e vídeo ─────────────────────────────────────
const duracao = () => (doc.video ? doc.video.duration : durAnim),
  temTempo = () => !!doc.fonte && (!!doc.video || animavel(camadas)),
  seg = s => s.toFixed(1).replace('.', ',');
function barra() {
  const b = $('#tempo'),
    on = temTempo();
  b.hidden = !on;
  if (!on) {
    if (tocando) parar();
    tAgora = 0;
    return;
  }
  const d = duracao(),
    r = $('#cursor');
  r.max = d;
  r.step = 0.01;
  r.value = tAgora;
  enfeitar(r);
  $('#rotulo').textContent = `${seg(tAgora)} / ${seg(d)} s`;
  $('#tocar').textContent = tocando ? 'Pausar' : 'Tocar';
  $('#durBloco').hidden = !!doc.video;
}
/** Leva o vídeo ao instante t e espera o quadro certo ficar pronto. */
export function irQuadro(t) {
  const v = doc.video;
  if (!v) return Promise.resolve();
  return new Promise(ok => {
    const alvo = Math.min(Math.max(0, t), Math.max(0, v.duration - 0.001));
    if (Math.abs(v.currentTime - alvo) < 1e-4 && v.readyState >= 2) {
      m.quadro(doc.fonte, v);
      return ok();
    }
    const f = () => {
        clearTimeout(z);
        v.removeEventListener('seeked', f);
        m.quadro(doc.fonte, v);
        ok();
      },
      z = setTimeout(f, 3000);
    v.addEventListener('seeked', f);
    v.currentTime = alvo;
  });
}
let t0 = 0;
function tocar() {
  if (!temTempo()) return;
  tocando = true;
  if (doc.video) {
    doc.video.currentTime = tAgora >= duracao() - 0.05 ? 0 : tAgora;
    doc.video.loop = true;
    doc.video.play();
  } else t0 = performance.now() - tAgora * 1000;
  barra();
  requestAnimationFrame(passo);
}
function parar() {
  tocando = false;
  doc.video?.pause();
  barra();
  pedir();
}
function passo() {
  if (!tocando) return;
  if (!temTempo()) return parar();
  if (doc.video) {
    tAgora = doc.video.currentTime;
    if (doc.video.readyState >= 2) m.quadro(doc.fonte, doc.video);
  } else tAgora = ((performance.now() - t0) / 1000) % durAnim;
  semMarcas = true;
  processar(true);
  semMarcas = false;
  m.sincronizar();
  const r = $('#cursor');
  r.value = tAgora;
  enfeitar(r);
  $('#rotulo').textContent = `${seg(tAgora)} / ${seg(duracao())} s`;
  requestAnimationFrame(passo);
}
/** Alguns efeitos comparam com instantes anteriores: ao parar num ponto qualquer, passa antes por eles. */
async function preparar(x) {
  for (const c of doc.video ? camadas.filter(c => !c.oculta && EFEITOS[c.efeito].antes) : [])
    for (const a of EFEITOS[c.efeito].antes({ ...padroes(EFEITOS[c.efeito]), ...c.v }))
      if (x - a >= 0) {
        tAgora = x - a;
        await irQuadro(tAgora);
        processar(true);
      }
}
let buscando = false,
  proxT = null;
async function buscar(t) {
  proxT = t;
  if (buscando) return;
  buscando = true;
  while (proxT !== null) {
    const x = proxT;
    proxT = null;
    await preparar(x);
    tAgora = x;
    await irQuadro(x);
    processar(true);
  }
  buscando = false;
  pedir();
  barra();
}
async function abrirVideo(b, nome) {
  const v = await carregarVideo(b);
  if (!v) return avisar('Não consegui abrir esse vídeo. MP4 (H.264), WebM e MOV compatível funcionam.', true);
  if (Math.max(v.videoWidth, v.videoHeight) > m.maximo) return avisar('Esse vídeo é maior do que a sua placa consegue processar.', true);
  definir(m.textura(v), nome.replace(/\.[^.]+$/, ''), false, v, b);
}

// ── Abrir imagens ─────────────────────────────────────────────────────────
async function abrirBlob(b, nome) {
  if (b.type.startsWith('video/') || /\.(mp4|webm|mov|m4v|mkv)$/i.test(nome)) return abrirVideo(b, nome);
  let im;
  const url = URL.createObjectURL(b);
  try {
    im = new Image();
    im.src = url;
    await im.decode();
  } catch {
    return avisar('Não consegui ler esse arquivo. Use PNG, JPEG, WebP, BMP, GIF, AVIF, MP4 ou WebM.', true);
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  let W = im.naturalWidth,
    H = im.naturalHeight,
    reduz = Math.max(W, H) > m.maximo,
    fonte = im;
  if (reduz) {
    const f = m.maximo / Math.max(W, H);
    fonte = await createImageBitmap(im, { resizeWidth: (W * f) | 0, resizeHeight: (H * f) | 0, resizeQuality: 'high' });
  }
  definir(m.textura(fonte), nome.replace(/\.[^.]+$/, ''));
  if (reduz) avisar(`Sua placa de vídeo trabalha com até ${m.maximo} px. A imagem foi reduzida para caber.`);
}
function definir(t, nome, branca, video = null, arquivo = null) {
  tocando = false;
  if (doc.video) {
    doc.video.pause();
    URL.revokeObjectURL(doc.video.src);
  }
  tAgora = 0;
  doc.video = video;
  doc.arquivo = arquivo;
  esquecer(doc.fonte);
  if (doc.fonte) m.apagar(doc.fonte);
  if (res) {
    m.soltar(res);
    res = null;
  }
  m.esvaziar();
  Object.assign(doc, { fonte: t, nome, w: t.w, h: t.h });
  vis.ajusta = true;
  document.body.classList.add('com-imagem');
  if (pos < 0) registrar(video ? 'Vídeo aberto' : 'Imagem aberta');
  else registrar('Imagem trocada');
  if (!camadas.length) exportado = pos;
  painel();
  processar(false);
  barra();
  if (!branca) miniaturas();
}
const abrir = async () => {
  const r = await nativo.abrir();
  if (r) abrirBlob(new Blob([r.dados]), r.nome);
};
function pagina(p, tipo = 'jornal') {
  const [a, b] = p.split(':').map(Number),
    f = 2160 / Math.min(a, b),
    c = el('canvas');
  c.width = Math.round(a * f);
  c.height = Math.round(b * f);
  if (Math.max(c.width, c.height) > 3840) {
    const k = 3840 / Math.max(c.width, c.height);
    c.width *= k;
    c.height *= k;
  }
  const x = c.getContext('2d');
  x.fillStyle = tipo === 'texto' ? '#0b0b0b' : '#eee9dc';
  x.fillRect(0, 0, c.width, c.height);
  definir(m.textura(c), tipo === 'texto' ? 'texto' : 'recorte', true);
  aplicar(tipo, true);
}

// ── Camadas ───────────────────────────────────────────────────────────────
function aplicar(id, soma) {
  if (!doc.fonte) return avisar('Abra uma imagem primeiro.', false, ['Usar exemplo', () => exemplo(id)]);
  const c = { id: prox++, efeito: id, v: padroes(EFEITOS[id]), opacidade: 100, mistura: 'Normal', oculta: false };
  if (soma || sel < 0) {
    camadas.splice(sel + 1, 0, c);
    sel++;
  } else camadas[sel] = c;
  celSel = Math.max(0, +Object.keys(c.v.celulas || {})[0] || 0);
  regSel = -1;
  aba = 'ed';
  registrar((soma ? 'Somar ' : 'Aplicar ') + EFEITOS[id].nome);
  painel();
  marcar();
  correr();
  pedir();
}
const exemplo = async id => {
  await abrirBlob(await (await fetch('../../assets/imagens/exemplo.png')).blob(), 'exemplo.png');
  if (id) aplicar(id);
};
fundo($('#fundo'));
const impulso = esfera($('#esfera')),
  correr = () => {
    impulso();
    const c = $('#console');
    c.classList.remove('corre');
    void c.offsetWidth;
    c.classList.add('corre');
  };
const marcar = () => document.querySelectorAll('.ef').forEach(e => e.classList.toggle('ativo', camadas[sel]?.efeito === e.dataset.id));
const mudar = (k, v, nome, final) => {
  const c = camadas[sel];
  c.v[k] = v;
  registrar(nome, `${c.id}.${k}`);
  marcarModelo();
  barra();
  if (final && doc.video && !tocando && EFEITOS[c.efeito].antes) buscar(tAgora);
  else pedir(!final);
  if (final) marcacoes();
};

// ── Catálogo com miniaturas calculadas ao vivo ─────────────────────────────
const svg = d => `<svg viewBox="0 0 16 16" aria-hidden="true">${d}</svg>`,
  doca = $('#doca');
let cat = 'Todos';
function encaixar() {
  const b = doca.querySelector('[aria-selected=true]'),
    e = doca.querySelector('.encaixe');
  if (b) {
    e.style.setProperty('--y', b.offsetTop + 'px');
  }
}
function categoria(c, foco) {
  cat = c;
  $('#busca').value = '';
  for (const b of doca.querySelectorAll('button')) {
    const s = b.dataset.cat === c;
    b.setAttribute('aria-selected', s);
    b.tabIndex = s ? 0 : -1;
    if (s && foco) b.focus();
  }
  encaixar();
  catalogo();
  const L = $('#lista');
  L.scrollTop = 0;
  L.classList.remove('troca');
  void L.offsetWidth;
  L.classList.add('troca');
}
function catalogo() {
  const L = $('#lista'),
    norma = t =>
      t
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, ''),
    q = norma($('#busca').value.trim()),
    casa = e => (q ? norma([e.nome, e.desc, e.cat, e.ref].join(' ')).includes(q) : cat === 'Todos' || e.cat === cat);
  let n = 0;
  if (!L.children.length) {
    for (const c of ['Todos', ...CATEGORIAS]) {
      const b = el(
        'button',
        {
          role: 'tab',
          title: c === 'Todos' ? 'Todos os efeitos' : c,
          tabIndex: c === cat ? 0 : -1,
          innerHTML: svg(ICONES_CATEGORIA[c] || ''),
          onclick: () => categoria(c),
        },
        el('span', {}, c),
        el('small', {}, c === 'Todos' ? LISTA.length : LISTA.filter(e => e.cat === c).length),
      );
      b.dataset.cat = c;
      b.setAttribute('aria-selected', c === cat);
      b.setAttribute('aria-label', b.title);
      doca.append(b);
    }
    doca.onkeydown = e => {
      const T = ['Todos', ...CATEGORIAS],
        d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (d) e.preventDefault();
      if (d) categoria(T[(T.indexOf(cat) + d + T.length) % T.length], true);
    };
    for (const c of CATEGORIAS) {
      const g = el('div', { className: 'efeitos' });
      for (const e of LISTA.filter(e => e.cat === c)) {
        const t = el('canvas', { width: 504, height: 336 }),
          d = el(
            'div',
            { className: 'ef' },
            el('button', { title: e.desc, onclick: () => aplicar(e.id) }, t, el('span', {}, e.nome)),
            el('button', {
              className: 'soma',
              title: `Somar ${e.nome} por cima`,
              ariaLabel: `Somar ${e.nome} por cima`,
              innerHTML: svg('<path d="M3 8h10M8 3v10"/>'),
              onclick: () => aplicar(e.id, true),
            }),
          );
        d.dataset.id = e.id;
        g.append(d);
      }
      L.append(el('section', {}, el('h2', {}, c), g));
    }
  }
  L.querySelectorAll('.ef').forEach(d => {
    d.hidden = !casa(EFEITOS[d.dataset.id]);
    n += !d.hidden;
  });
  L.querySelectorAll('section').forEach(s => (s.hidden = !s.querySelector('.ef:not([hidden])')));
  L.querySelector('.nada')?.remove();
  if (!n) L.append(el('p', { className: 'nada nota' }, 'Nenhum efeito com esse nome.'));
}
let gMini = 0;
async function miniaturas() {
  const g = ++gMini;
  let f = doc.fonte,
    propria = false;
  if (!f) {
    const im = new Image();
    im.src = '../../assets/imagens/exemplo.png';
    await im.decode();
    f = m.textura(im);
    propria = true;
  }
  const W = 504,
    H = 336;
  m.mipmaps(f);
  const base = m.passe(
    `uniform vec2 a; void main(){ vec2 u=(uv-.5)*a+.5; o=texture(T,u); }`,
    { T: f, a: f.w / f.h > 1.5 ? [(1.5 * f.h) / f.w, 1] : [1, f.w / f.h / 1.5] },
    m.alvo(W, H),
  );
  // os cartões da tela inicial vêm primeiro
  const naFrente = e => (document.querySelector(`#flutua [data-id=${e.id}]`) ? 0 : 1);
  for (const e of [...LISTA].sort((a, b) => naFrente(a) - naFrente(b))) {
    await new Promise(r => setTimeout(r, 24));
    if (g !== gMini) break;
    try {
      const r = renderizar(m, base, [{ efeito: e.id, v: AJUSTES_MINIATURA[e.id] || {} }], { u: 0.62 }),
        b = m.ler(r);
      m.soltar(r);
      const k = el('canvas', { width: W, height: H });
      k.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(b.buffer), W, H), 0, 0);
      const x = document.querySelector(`.ef[data-id=${e.id}] canvas`).getContext('2d');
      x.imageSmoothingQuality = 'high';
      x.clearRect(0, 0, W, H);
      x.drawImage(k, 0, 0);
      document.querySelector(`#flutua [data-id=${e.id}] canvas`)?.getContext('2d').drawImage(k, 0, 0);
    } catch (q) {
      console.error(e.id, q);
    }
  }
  m.soltar(base);
  if (propria) m.apagar(f);
}

// ── Painel de ajustes ──────────────────────────────────────────────────────
const icone = (n, t, f, d) => {
  const b = el('button', {
    title: t,
    ariaLabel: t,
    disabled: !!d,
    onclick: e => {
      e.stopPropagation();
      f();
    },
  });
  b.innerHTML = ICONES_CAMADA[n];
  return b;
};
const guardadas = () => JSON.parse(localStorage.getItem('predefinicoes') || '{}'),
  guardar = o => localStorage.setItem('predefinicoes', JSON.stringify(o));
/** Painel inferior: efeito atual e modelos prontos. */
function consoleEfeito() {
  const c = camadas[sel],
    ef = c && EFEITOS[c.efeito],
    M = $('#modelos'),
    rol = M.scrollLeft;
  $('#cNome').textContent = ef ? ef.nome : doc.fonte ? 'Sem efeito' : 'Tudo pronto';
  $('#cSub').textContent = !ef
    ? doc.fonte
      ? 'Escolha um ao lado'
      : 'Abra uma foto ou vídeo'
    : camadas.length > 1
      ? `Camada ${sel + 1} de ${camadas.length}`
      : ef.cat;
  $('#guardar').hidden = !ef;
  if (!ef) return M.replaceChildren();
  const g = guardadas()[ef.id] || [],
    usar = (n, v, anim) => {
      if (anim !== undefined) c.anim = clone(anim);
      c.v = { ...padroes(ef), ...clone(v), ...fotosDe(ef, c.v) };
      registrar(`${ef.nome}: ${n}`);
      painel();
      if (EFEITOS[c.efeito].antes && doc.video && !tocando) buscar(tAgora);
      else pedir();
    };
  const L = [...(ef.modelos || [])];
  if (!L.some(([, v]) => !Object.keys(v).length)) L.unshift(['Padrão', {}]);
  M.replaceChildren(
    ...L.map(([n, v]) => {
      const b = el('button', { onclick: () => usar(n, v) }, n);
      b.modelo = v;
      return b;
    }),
    ...g.map((q, i) => {
      const b = el(
        'button',
        {
          title: 'Clique com o botão direito para apagar',
          onclick: () => usar(q.nome, q.v, q.anim || {}),
          oncontextmenu: e => {
            e.preventDefault();
            const o = guardadas();
            o[ef.id].splice(i, 1);
            guardar(o);
            painel();
            avisar(`Modelo “${q.nome}” apagado.`);
          },
        },
        '★ ' + q.nome,
      );
      b.modelo = q.v;
      return b;
    }),
  );
  M.scrollLeft = rol;
  marcarModelo();
  sobra();
}
const fotosDe = (ef, v) => Object.fromEntries(ef.params.filter(p => p.t === 'imagem').map(p => [p.k, v[p.k]]));
function marcarModelo() {
  const c = camadas[sel];
  if (!c) return;
  const ef = EFEITOS[c.efeito],
    atual = JSON.stringify({ ...padroes(ef), ...c.v });
  let achou = false;
  for (const b of $('#modelos').children)
    if (b.modelo) {
      const s = !achou && JSON.stringify({ ...padroes(ef), ...b.modelo, ...fotosDe(ef, c.v) }) === atual;
      achou ||= s;
      b.setAttribute('aria-pressed', s);
    }
}
const sobra = () => {
  const M = $('#modelos');
  M.classList.toggle('sobraE', M.scrollLeft > 4);
  M.classList.toggle('sobraD', M.scrollLeft + M.clientWidth < M.scrollWidth - 4);
};
$('#modelos').onscroll = sobra;
new ResizeObserver(sobra).observe($('#modelos'));
$('#guardar').onclick = nomear;
$('#modelos').addEventListener(
  'wheel',
  e => {
    e.currentTarget.scrollLeft += e.deltaY + e.deltaX;
  },
  { passive: true },
);
function painel() {
  barra();
  consoleEfeito();
  $('#abaEd').setAttribute('aria-selected', aba === 'ed');
  $('#abaHi').setAttribute('aria-selected', aba === 'hi');
  const rol = corpo.scrollTop;
  corpo.replaceChildren();
  if (aba === 'hi') {
    const d = el('div', { className: 'hist' });
    hist.forEach((q, i) =>
      d.append(el('button', { className: i === pos ? 'atual' : i > pos ? 'fut' : '', onclick: () => irPara(i) }, q.nome)),
    );
    corpo.append(
      hist.length
        ? d
        : el('p', { className: 'nota' }, 'As alterações aparecem aqui conforme você edita. Clique em uma delas para voltar àquele ponto.'),
    );
    return;
  }
  if (!camadas.length)
    return corpo.append(
      el(
        'p',
        { className: 'nota' },
        doc.fonte
          ? 'Escolha um efeito à esquerda. Para combinar efeitos, use o + do cartão.'
          : 'Os ajustes do efeito aparecem aqui depois que você abrir uma imagem.',
      ),
    );
  [...camadas.keys()].reverse().forEach(i => {
    const c = camadas[i];
    corpo.append(
      el(
        'div',
        {
          className: `camada${i === sel ? ' sel' : ''}${c.oculta ? ' off' : ''}`,
          tabIndex: 0,
          onclick: () => {
            sel = i;
            regSel = -1;
            painel();
            marcar();
            marcacoes();
          },
          onkeydown: e => {
            if (e.key === 'Enter' && e.target === e.currentTarget) e.currentTarget.click();
          },
        },
        el('span', {}, EFEITOS[c.efeito].nome),
        icone('cima', 'Subir camada', () => mover(i, 1), i === camadas.length - 1),
        icone('baixo', 'Descer camada', () => mover(i, -1), i === 0),
        icone('olho', c.oculta ? 'Mostrar' : 'Ocultar', () => {
          c.oculta = !c.oculta;
          registrar((c.oculta ? 'Ocultar ' : 'Mostrar ') + EFEITOS[c.efeito].nome);
          painel();
          pedir();
        }),
        icone('x', 'Remover', () => {
          camadas.splice(i, 1);
          sel = Math.min(sel >= i ? sel - 1 : sel, camadas.length - 1);
          if (sel < 0 && camadas.length) sel = 0;
          registrar('Remover ' + EFEITOS[c.efeito].nome);
          painel();
          marcar();
          pedir();
        }),
      ),
    );
  });
  const c = camadas[sel];
  if (!c) return;
  const ef = EFEITOS[c.efeito];
  corpo.append(
    el(
      'div',
      { className: 'tit' },
      el('h2', {}, ef.nome),
      el(
        'button',
        {
          title: 'Sortear os ajustes. Os travados com o cadeado ficam como estão',
          onclick: () => {
            c.v = sortear(ef, c.v, c.trava, !!doc.video);
            registrar('Sortear ' + ef.nome);
            painel();
            pedir();
          },
        },
        'Sortear',
      ),
      el(
        'button',
        {
          onclick: () => {
            c.v = padroes(ef);
            delete c.anim;
            registrar('Restaurar ' + ef.nome);
            painel();
            pedir();
          },
        },
        'Restaurar',
      ),
    ),
    el('p', { className: 'desc' }, ef.desc),
  );
  if (ef.id === 'grade') painelGrade(c);
  if (ef.id === 'rastreio' && c.v.manual)
    corpo.append(
      el(
        'p',
        { className: 'nota' },
        'Arraste sobre a imagem para criar um quadro. Clique em um quadro para selecioná-lo, arraste para mover, puxe os cantos para redimensionar e aperte Delete para apagar.',
      ),
    );
  const itens = [];
  for (const p of ef.params) {
    if (p.t === 'dado' || p.t === 'oculto') continue;
    const n =
      p.t === 'grupo'
        ? el('h3', {}, p.n)
        : controle(p, c.v[p.k], (v, fim) => {
            mudar(p.k, v, `${ef.nome}: ${p.n}`, fim);
            if (['chave', 'op'].includes(p.t)) {
              visivel();
              if (p.k === 'manual') {
                if (v && !c.v.regioes.length) c.v.regioes = [];
                painel();
              }
            }
            marcacoes();
          });
    const bloco = p.t === 'grupo' ? n : ferramentas(p, n, c, ef);
    itens.push([p, bloco]);
    corpo.append(bloco);
  }
  const visivel = () => {
    let gr = null,
      tem = false;
    for (const [p, n] of itens) {
      if (p.t === 'grupo') {
        if (gr) gr.hidden = !tem;
        gr = n;
        tem = false;
        continue;
      }
      const s = (!p.q || p.q(c.v, !!doc.video)) && !(doc.video ? p.soFoto : p.soVideo);
      n.hidden = !s;
      tem ||= s;
    }
    if (gr) gr.hidden = !tem;
  };
  visivel();
  corpo.append(el('h3', {}, 'Camada'));
  corpo.append(
    controle(faixa('', 'Opacidade', 0, 100, 1, 100, '%'), c.opacidade, (v, fim) => {
      c.opacidade = v;
      registrar('Opacidade', c.id + '.op');
      pedir(!fim);
    }),
  );
  const s = el(
    'select',
    {
      ariaLabel: 'Modo de mesclagem',
      onchange: () => {
        c.mistura = s.value;
        registrar('Mesclagem: ' + s.value);
        pedir();
      },
    },
    ...MISTURAS.map(q => el('option', { selected: q === c.mistura }, q)),
  );
  corpo.append(el('div', { className: 'par' }, el('div', { className: 'nome' }, 'Mesclagem com a camada de baixo'), s));
  corpo.scrollTop = rol;
}
/** Cadeado (fica fora do sorteio) e relógio (o controle muda com o tempo) ao lado do nome do ajuste. */
function ferramentas(p, n, c, ef) {
  if (p.t === 'texto' || p.t === 'imagem') return n;
  const presa = () => !!c.trava?.[p.k],
    cad = el('button', { className: 'fer', innerHTML: ICONES_CAMADA.cadeado }),
    pinta = () => {
      cad.ariaPressed = String(presa());
      cad.title = cad.ariaLabel = presa() ? 'Travado: o sorteio não mexe' : 'Travar no sorteio';
    };
  cad.onclick = e => {
    e.preventDefault();
    c.trava = { ...c.trava, [p.k]: !presa() };
    pinta();
  };
  pinta();
  if (p.t !== 'faixa') {
    (n.querySelector(':scope > .nome') || n).insertBefore(cad, (n.querySelector(':scope > .nome') || n).childNodes[1] || null);
    return n;
  }
  const a = c.anim?.[p.k],
    rel = el('button', {
      className: 'fer',
      innerHTML: ICONES_CAMADA.relogio,
      ariaPressed: String(!!a),
      title: a ? 'Parar de animar' : 'Animar este ajuste',
      ariaLabel: (a ? 'Parar de animar ' : 'Animar ') + p.n,
    });
  rel.onclick = e => {
    e.preventDefault();
    c.anim = { ...c.anim };
    if (a) delete c.anim[p.k];
    else {
      const x = c.v[p.k],
        meio = (p.min + p.max) / 2;
      c.anim[p.k] = { de: x, para: x < meio ? p.max : p.min, curva: 'Suave', modo: 'Vai e volta', voltas: 1 };
    }
    registrar(`${a ? 'Parar' : 'Animar'} ${p.n}`);
    painel();
    pedir();
  };
  if (!a) {
    n.querySelector('label').insertBefore(el('span', { className: 'fers' }, cad, rel), n.querySelector('.num'));
    return n;
  }
  // animado: dois valores no lugar de um
  const muda = (k, v, fim) => {
      a[k] = v;
      registrar(`${ef.nome}: ${p.n}`, `${c.id}.anim.${p.k}.${k}`);
      pedir(!fim);
    },
    escolha = (k, nome, L) =>
      el(
        'label',
        {},
        nome,
        el(
          'select',
          { ariaLabel: nome, onchange: e => muda(k, e.target.value, true) },
          ...L.map(q => el('option', { selected: q === a[k] }, q)),
        ),
      );
  return el(
    'div',
    { className: 'par movendo' },
    el('div', { className: 'nome' }, p.n, el('span', { className: 'fers' }, cad, rel)),
    controle({ ...p, n: 'De', sorteio: false }, a.de, (v, fim) => muda('de', v, fim)),
    controle({ ...p, n: 'Para', sorteio: false }, a.para, (v, fim) => muda('para', v, fim)),
    el('div', { className: 'dupla' }, escolha('modo', 'Caminho', CAMINHOS), escolha('curva', 'Ritmo', Object.keys(CURVAS))),
    controle(faixa('', 'Repetições', 1, 20, 1, 1), a.voltas, (v, fim) => muda('voltas', v, fim)),
  );
}
function mover(i, d) {
  const [c] = camadas.splice(i, 1);
  camadas.splice(i + d, 0, c);
  if (sel === i) sel += d;
  else if (sel === i + d) sel -= d;
  registrar('Reordenar camadas');
  painel();
  pedir();
}
function nomear() {
  const c = camadas[sel],
    d = $('#dlg'),
    i = el('input', { type: 'text', placeholder: 'Nome do modelo', maxLength: 40 });
  d.replaceChildren(
    el(
      'div',
      { className: 'cx' },
      el('h2', {}, 'Guardar modelo'),
      el(
        'form',
        {
          method: 'dialog',
          onsubmit: () => {
            const n = i.value.trim();
            if (!n) return;
            const o = guardadas();
            (o[c.efeito] ||= []).push({
              nome: n,
              v: Object.fromEntries(
                Object.entries(clone(c.v)).filter(([k]) => EFEITOS[c.efeito].params.find(p => p.k === k)?.t !== 'imagem'),
              ),
              ...(Object.keys(c.anim || {}).length ? { anim: clone(c.anim) } : {}),
            });
            guardar(o);
            painel();
            avisar(`Modelo “${n}” guardado.`);
          },
        },
        el('div', { className: 'par' }, i),
        el(
          'div',
          { className: 'chips par' },
          el(
            'button',
            { type: 'button', title: 'Salvar todos os seus modelos em um arquivo', onclick: exportarModelos },
            'Exportar meus modelos',
          ),
          el('button', { type: 'button', title: 'Abrir modelos salvos em um arquivo', onclick: importarModelos }, 'Importar modelos'),
        ),
        el(
          'div',
          { className: 'fim' },
          el('button', { type: 'button', onclick: () => d.close() }, 'Cancelar'),
          el('button', { className: 'primario' }, 'Guardar'),
        ),
      ),
    ),
  );
  d.showModal();
}
async function exportarModelos() {
  const o = guardadas();
  if (!Object.values(o).some(l => l.length)) return avisar('Você ainda não guardou nenhum modelo.');
  const r = await nativo.salvar({ nome: 'modelos-reticula', ext: 'json', dados: JSON.stringify({ reticula: 1, modelos: o }, null, 2) });
  if (r) {
    $('#dlg').close();
    avisar('Modelos salvos.');
  }
}
async function importarModelos() {
  const r = await nativo.abrirTexto('Importar modelos', ['json']);
  if (!r) return;
  let novos = 0;
  try {
    const o = guardadas();
    for (const [id, L] of Object.entries(JSON.parse(r.texto).modelos)) {
      const ef = EFEITOS[id];
      if (!ef || !Array.isArray(L)) continue;
      for (const q of L) {
        if (typeof q?.nome !== 'string' || typeof q.v !== 'object') continue;
        // só entram controles que existem, com o mesmo tipo de valor
        const v = Object.fromEntries(
            Object.entries(q.v).filter(([k, x]) => {
              const p = ef.params.find(p => p.k === k);
              return p && p.t !== 'imagem' && typeof x === typeof p.d && Array.isArray(x) === Array.isArray(p.d);
            }),
          ),
          nome = q.nome.slice(0, 40);
        if ((o[id] ||= []).some(z => z.nome === nome && JSON.stringify(z.v) === JSON.stringify(v))) continue;
        o[id].push({ nome, v, ...(q.anim && typeof q.anim === 'object' ? { anim: q.anim } : {}) });
        novos++;
      }
    }
    guardar(o);
  } catch {
    return avisar('Esse arquivo não tem modelos do Retícula.', true);
  }
  $('#dlg').close();
  painel();
  avisar(novos ? `${novos} ${novos === 1 ? 'modelo importado' : 'modelos importados'}.` : 'Nenhum modelo novo nesse arquivo.');
}
let pct = 30;
function painelGrade(c) {
  const v = c.v,
    n = v.lin * v.col;
  if (celSel >= n) celSel = 0;
  const a = v.celulas[celSel];
  corpo.append(el('h3', {}, `Célula ${celSel + 1} de ${n}`));
  const ch = el('div', { className: 'chips par' });
  for (const f of LISTA_GRADE)
    ch.append(
      el(
        'button',
        {
          ariaPressed: String((a?.fx || 'Nenhum') === f),
          onclick: () => {
            v.celulas = { ...v.celulas };
            if (f === 'Nenhum') delete v.celulas[celSel];
            else v.celulas[celSel] = { fx: f, v: {} };
            registrar(`Célula ${celSel + 1}: ${f}`);
            painel();
            pedir();
          },
        },
        f,
      ),
    );
  corpo.append(ch);
  if (a)
    for (const p of paramsSub(a.fx))
      corpo.append(
        controle(p, a.v[p.k] ?? p.d, (x, fim) => {
          a.v[p.k] = x;
          registrar(`Célula ${celSel + 1}: ${p.n}`, `${c.id}.c${celSel}.${p.k}`);
          pedir(!fim);
        }),
      );
  corpo.append(
    controle(faixa('', 'Células no sorteio', 5, 100, 5, 30, '%'), pct, x => (pct = x)),
    el(
      'div',
      { className: 'chips par' },
      el(
        'button',
        {
          onclick: () => {
            v.celulas = sortearCelulas(v.lin, v.col, pct);
            registrar('Sortear efeitos');
            painel();
            pedir();
          },
        },
        'Sortear efeitos',
      ),
      el(
        'button',
        {
          onclick: () => {
            v.celulas = {};
            registrar('Limpar células');
            painel();
            pedir();
          },
        },
        'Limpar células',
      ),
    ),
    el('h3', {}, 'Grade'),
  );
}

// ── Marcações e interação sobre a imagem ───────────────────────────────────
function marcacoes(c = doc.fonte && caixa()) {
  sobre.replaceChildren();
  if (!doc.fonte || comp.orig) return;
  if (comp.on) {
    const x = c.x + c.w * comp.p;
    const d = el('div', { className: 'divisor', style: `left:${x}px` });
    d.onpointerdown = e => {
      d.setPointerCapture(e.pointerId);
      d.onpointermove = q => {
        comp.p = Math.min(1, Math.max(0, (q.clientX - palco.getBoundingClientRect().left - c.x) / c.w));
        d.style.left = c.x + c.w * comp.p + 'px';
        rots();
        const cx = caixa(),
          dp = devicePixelRatio;
        m.passe(VISTA, { T: res, B: doc.fonte, v: [cx.x * dp, cx.y * dp, cx.w * dp, cx.h * dp], corte: (cx.x + cx.w * comp.p) * dp }, null);
      };
      d.onpointerup = () => {
        d.onpointermove = null;
        desenhar();
      };
      e.stopPropagation();
    };
    const a = el('span', { className: 'rot' }, 'Original'),
      b = el('span', { className: 'rot' }, 'Com efeito');
    const rots = () => {
      const X = c.x + c.w * comp.p;
      a.style.right = palco.clientWidth - X + 14 + 'px';
      b.style.left = X + 14 + 'px';
    };
    rots();
    sobre.append(a, b, d);
    return;
  }
  const k = camadas[sel];
  if (!k || k.oculta) return;
  const ef = EFEITOS[k.efeito],
    v = k.v;
  if (ef.id === 'grade') {
    const w = c.w / v.col,
      h = c.h / v.lin;
    sobre.append(
      el('div', {
        className: 'cel',
        style: `left:${c.x + (celSel % v.col) * w}px;top:${c.y + ((celSel / v.col) | 0) * h}px;width:${w}px;height:${h}px`,
      }),
    );
  }
  if (ef.id === 'rastreio' && v.manual)
    v.regioes.forEach((r, i) =>
      sobre.append(
        el('div', {
          className: 'reg' + (i === regSel ? ' sel' : ''),
          innerHTML: i === regSel ? '<i></i><i></i><i></i><i></i>' : '',
          style: `left:${c.x + r.x * c.w}px;top:${c.y + r.y * c.h}px;width:${r.w * c.w}px;height:${r.h * c.h}px`,
        }),
      ),
    );
  const Q = ef.cantos;
  if (Q?.q(v)) {
    const L = v[Q.k],
      ns = 'http://www.w3.org/2000/svg',
      s = document.createElementNS(ns, 'svg'),
      g = document.createElementNS(ns, 'polygon'),
      tr = () => g.setAttribute('points', L.map(p => `${c.x + p[0] * c.w},${c.y + p[1] * c.h}`).join(' '));
    s.setAttribute('class', 'poli');
    s.append(g);
    tr();
    sobre.append(s);
    L.forEach((p, i) => {
      const h = el('div', {
        className: 'alca canto',
        title: `Canto ${i + 1}`,
        textContent: i + 1,
        style: `left:${c.x + p[0] * c.w}px;top:${c.y + p[1] * c.h}px`,
      });
      h.onpointerdown = e => {
        e.stopPropagation();
        h.setPointerCapture(e.pointerId);
        const r = palco.getBoundingClientRect();
        h.onpointermove = q => {
          const lim = x => Math.min(0.995, Math.max(0.005, x)),
            n = L.map(z => [...z]);
          n[i] = [lim((q.clientX - r.left - c.x) / c.w), lim((q.clientY - r.top - c.y) / c.h)];
          if (!Q.valido(n)) return;
          L[i] = n[i];
          h.style.left = c.x + n[i][0] * c.w + 'px';
          h.style.top = c.y + n[i][1] * c.h + 'px';
          tr();
          h.dataset.mexe = 1;
          processarLeve();
        };
        h.onpointerup = () => {
          h.onpointermove = null;
          if (h.dataset.mexe) {
            registrar(`${ef.nome}: canto ${i + 1}`);
            pedir();
          }
        };
      };
      sobre.append(h);
    });
  }
  const A = ef.alca;
  if (A && (!A.q || A.q(v))) {
    const h = el('div', {
      className: 'alca',
      title: 'Arraste para mover o centro',
      style: `left:${c.x + A.de(v[A.x]) * c.w}px;top:${c.y + A.de(v[A.y]) * c.h}px`,
    });
    h.onpointerdown = e => {
      e.stopPropagation();
      h.setPointerCapture(e.pointerId);
      const r = palco.getBoundingClientRect(),
        lim = (p, x) => Math.min(p.max, Math.max(p.min, Math.round(x / p.passo) * p.passo)),
        P = k2 => ef.params.find(p => p.k === k2);
      h.onpointermove = q => {
        const X = (q.clientX - r.left - c.x) / c.w,
          Y = (q.clientY - r.top - c.y) / c.h;
        v[A.x] = lim(P(A.x), A.para(X));
        v[A.y] = lim(P(A.y), A.para(Y));
        h.style.left = c.x + A.de(v[A.x]) * c.w + 'px';
        h.style.top = c.y + A.de(v[A.y]) * c.h + 'px';
        h.dataset.mexe = 1;
        processarLeve();
      };
      h.onpointerup = () => {
        h.onpointermove = null;
        if (h.dataset.mexe) {
          registrar(`${ef.nome}: centro`);
          painel();
          pedir();
        }
      };
    };
    sobre.append(h);
  }
}
let fl = 0;
const processarLeve = () => {
  if (!fl)
    fl = requestAnimationFrame(() => {
      fl = 0;
      semMarcas = true;
      processar(true);
      semMarcas = false;
    });
};
let pegando = null;
const soltarCor = () => {
  pegando = null;
  document.body.classList.remove('pegando');
};
addEventListener('aviso', e => avisar(e.detail, true));
addEventListener('pegar-cor', e => {
  if (!doc.fonte) return;
  pegando = e.detail;
  document.body.classList.add('pegando');
  avisar('Clique na imagem para escolher a cor. Esc cancela.');
});
palco.addEventListener(
  'pointerdown',
  e => {
    if (!pegando || !doc.fonte) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    const R = palco.getBoundingClientRect(),
      c = caixa(),
      x = (e.clientX - R.left - c.x) / c.w,
      y = (e.clientY - R.top - c.y) / c.h;
    if (x < 0 || y < 0 || x > 1 || y > 1) return;
    m.mipmaps(doc.fonte);
    const a = m.passe(
        'uniform vec2 q; void main(){ vec2 d=3./vec2(textureSize(T,0)); vec4 s=vec4(0.); for(int j=-1;j<2;j++) for(int i=-1;i<2;i++) s+=textureLod(T,q+vec2(i,j)*d,1.); o=s/9.; }',
        { T: doc.fonte, q: [x, y] },
        m.alvo(4, 4),
      ),
      b = m.ler(a);
    m.soltar(a);
    const f = pegando;
    soltarCor();
    $('#aviso').textContent = '';
    f('#' + [b[0], b[1], b[2]].map(v => v.toString(16).padStart(2, '0')).join(''));
  },
  true,
);
let espaco = false;
palco.addEventListener('pointerdown', e => {
  if (!doc.fonte || e.target.closest('button,#vazio')) return;
  const R = palco.getBoundingClientRect(),
    c = caixa(),
    k = camadas[sel],
    u = q => [(q.clientX - R.left - c.x) / c.w, (q.clientY - R.top - c.y) / c.h];
  const [x0, y0] = u(e),
    dentro = x0 >= 0 && y0 >= 0 && x0 <= 1 && y0 <= 1;
  let mov = false;
  palco.setPointerCapture(e.pointerId);
  const fim = f => {
    palco.onpointermove = null;
    palco.onpointerup = null;
    f?.();
  };
  if (e.button === 0 && !espaco && k?.efeito === 'rastreio' && k.v.manual && dentro && !comp.on) {
    const L = k.v.regioes;
    const pg = 11,
      S = L[regSel],
      cv =
        S &&
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ].findIndex(([a, b]) => Math.abs((S.x + a * S.w - x0) * c.w) < pg && Math.abs((S.y + b * S.h - y0) * c.h) < pg);
    if (S && cv >= 0) {
      const ox = [S.x + S.w, S.x, S.x, S.x + S.w][cv],
        oy = [S.y + S.h, S.y + S.h, S.y, S.y][cv];
      palco.onpointermove = q => {
        const [x, y] = u(q);
        Object.assign(S, {
          x: Math.min(x, ox),
          y: Math.min(y, oy),
          w: Math.max(0.008, Math.abs(x - ox)),
          h: Math.max(0.008, Math.abs(y - oy)),
        });
        mov = true;
        marcacoes();
      };
      palco.onpointerup = () =>
        fim(() => {
          if (mov) registrar('Redimensionar quadro');
          marcacoes();
          pedir();
        });
      return;
    }
    let i = L.findLastIndex(r => x0 >= r.x && y0 >= r.y && x0 <= r.x + r.w && y0 <= r.y + r.h);
    const o = i >= 0 ? { ...L[i] } : null;
    regSel = i;
    palco.onpointermove = q => {
      const [x, y] = u(q);
      mov = true;
      if (o) {
        L[i].x = o.x + x - x0;
        L[i].y = o.y + y - y0;
      } else {
        if (i < 0) {
          L.push({});
          i = regSel = L.length - 1;
        }
        L[i] = { x: Math.min(x, x0), y: Math.min(y, y0), w: Math.abs(x - x0), h: Math.abs(y - y0) };
      }
      marcacoes();
    };
    palco.onpointerup = () =>
      fim(() => {
        if (!o && i >= 0 && (L[i].w < 0.008 || L[i].h < 0.008)) {
          L.splice(i, 1);
          regSel = -1;
        } else if (mov) registrar(o ? 'Mover quadro' : 'Criar quadro');
        marcacoes();
        pedir();
      });
    return;
  }
  const v0 = { ...vis },
    px = e.clientX,
    py = e.clientY;
  palco.onpointermove = q => {
    const dx = q.clientX - px,
      dy = q.clientY - py;
    if (Math.hypot(dx, dy) > 3) mov = true;
    if (mov) {
      vis.ajusta = false;
      vis.x = v0.x + dx;
      vis.y = v0.y + dy;
      desenhar();
    }
  };
  palco.onpointerup = () =>
    fim(() => {
      if (!mov && dentro && k?.efeito === 'grade' && e.button === 0) {
        celSel = Math.floor(y0 * k.v.lin) * k.v.col + Math.floor(x0 * k.v.col);
        painel();
        marcacoes();
      }
    });
});
function zoom(f, X = palco.clientWidth / 2, Y = palco.clientHeight / 2) {
  const c = caixa(),
    ux = (X - c.x) / c.w,
    uy = (Y - c.y) / c.h;
  vis.ajusta = false;
  vis.z = Math.min(32, Math.max(0.02, vis.z * f));
  const W = doc.w * vis.z,
    H = doc.h * vis.z;
  vis.x = X - ux * W - (palco.clientWidth - W) / 2;
  vis.y = Y - uy * H - (palco.clientHeight - ($('#tempo').hidden ? 0 : 60) - H) / 2;
  desenhar();
}
palco.addEventListener(
  'wheel',
  e => {
    if (!doc.fonte) return;
    e.preventDefault();
    const r = palco.getBoundingClientRect();
    zoom(Math.exp(-e.deltaY * 0.0016), e.clientX - r.left, e.clientY - r.top);
  },
  { passive: false },
);
const ajustar = () => {
  vis.ajusta = true;
  desenhar();
};
new ResizeObserver(() => desenhar()).observe(palco);
new ResizeObserver(encaixar).observe(doca);
document.fonts.ready.then(encaixar);

// ── Comandos ───────────────────────────────────────────────────────────────
const dividir = () => {
    comp.on = !comp.on;
    $('#dividir').setAttribute('aria-pressed', comp.on);
    desenhar();
  },
  orig = v => {
    if (comp.orig !== v && doc.fonte) {
      comp.orig = v;
      desenhar();
    }
  };
const exportar = () => {
  if (tocando) parar();
  if (doc.fonte)
    dialogoExportar({
      m,
      doc,
      camadas,
      tempo: { agora: () => tAgora, dur: duracao(), tem: temTempo(), irQuadro },
      dlg: $('#dlg'),
      avisar,
      ocupar: v => ($('#ocupado').hidden = !v),
      feito: () => {
        exportado = pos;
      },
      depois: async () => {
        await irQuadro(tAgora);
        processar(false);
      },
    });
};
async function copiar() {
  if (!res) return;
  let b;
  try {
    b = m.ler(res);
  } catch (e) {
    return avisar('Não consegui copiar: ' + e.message + '. Feche o Retícula e abra de novo.', true);
  }
  const c = el('canvas', { width: res.w, height: res.h });
  c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(b.buffer), res.w, res.h), 0, 0);
  c.toBlob(async x => {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': x })]);
      avisar('Resultado copiado.');
    } catch {
      avisar('O Windows não liberou a área de transferência. Tente de novo.', true);
    }
  });
}
$('#tocar').onclick = () => (tocando ? parar() : tocar());
$('#cursor').oninput = e => {
  if (tocando) parar();
  enfeitar(e.target);
  buscar(+e.target.value);
};
$('#dur').onchange = e => {
  durAnim = Math.min(60, Math.max(1, parseFloat(e.target.value.replace(',', '.')) || 5));
  e.target.value = String(durAnim).replace('.', ',');
  tAgora = Math.min(tAgora, durAnim);
  if (tocando) t0 = performance.now() - tAgora * 1000;
  barra();
};
$('#abrir').onclick = $('#abrir2').onclick = abrir;
$('#exemplo').onclick = () => exemplo();
$('#desfazer').onclick = () => irPara(pos - 1);
$('#refazer').onclick = () => irPara(pos + 1);
$('#dividir').onclick = dividir;
$('#menos').onclick = () => zoom(1 / 1.25);
$('#mais').onclick = () => zoom(1.25);
$('#zoom').onclick = ajustar;
$('#exportar').onclick = exportar;
$('#busca').oninput = catalogo;
$('#quantos').textContent = LISTA.length;
// quatro cartões em volta da chamada: um clique abre a foto de exemplo já com o efeito
for (const [id, x, y, g, d] of [
  ['textoblocos', 'left:2%', 'top:9%', -7, 0],
  ['colunas', 'right:2%', 'top:15%', 6, -2.5],
  ['cmyk', 'left:4.5%', 'bottom:13%', 4, -4],
  ['solarizacao', 'right:3.5%', 'bottom:9%', -5, -5.5],
])
  $('#flutua').append(
    el(
      'button',
      { style: `${x};${y};--g:${g}deg;--d:${d}s`, title: `Ver ${EFEITOS[id].nome} na foto de exemplo`, onclick: () => exemplo(id) },
      el('canvas', { width: 504, height: 336 }),
      el('span', {}, EFEITOS[id].nome),
    ),
  );
[...$('#flutua').children].forEach((b, i) => (b.dataset.id = ['textoblocos', 'colunas', 'cmyk', 'solarizacao'][i]));
$('#surpresa').onclick = async () => {
  if (!doc.fonte) await exemplo();
  // os rastreios dependem do conteúdo da cena, então ficam de fora
  const L = LISTA.filter(e => !['rastreio', 'movimento', 'ajustes', camadas[sel]?.efeito].includes(e.id)),
    ef = L[Math.floor(Math.random() * L.length)];
  aplicar(ef.id);
  const c = camadas[sel];
  if (ef.modelos?.length && Math.random() < 0.5)
    c.v = { ...padroes(ef), ...clone(ef.modelos[Math.floor(Math.random() * ef.modelos.length)][1]) };
  else c.v = sortear(ef, c.v, {}, !!doc.video);
  registrar('Surpresa: ' + ef.nome, 'x');
  painel();
  pedir();
};
$('#abaEd').onclick = () => {
  aba = 'ed';
  painel();
};
$('#abaHi').onclick = () => {
  aba = 'hi';
  painel();
};
const vo = $('#verOriginal');
vo.onpointerdown = () => orig(true);
vo.onpointerup = vo.onpointerleave = () => orig(false);
document
  .querySelectorAll('[data-pag]')
  .forEach(b => (b.onclick = () => pagina(b.dataset.pag, document.querySelector('[data-tipo][aria-pressed=true]').dataset.tipo)));
document
  .querySelectorAll('[data-tipo]')
  .forEach(b => (b.onclick = () => document.querySelectorAll('[data-tipo]').forEach(q => q.setAttribute('aria-pressed', q === b))));
addEventListener('cores-da-imagem', e => {
  if (!doc.fonte) return;
  const r = renderizar(m, doc.fonte, [], { saida: [72, 72] });
  e.detail.usa(
    coresDe(m.ler(r), Math.max(2, e.detail.n)).map(
      c =>
        '#' +
        c
          .map(v =>
            Math.round(v * 255)
              .toString(16)
              .padStart(2, '0'),
          )
          .join(''),
    ),
  );
  m.soltar(r);
});
addEventListener('keydown', e => {
  const t = e.target.matches?.('input:not([type=range]):not([type=checkbox]),textarea,select'),
    c = e.ctrlKey || e.metaKey,
    k = e.key.toLowerCase();
  if ($('#dlg').open) return;
  if (k === 'escape' && pegando) {
    soltarCor();
    $('#aviso').textContent = '';
    return;
  }
  if (c && k === 'o') {
    e.preventDefault();
    abrir();
  } else if (c && k === 'e') {
    e.preventDefault();
    exportar();
  } else if (t) return;
  else if (c && k === 'z') {
    e.preventDefault();
    irPara(pos + (e.shiftKey ? 1 : -1));
  } else if (c && k === 'y') {
    e.preventDefault();
    irPara(pos + 1);
  } else if (c && k === 'c') copiar();
  else if (c) return;
  else if (k === 'p') tocando ? parar() : tocar();
  else if (k === 'd') doc.fonte && dividir();
  else if (k === 'o') orig(true);
  else if (k === '0') doc.fonte && ajustar();
  else if (k === '+' || k === '=') doc.fonte && zoom(1.25);
  else if (k === '-') doc.fonte && zoom(0.8);
  else if (k === ' ' && e.target === document.body) {
    espaco = true;
    e.preventDefault();
  } else if (k === 'delete' && regSel >= 0 && camadas[sel]?.v.manual) {
    camadas[sel].v.regioes.splice(regSel, 1);
    regSel = -1;
    registrar('Apagar quadro');
    marcacoes();
    pedir();
  }
});
addEventListener('keyup', e => {
  if (e.key.toLowerCase() === 'o') orig(false);
  if (e.key === ' ') espaco = false;
});
addEventListener('dragover', e => {
  e.preventDefault();
  document.body.classList.add('arrasta');
});
addEventListener('dragleave', e => {
  if (!e.relatedTarget) document.body.classList.remove('arrasta');
});
addEventListener('drop', e => {
  e.preventDefault();
  document.body.classList.remove('arrasta');
  const f = [...e.dataTransfer.files].find(f => /^(image|video)\//.test(f.type) || /\.(mov|mkv)$/i.test(f.name));
  f ? abrirBlob(f, f.name) : avisar('Solte um arquivo de imagem ou de vídeo.', true);
});
addEventListener('paste', e => {
  const f = [...e.clipboardData.files].find(f => f.type.startsWith('image/'));
  if (f) abrirBlob(f, f.name || 'colada.png');
});
// Gancho usado só por tests/interface.cjs, que abre a tela com ?automacao.
if (new URLSearchParams(location.search).has('automacao'))
  window.__app = {
    exemplo,
    aplicar,
    categoria,
    estado: () => ({ camadas, sel, pos, n: hist.length, doc, vis }),
    irPara,
    m,
    processar,
    dividir,
    abrirBlob,
    pagina,
    tocar,
    parar,
    buscar,
    objetos: () => achados(doc.fonte),
    tempo: () => ({ tAgora, tocando, tem: temTempo(), dur: duracao() }),
  };
catalogo();
botoes();
painel();
miniaturas();
