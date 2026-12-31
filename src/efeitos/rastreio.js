import { faixa, opcoes, chave, cor, semente, texto, grupo } from '../motor/contexto.js';
import { aplicarSub } from './subfiltros.js';
import { BAS, FIL, rng, ligar, marca, pintar, NOMES, etiqueta, nomeCurto } from './marcas.js';
import { objetosEm, TIPOS } from '../ia/objetos.js';
import { destaques } from './deteccao.js';
import { novoEstado, avancar, seguir } from './seguidor.js';
const memoria = new WeakMap(),
  usaObjetos = p => !p.manual && (p.detec === 'Automático' || p.detec === 'Objetos');
/** Encontra regiões contíguas em vários limiares de brilho e elimina as muito sobrepostas. */
function detectar(px, w, h, { sens, min, escuro, max, areaMin = 0, areaMax = 0.16 }) {
  const L = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const v = (px[i * 4] * 0.299 + px[i * 4 + 1] * 0.587 + px[i * 4 + 2] * 0.114) / 255;
    L[i] = escuro ? 1 - v : v;
  }
  const cand = [],
    pilha = new Int32Array(w * h),
    vis = new Int32Array(w * h).fill(-1),
    niveis = 7;
  for (let n = 0; n < niveis; n++) {
    const t = 0.92 - n * 0.075 - (sens - 50) * 0.004;
    if (t <= 0.02) break;
    for (let s = 0; s < w * h; s++) {
      if (vis[s] === n || L[s] < t) continue;
      let top = 0,
        a = 0,
        x0 = w,
        y0 = h,
        x1 = 0,
        y1 = 0,
        sx = 0,
        sy = 0;
      pilha[top++] = s;
      vis[s] = n;
      while (top) {
        const i = pilha[--top],
          x = i % w,
          y = (i / w) | 0;
        a++;
        sx += x;
        sy += y;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
        if (x > 0 && vis[i - 1] !== n && L[i - 1] >= t) {
          vis[i - 1] = n;
          pilha[top++] = i - 1;
        }
        if (x < w - 1 && vis[i + 1] !== n && L[i + 1] >= t) {
          vis[i + 1] = n;
          pilha[top++] = i + 1;
        }
        if (y > 0 && vis[i - w] !== n && L[i - w] >= t) {
          vis[i - w] = n;
          pilha[top++] = i - w;
        }
        if (y < h - 1 && vis[i + w] !== n && L[i + w] >= t) {
          vis[i + w] = n;
          pilha[top++] = i + w;
        }
      }
      if (a >= Math.max(min, w * h * areaMin) && a < w * h * areaMax)
        cand.push({ a, x: x0 / w, y: y0 / h, w: (x1 - x0 + 1) / w, h: (y1 - y0 + 1) / h, cx: sx / a / w, cy: sy / a / h });
    }
  }
  cand.sort((p, q) => q.a - p.a);
  const out = [];
  for (const c of cand) {
    if (out.length >= max) break;
    if (
      out.every(o => {
        const ix = Math.max(0, Math.min(o.x + o.w, c.x + c.w) - Math.max(o.x, c.x)),
          iy = Math.max(0, Math.min(o.y + o.h, c.y + c.h) - Math.max(o.y, c.y)),
          I = ix * iy;
        return I / Math.min(o.w * o.h, c.w * c.h) < 0.55;
      })
    )
      out.push(c);
  }
  return out;
}
function sobrepor(x, W, H, rs, p, u) {
  const r = rng(p.semente * 7919 + 3),
    e = Math.max(0.5, p.esp * u),
    cq = p.cor,
    cl = p.separar ? p.corLinha : cq,
    ct = p.separar ? p.corTexto : cq,
    f = p.fonte * u,
    ar = q => (p.louco ? `hsl(${r() * 360} 90% 60%)` : q);
  x.lineWidth = e;
  x.lineJoin = 'miter';
  const B = rs.map(q => ({ x: q.x * W, y: q.y * H, w: q.w * W, h: q.h * H, mx: (q.x + q.w / 2) * W, my: (q.y + q.h / 2) * H }));
  // conexões
  const pares = [];
  const lig = (a, b) => pares.push([a, b]);
  if (p.taxa > 0 && B.length > 1) {
    if (p.hub) {
      const c = B.map((b, i) => [Math.hypot(b.mx - W / 2, b.my - H / 2), i]).sort((a, b) => a[0] - b[0])[0][1];
      B.forEach((b, i) => {
        if (i !== c && r() < Math.max(p.taxa, 0.25) * 1.3) lig(B[c], b);
      });
    } else {
      const n = Math.round(B.length * p.taxa);
      for (let k = 0; k < n; k++) {
        const i = k % B.length,
          o = B.map((b, j) => [Math.hypot(b.mx - B[i].mx, b.my - B[i].my) * (0.4 + r()), j])
            .filter(q => q[1] !== i)
            .sort((a, b) => a[0] - b[0]);
        lig(B[i], B[o[Math.min(o.length - 1, (k / B.length) | 0)][1]]);
      }
    }
  }
  x.setLineDash(p.tracejado ? [p.traco * u, p.vao * u] : []);
  for (const [a, b] of pares) {
    x.strokeStyle = ar(cl);
    ligar(x, a, b, p.linha, u, r);
  }
  x.setLineDash([]);
  const tx = (s, X, Y, al = 'center', bl = 'middle', k = 1) => {
    x.font = `700 ${f * k}px "Segoe UI", Arial, sans-serif`;
    x.textAlign = al;
    x.textBaseline = bl;
    x.fillText(s, X, Y);
  };
  B.forEach((b, i) => {
    marca(x, b, p.estilo, {
      c: ar(cq),
      cir: p.forma === 'Círculo',
      e,
      f,
      u,
      r,
      tx,
      nome: etiqueta(p, rs[i].tipo, i + 1),
    });
    if (p.texto) {
      x.fillStyle = ar(ct);
      const s =
        p.conteudo === 'Posição'
          ? `${Math.round(b.mx)}, ${Math.round(b.my)}`
          : p.conteudo === 'Contagem'
            ? String(i + 1).padStart(2, '0')
            : p.conteudo === 'Personalizado'
              ? p.frase
              : (p.conteudo === 'Nome' && nomeCurto(p, rs[i].tipo, i + 1)) || (r() * 9.9999).toFixed(4);
      const Y = p.pos === 'Topo' ? b.y + f * 0.9 : p.pos === 'Base' ? b.y + b.h - f * 0.9 : b.my;
      tx(s, b.mx, Y);
    }
  });
}
export default {
  id: 'rastreio',
  nome: 'Rastreio de regiões',
  ref: 'ImageTrack',
  cat: 'Gráfico',
  desc: 'Detecta objetos e áreas de destaque e desenha quadros, conexões e rótulos, que acompanham o vídeo. No modo manual, arraste sobre a imagem para criar quadros.',
  objetos: usaObjetos,
  params: [
    chave('manual', 'Modo manual', false),
    { t: 'dado', k: 'regioes', d: [] },
    opcoes('detec', 'Procurar', ['Automático', 'Objetos', 'Destaques', 'Brilho'], 'Automático', p => !p.manual),
    opcoes('tipos', 'Tipo de objeto', Object.keys(TIPOS), 'Tudo', usaObjetos),
    opcoes(
      'precisao',
      'Precisão',
      [
        ['Rápida', 'Rápida'],
        ['Alta', 'Alta (mais lenta)'],
      ],
      'Rápida',
      usaObjetos,
    ),
    faixa('certeza', 'Certeza mínima', 15, 90, 1, 45, '%', usaObjetos),
    opcoes('forma', 'Forma', ['Quadrado', 'Círculo', 'Retângulo'], 'Retângulo'),
    opcoes('estilo', 'Marcação', BAS, 'Básico'),
    opcoes('filtro', 'Filtro na região', FIL, 'Nenhum'),
    chave('foraF', 'Aplicar fora das regiões', false, p => p.filtro !== 'Nenhum'),
    grupo('Detecção'),
    faixa('max', 'Quantidade máxima', 1, 120, 1, 18, '', p => !p.manual),
    faixa('sens', 'Sensibilidade', 0, 100, 1, 50, '', p => !p.manual && p.detec !== 'Objetos'),
    faixa('tam', 'Tamanho mínimo do quadro', 0, 400, 1, 40, ' px', p => !p.manual),
    faixa('areaMin', 'Ignorar áreas menores que', 0, 10, 0.1, 0, '%', p => !p.manual && p.detec !== 'Objetos'),
    faixa('areaMax', 'Ignorar áreas maiores que', 1, 100, 1, 16, '%', p => !p.manual && p.detec !== 'Objetos'),
    chave('mesmo', 'Mesmo tamanho', false, p => !p.manual),
    chave('escuro', 'Detectar áreas escuras', false, p => !p.manual && p.detec === 'Brilho'),
    { ...faixa('suavizar', 'Suavização', 0, 100, 1, 50, '%', p => !p.manual), soVideo: true },
    grupo('Conexões'),
    faixa('taxa', 'Taxa de conexão', 0, 2, 0.05, 0.75),
    chave('hub', 'Ligar tudo a um centro', false),
    opcoes('linha', 'Linha', ['Reta', 'Curva', 'Sinuosa', 'Raio'], 'Reta'),
    chave('tracejado', 'Tracejada', true),
    faixa('traco', 'Tamanho do traço', 1, 30, 1, 8, ' px', p => p.tracejado),
    faixa('vao', 'Espaçamento', 1, 30, 1, 7, ' px', p => p.tracejado),
    faixa('esp', 'Espessura', 0, 8, 0.1, 1.8, ' px'),
    grupo('Texto e cor'),
    chave('texto', 'Mostrar texto', true),
    opcoes(
      'nomes',
      'Nome das regiões',
      NOMES,
      'Objeto',
      p => (p.texto && p.conteudo === 'Nome') || p.estiloAle || ['Etiqueta', 'Rótulo'].includes(p.estilo),
    ),
    opcoes('pos', 'Posição do texto', ['Centro', 'Topo', 'Base'], 'Centro', p => p.texto),
    opcoes('conteudo', 'Conteúdo', ['Nome', 'Aleatório', 'Posição', 'Contagem', 'Personalizado'], 'Nome', p => p.texto),
    texto('frase', 'Seu texto', 'alvo', p => p.texto && p.conteudo === 'Personalizado'),
    faixa('fonte', 'Tamanho da fonte', 6, 60, 1, 18, ' px'),
    cor('cor', 'Cor', '#ffffff'),
    chave('separar', 'Separar cores', false),
    cor('corLinha', 'Conexões', '#ffd400', p => p.separar),
    cor('corTexto', 'Texto', '#7af0ff', p => p.separar),
    chave('louco', 'Cores aleatórias', false),
    semente(),
  ],
  modelos: [
    ['Vigilância', { cor: '#7dff8a', estilo: 'Cantos', filtro: 'Tons de cinza', conteudo: 'Contagem', pos: 'Topo' }],
    ['Layers', { nomes: 'Layer', estilo: 'Etiqueta', texto: false, taxa: 0 }],
    ['Círculos', { forma: 'Círculo', max: 26, taxa: 1.2 }],
    ['Alerta 2000', { estilo: 'Janela antiga', taxa: 0, texto: false, max: 9, tam: 140 }],
    ['Lupa', { forma: 'Círculo', filtro: 'Ampliar', taxa: 0, max: 8, tam: 160, texto: false }],
    ['Constelação', { estilo: 'Mira', linha: 'Curva', hub: true, taxa: 1, tracejado: false, esp: 0.8 }],
  ],
  regioes(ctx) {
    const { p } = ctx,
      W = ctx.w,
      H = ctx.h;
    if (p.manual) return p.regioes || [];
    const f = 220 / Math.max(W, H),
      w = Math.max(8, Math.round(W * f)),
      h = Math.max(8, Math.round(H * f)),
      menor = Math.min(W, H),
      t = p.tam * ctx.u;
    /** Caixa de 0 a 1, com cx e cy no centro -> quadro desenhado, também de 0 a 1. */
    const quadro = (q, exato) => {
      let bw = q.w * W,
        bh = q.h * H;
      if (p.mesmo) bw = bh = Math.max(t, 8);
      else if (p.forma !== 'Retângulo') {
        const l = exato ? Math.max(bw, bh, t) : Math.max(t, Math.sqrt(bw * bh));
        bw = bh = Math.min(l, exato ? Infinity : menor * 0.45);
      } else {
        bw = Math.max(bw, t);
        bh = Math.max(bh, t * 0.6);
      }
      return { ...q, x: q.cx - bw / W / 2, y: q.cy - bh / H / 2, w: bw / W, h: bh / H };
    };
    const todos = usaObjetos(p) ? objetosEm(ctx, p) : [],
      total = todos.total || 0,
      objetos = [...todos]
        .sort((a, b) => b.nota - a.nota)
        .slice(0, p.max)
        .map(q => ({ ...q, cx: q.x, cy: q.y }));
    if (p.detec === 'Objetos') return objetos.map(q => quadro(q, true));
    const op = { sens: p.sens, max: p.max, areaMin: p.areaMin / 100, areaMax: p.areaMax / 100 },
      achar = () => {
        const px = ctx.amostra(p.detec === 'Automático' && ctx.fonte ? ctx.fonte : ctx.src, w, h);
        return p.detec === 'Brilho' ? detectar(px, w, h, { ...op, min: 10, escuro: p.escuro }) : destaques(px, w, h, op);
      };
    let areas;
    if (!ctx.video) areas = achar().map((q, i) => ({ ...q, id: 1000 + i, n: i + 1, al: 1 }));
    else {
      const T = ctx.t || 0,
        chave = JSON.stringify([w, h, p.detec, op, p.escuro, p.suavizar]);
      let E = memoria.get(ctx.camada);
      if (!E || E.fonte !== ctx.fonte) memoria.set(ctx.camada, (E = novoEstado({ fonte: ctx.fonte })));
      if (E.t !== T || E.chave !== chave) {
        const mesmo = E.t === T,
          dt = mesmo ? 0 : avancar(E, T);
        if (mesmo) E.faixas = [];
        const achadas = achar().map(q => ({ x: q.cx, y: q.cy, w: q.w, h: q.h }));
        seguir(E, achadas, dt, { suavizar: p.suavizar, raio: 0.045, asp: H / W, memoria: 0.35, firme: true });
        E.chave = chave;
      }
      areas = E.faixas
        .filter(q => q.al > 0.02)
        .map(q => ({ id: 1000 + q.id, n: total + q.id, al: q.al, cx: q.x, cy: q.y, w: q.w, h: q.h }));
    }
    // O que já foi reconhecido como objeto não é marcado de novo. Detalhes dentro de um objeto grande continuam valendo.
    const coberta = a =>
      objetos.some(o => {
        const x = Math.min(o.cx + o.w / 2, a.cx + a.w / 2) - Math.max(o.cx - o.w / 2, a.cx - a.w / 2),
          y = Math.min(o.cy + o.h / 2, a.cy + a.h / 2) - Math.max(o.cy - o.h / 2, a.cy - a.h / 2);
        const area = a.w * a.h,
          ao = o.w * o.h;
        return x > 0 && y > 0 && x * y > 0.4 * area && (ao < 0.12 || area > 0.4 * ao);
      });
    areas = areas.filter(a => !coberta(a)).slice(0, Math.max(0, p.max - objetos.length));
    return [...objetos.map(q => quadro(q, true)), ...areas.map(q => quadro(q))];
  },
  render(ctx) {
    const { p } = ctx,
      rs = this.regioes(ctx);
    let base = ctx.src;
    const circ = p.forma === 'Círculo';
    if (p.filtro !== 'Nenhum') {
      const copia = 'void main(){ o=texture(T,uv); }',
        cheio = [0, 0, 1, 1],
        d = ctx.passe(copia);
      if (p.foraF) {
        aplicarSub(ctx, p.filtro, null, cheio, d, ctx.src);
        for (const r of rs) if ((r.al ?? 1) > 0.4) aplicarSub(ctx, 'Ampliar', { a: 1 }, [r.x, r.y, r.w, r.h], d, ctx.src, circ);
      } else for (const r of rs) if ((r.al ?? 1) > 0.4) aplicarSub(ctx, p.filtro, null, [r.x, r.y, r.w, r.h], d, ctx.src, circ);
      base = d;
    }
    const S = ctx.desenhar((x, W, H) => {
      if (!ctx.video || p.manual) return sobrepor(x, W, H, rs, p, ctx.u);
      const R = rs.map(q => ({ ...q, x: q.x * W, y: q.y * H, w: q.w * W, h: q.h * H, mx: (q.x + q.w / 2) * W, my: (q.y + q.h / 2) * H }));
      pintar(x, W, H, R, p, ctx.u);
    });
    return ctx.passe(
      `
        uniform sampler2D S0;
        void main() {
          vec4 b=texture(T,uv), s=texture(S0,uv);
          float a=s.a+b.a*(1.-s.a);
          o=vec4(a>0.?(s.rgb*s.a+b.rgb*b.a*(1.-s.a))/a:vec3(0.),a);
        }
      `,
      { T: base, S0: S },
    );
  },
};
