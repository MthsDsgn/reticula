import { faixa, opcoes, chave, cor, semente, texto, grupo } from '../motor/contexto.js';
import { aplicarSub } from './subfiltros.js';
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
export const BAS = [
    'Básico',
    'Cruz',
    'Rótulo',
    'Alças',
    'Cantos',
    'Diagonais',
    'Pautado',
    'Partículas',
    'Tracejado',
    'Mira',
    'Janela antiga',
    'Etiqueta',
  ],
  FIL = [
    'Nenhum',
    'Inverter',
    'Glitch',
    'Térmico',
    'Pixelado',
    'Tons de cinza',
    'Desfocar',
    'Pontilhado',
    'Ampliar',
    'Raio X',
    'Água',
    'Máscara',
    'CRT',
    'Contorno',
  ];
export const rng = s => () => {
  s = Math.imul(s ^ (s >>> 15), 1 | s);
  s = (s + Math.imul(s ^ (s >>> 7), 61 | s)) ^ s;
  return ((s ^ (s >>> 14)) >>> 0) / 4294967296;
};
/** Linha entre dois pontos {mx, my}: Reta, Curva, Sinuosa ou Raio. */
export function ligar(x, a, b, linha, u, r) {
  x.beginPath();
  x.moveTo(a.mx, a.my);
  const dx = b.mx - a.mx,
    dy = b.my - a.my,
    d = Math.hypot(dx, dy) || 1,
    nx = -dy / d,
    ny = dx / d;
  if (linha === 'Curva') x.quadraticCurveTo((a.mx + b.mx) / 2 + nx * d * 0.25, (a.my + b.my) / 2 + ny * d * 0.25, b.mx, b.my);
  else if (linha === 'Sinuosa') {
    const n = Math.max(24, (d / (3 * u)) | 0);
    for (let i = 1; i <= n; i++) {
      const t = i / n,
        s = Math.sin((t * d) / (14 * u)) * 7 * u * Math.sin(t * Math.PI);
      x.lineTo(a.mx + dx * t + nx * s, a.my + dy * t + ny * s);
    }
  } else if (linha === 'Raio') {
    const n = Math.max(4, (d / (38 * u)) | 0);
    for (let i = 1; i < n; i++) {
      const t = i / n,
        s = (r() - 0.5) * 34 * u;
      x.lineTo(a.mx + dx * t + nx * s, a.my + dy * t + ny * s);
    }
    x.lineTo(b.mx, b.my);
  } else x.lineTo(b.mx, b.my);
  x.stroke();
}
/** Desenha a marcação de uma região (b em pixels). Usada pelos dois rastreios. */
export function marca(x, b, S, { c, cir, e, f, u, r, tx, nome, leve }) {
  x.strokeStyle = x.fillStyle = c;
  const q = () => {
      x.beginPath();
      cir ? x.ellipse(b.mx, b.my, b.w / 2, b.h / 2, 0, 0, 7) : x.rect(b.x, b.y, b.w, b.h);
    },
    l = Math.min(b.w, b.h);
  if (S !== 'Tracejado' && S !== 'Cantos') {
    q();
    x.stroke();
  }
  if (S === 'Cruz') {
    const k = l * 0.14;
    x.beginPath();
    x.moveTo(b.mx - k, b.my);
    x.lineTo(b.mx + k, b.my);
    x.moveTo(b.mx, b.my - k);
    x.lineTo(b.mx, b.my + k);
    x.stroke();
  }
  if (S === 'Rótulo') {
    const g = f * 1.45;
    x.fillRect(b.x - e / 2, b.y - g, b.w + e, g);
    x.fillStyle = contraste(c);
    tx(nome, b.x + f * 0.4, b.y - g / 2, 'left', 'middle', 0.9);
  }
  if (S === 'Etiqueta') {
    const g = f * 1.45;
    x.font = `600 ${f * 0.9}px "Segoe UI", Arial, sans-serif`;
    const t = x.measureText(nome).width + f * 0.8;
    x.fillRect(b.x - e / 2, b.y - g, t, g);
    x.fillStyle = contraste(c);
    tx(nome, b.x + f * 0.4, b.y - g / 2, 'left', 'middle', 0.9);
  }
  if (S === 'Alças') {
    const k = 3.4 * u + e;
    for (const X of [b.x, b.mx, b.x + b.w])
      for (const Y of [b.y, b.my, b.y + b.h]) if (X !== b.mx || Y !== b.my) x.fillRect(X - k / 2, Y - k / 2, k, k);
  }
  if (S === 'Cantos') {
    x.save();
    x.globalAlpha = leve ? 0.04 : 0.14;
    q();
    x.fill();
    x.restore();
    const k = l * 0.24;
    x.lineWidth = e * 1.6;
    x.beginPath();
    for (const [X, Y, a, d] of [
      [b.x, b.y, 1, 1],
      [b.x + b.w, b.y, -1, 1],
      [b.x, b.y + b.h, 1, -1],
      [b.x + b.w, b.y + b.h, -1, -1],
    ]) {
      x.moveTo(X + a * k, Y);
      x.lineTo(X, Y);
      x.lineTo(X, Y + d * k);
    }
    x.stroke();
    x.lineWidth = e;
  }
  if (S === 'Diagonais') {
    x.save();
    q();
    x.clip();
    x.beginPath();
    x.moveTo(b.x, b.y);
    x.lineTo(b.x + b.w, b.y + b.h);
    x.moveTo(b.x + b.w, b.y);
    x.lineTo(b.x, b.y + b.h);
    x.stroke();
    x.restore();
  }
  if (S === 'Pautado') {
    x.save();
    q();
    x.clip();
    x.globalAlpha = 0.6;
    x.beginPath();
    for (let Y = b.y; Y < b.y + b.h; Y += 6 * u) {
      x.moveTo(b.x, Y);
      x.lineTo(b.x + b.w, Y);
    }
    x.stroke();
    x.restore();
  }
  if (S === 'Partículas')
    for (let k = 0; k < 26; k++) {
      const z = (0.8 + r() * 1.8) * u;
      x.beginPath();
      x.arc(b.x + r() * b.w, b.y + r() * b.h, z, 0, 7);
      x.fill();
    }
  if (S === 'Tracejado') {
    x.setLineDash([7 * u, 5 * u]);
    q();
    x.stroke();
    x.setLineDash([]);
  }
  if (S === 'Mira') {
    const k = l * 0.12;
    x.beginPath();
    x.moveTo(b.x - k, b.my);
    x.lineTo(b.mx - k * 0.7, b.my);
    x.moveTo(b.mx + k * 0.7, b.my);
    x.lineTo(b.x + b.w + k, b.my);
    x.moveTo(b.mx, b.y - k);
    x.lineTo(b.mx, b.my - k * 0.7);
    x.moveTo(b.mx, b.my + k * 0.7);
    x.lineTo(b.mx, b.y + b.h + k);
    x.stroke();
    x.beginPath();
    x.arc(b.mx, b.my, 1.6 * u, 0, 7);
    x.fill();
  }
  if (S === 'Janela antiga') {
    const g = f * 1.7;
    const gr = x.createLinearGradient(b.x, 0, b.x + b.w, 0);
    gr.addColorStop(0, '#0a1f7a');
    gr.addColorStop(1, '#3f73d8');
    x.fillStyle = '#c9c6bf';
    x.fillRect(b.x - e, b.y - g - e, b.w + 2 * e, g + e);
    x.fillStyle = gr;
    x.fillRect(b.x + e, b.y - g + e, b.w - 2 * e, g - 2 * e);
    x.fillStyle = '#fff';
    tx('Alerta', b.x + f * 0.6, b.y - g / 2, 'left', 'middle', 0.9);
    const z = g * 0.62,
      zx = b.x + b.w - z - g * 0.2,
      zy = b.y - g / 2 - z / 2;
    x.fillStyle = '#d6d3cc';
    x.fillRect(zx, zy, z, z);
    x.strokeStyle = '#222';
    x.lineWidth = Math.max(1, u * 1.2);
    x.beginPath();
    x.moveTo(zx + z * 0.3, zy + z * 0.3);
    x.lineTo(zx + z * 0.7, zy + z * 0.7);
    x.moveTo(zx + z * 0.7, zy + z * 0.3);
    x.lineTo(zx + z * 0.3, zy + z * 0.7);
    x.stroke();
    x.lineWidth = e;
  }
  if (S === 'Brilho') {
    x.save();
    x.shadowColor = c;
    for (const [d, a] of [
      [34, 0.55],
      [14, 0.8],
      [5, 1],
    ]) {
      x.shadowBlur = d * u;
      x.globalAlpha *= a;
      q();
      x.stroke();
    }
    x.restore();
  }
  if (S === 'Fundo') {
    x.save();
    x.globalAlpha *= 0.3;
    q();
    x.fill();
    x.restore();
  }
  if (S === 'Preenchido') {
    q();
    x.fill();
  }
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
    marca(x, b, p.estilo, { c: ar(cq), cir: p.forma === 'Círculo', e, f, u, r, tx, nome: `Objeto ${i + 1}` });
    if (p.texto) {
      x.fillStyle = ar(ct);
      const s =
        p.conteudo === 'Posição'
          ? `${Math.round(b.mx)}, ${Math.round(b.my)}`
          : p.conteudo === 'Contagem'
            ? String(i + 1).padStart(2, '0')
            : p.conteudo === 'Personalizado'
              ? p.frase
              : (r() * 9.9999).toFixed(4);
      const Y = p.pos === 'Topo' ? b.y + f * 0.9 : p.pos === 'Base' ? b.y + b.h - f * 0.9 : b.my;
      tx(s, b.mx, Y);
    }
  });
}
export const contraste = c =>
  /^#/.test(c)
    ? parseInt(c.slice(1, 3), 16) * 0.3 + parseInt(c.slice(3, 5), 16) * 0.59 + parseInt(c.slice(5, 7), 16) * 0.11 > 130
      ? '#111'
      : '#fff'
    : '#111';
export default {
  id: 'rastreio',
  nome: 'Rastreio de regiões',
  ref: 'ImageTrack',
  cat: 'Gráfico',
  desc: 'Detecta áreas da imagem e desenha quadros, conexões e rótulos. No modo manual, arraste sobre a imagem para criar quadros.',
  params: [
    chave('manual', 'Modo manual', false),
    { t: 'dado', k: 'regioes', d: [] },
    opcoes('forma', 'Forma', ['Quadrado', 'Círculo', 'Retângulo'], 'Quadrado'),
    opcoes('estilo', 'Marcação', BAS, 'Básico'),
    opcoes('filtro', 'Filtro na região', FIL, 'Nenhum'),
    chave('foraF', 'Aplicar fora das regiões', false, p => p.filtro !== 'Nenhum'),
    grupo('Detecção'),
    faixa('max', 'Quantidade máxima', 1, 120, 1, 18, '', p => !p.manual),
    faixa('sens', 'Sensibilidade', 0, 100, 1, 50, '', p => !p.manual),
    faixa('tam', 'Tamanho mínimo do quadro', 0, 400, 1, 90, ' px', p => !p.manual),
    faixa('areaMin', 'Ignorar áreas menores que', 0, 10, 0.1, 0, '%', p => !p.manual),
    faixa('areaMax', 'Ignorar áreas maiores que', 1, 100, 1, 16, '%', p => !p.manual),
    chave('mesmo', 'Mesmo tamanho', false, p => !p.manual),
    chave('escuro', 'Detectar áreas escuras', false, p => !p.manual),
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
    opcoes('pos', 'Posição do texto', ['Centro', 'Topo', 'Base'], 'Centro', p => p.texto),
    opcoes('conteudo', 'Conteúdo', ['Aleatório', 'Posição', 'Contagem', 'Personalizado'], 'Aleatório', p => p.texto),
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
    ['Círculos', { forma: 'Círculo', max: 26, taxa: 1.2 }],
    ['Alerta 2000', { estilo: 'Janela antiga', taxa: 0, texto: false, max: 9, tam: 140 }],
    ['Lupa', { forma: 'Círculo', filtro: 'Ampliar', taxa: 0, max: 8, tam: 160, texto: false }],
    ['Constelação', { estilo: 'Mira', linha: 'Curva', hub: true, taxa: 1, tracejado: false, esp: 0.8 }],
  ],
  regioes(ctx) {
    const { p } = ctx;
    if (p.manual) return p.regioes || [];
    const f = 220 / Math.max(ctx.w, ctx.h),
      w = Math.max(8, Math.round(ctx.w * f)),
      h = Math.max(8, Math.round(ctx.h * f)),
      mn = Math.min(ctx.w, ctx.h);
    return detectar(ctx.amostra(ctx.src, w, h), w, h, {
      sens: p.sens,
      min: 10,
      escuro: p.escuro,
      max: p.max,
      areaMin: p.areaMin / 100,
      areaMax: p.areaMax / 100,
    }).map(q => {
      const t = p.tam * ctx.u;
      let bw = q.w * ctx.w,
        bh = q.h * ctx.h;
      if (p.mesmo) bw = bh = Math.max(t, 8);
      else if (p.forma !== 'Retângulo') {
        const l = Math.max(t, Math.sqrt(bw * bh));
        bw = bh = Math.min(l, mn * 0.45);
      } else {
        bw = Math.max(bw, t);
        bh = Math.max(bh, t * 0.6);
      }
      return { x: q.cx - bw / ctx.w / 2, y: q.cy - bh / ctx.h / 2, w: bw / ctx.w, h: bh / ctx.h };
    });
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
        for (const r of rs) aplicarSub(ctx, 'Ampliar', { a: 1 }, [r.x, r.y, r.w, r.h], d, ctx.src, circ);
      } else for (const r of rs) aplicarSub(ctx, p.filtro, null, [r.x, r.y, r.w, r.h], d, ctx.src, circ);
      base = d;
    }
    const S = ctx.desenhar((x, W, H) => sobrepor(x, W, H, rs, p, ctx.u));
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
