// Desenho das marcações dos rastreios: quadros, ligações e textos.
import { nomeDe } from '../ia/objetos.js';

export const h1 = (a, b = 0) => {
  let s = Math.imul((a * 374761393 + b * 668265263) | 0, 1274126177);
  s = Math.imul(s ^ (s >>> 13), 1274126177);
  return ((s ^ (s >>> 16)) >>> 0) / 4294967296;
};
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
    const g = f * 1.45,
      y = Math.max(b.y - g, 0); // no topo da imagem, a etiqueta desce para dentro
    x.fillRect(b.x - e / 2, y, b.w + e, g);
    x.fillStyle = contraste(c);
    tx(nome, b.x + f * 0.4, y + g / 2, 'left', 'middle', 0.9);
  }
  if (S === 'Etiqueta') {
    const g = f * 1.45,
      y = Math.max(b.y - g, 0); // no topo da imagem, a etiqueta desce para dentro
    x.font = `600 ${f * 0.9}px "Segoe UI", Arial, sans-serif`;
    const t = x.measureText(nome).width + f * 0.8;
    x.fillRect(b.x - e / 2, y, t, g);
    x.fillStyle = contraste(c);
    tx(nome, b.x + f * 0.4, y + g / 2, 'left', 'middle', 0.9);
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
export const contraste = c =>
  /^#/.test(c)
    ? parseInt(c.slice(1, 3), 16) * 0.3 + parseInt(c.slice(3, 5), 16) * 0.59 + parseInt(c.slice(5, 7), 16) * 0.11 > 130
      ? '#111'
      : '#fff'
    : '#111';
/** Como cada região é chamada, na etiqueta e no texto. */
export const NOMES = [
  ['Objeto', 'Nome do objeto'],
  ['Layer', 'layer01, layer02…'],
];
const layer = n => 'layer' + String(n).padStart(2, '0'),
  maiuscula = s => s[0].toUpperCase() + s.slice(1);
/** Nome na etiqueta do quadro. */
export const etiqueta = (p, tipo, n) =>
  p.nomes === 'Layer' ? layer(n) : `${tipo === undefined ? 'Objeto' : maiuscula(nomeDe(tipo))} ${n}`;
/** Texto no conteúdo 'Nome'. Sem nome conhecido, devolve null e a região mostra um número sorteado. */
export const nomeCurto = (p, tipo, n) => (p.nomes === 'Layer' ? layer(n) : tipo === undefined ? null : nomeDe(tipo));
export const ESTILOS = [...BAS, 'Brilho', 'Fundo', 'Preenchido'];
/** Regiões com identidade (id), número mostrado (n) e opacidade (al). Tudo é sorteado pelo id, então nada troca de um quadro ao outro. */
export function pintar(x, W, H, R, p, u) {
  const e = Math.max(0.5, p.esp * u),
    f = p.fonte * u,
    cl = p.separar ? p.corLinha : p.cor,
    ct = p.separar ? p.corTexto : p.cor,
    k = p.semente * 31,
    tinta = (q, c, n) => (p.louco ? `hsl(${h1(q.id, k + n) * 360} 90% 62%)` : c),
    centro = { mx: W / 2, my: H / 2 };
  x.lineWidth = e;
  x.lineJoin = 'miter';
  if (p.sombra) {
    x.shadowColor = 'rgba(0,0,0,.55)';
    x.shadowBlur = 3.2 * u;
  }
  x.setLineDash(p.tracejado ? [p.traco * u, p.vao * u] : []); // cada região decide sozinha se liga e com quem, para as linhas não trocarem a cada quadro
  for (const q of R) {
    if (h1(q.id, k + 1) >= p.taxa && p.taxa < 1) continue;
    let b = centro,
      al = 1;
    if (!p.hub) {
      const o = R.filter(z => z !== q)
        .map(z => [Math.hypot(z.mx - q.mx, z.my - q.my) * (0.55 + h1(q.id * 131 + z.id, k + 2)), z])
        .sort((a, c) => a[0] - c[0])[0];
      if (!o) continue;
      b = o[1];
      al = b.al;
    }
    x.globalAlpha = q.al * al * (p.hub ? 0.75 : 1);
    x.strokeStyle = tinta(q, cl, 3);
    ligar(x, q, b, p.linha, u, rng(q.id * 97 + k));
  }
  x.setLineDash([]);
  x.globalAlpha = 1;
  const tx = (s, X, Y, al = 'center', bl = 'middle', z = 1) => {
      x.font = `700 ${f * z}px "Segoe UI", Arial, sans-serif`;
      x.textAlign = al;
      x.textBaseline = bl;
      x.fillText(s, X, Y);
    },
    cir = p.forma === 'Círculo';
  if (p.fusao) {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const y = c.getContext('2d'),
      cam = d =>
        R.forEach(q => {
          y.globalAlpha = d ? 1 : q.al;
          y.beginPath();
          cir ? y.ellipse(q.mx, q.my, q.w / 2, q.h / 2, 0, 0, 7) : y.rect(q.x, q.y, q.w, q.h);
          d ? y.fill() : y.stroke();
        });
    y.lineWidth = e * 2;
    y.strokeStyle = p.louco ? tinta({ id: 1 }, p.cor, 0) : p.cor;
    cam(false);
    y.globalCompositeOperation = 'destination-out';
    cam(true);
    x.drawImage(c, 0, 0);
  }
  for (const q of R) {
    x.globalAlpha = q.al;
    const est = p.estiloAle ? ESTILOS[Math.floor(h1(q.id, k + 5) * ESTILOS.length)] : p.estilo;
    if (!p.fusao || (est !== 'Básico' && !p.estiloAle)) {
      x.save();
      if (p.fusao) {
        x.beginPath();
        cir ? x.ellipse(q.mx, q.my, q.w / 2 - e, q.h / 2 - e, 0, 0, 7) : x.rect(q.x + e, q.y + e, q.w - 2 * e, q.h - 2 * e);
        x.clip();
      }
      marca(x, q, est, { c: tinta(q, p.cor, 0), cir, e, f, u, r: rng(q.id * 53 + k), leve: true, tx, nome: etiqueta(p, q.tipo, q.n) });
      x.restore();
    }
    if (p.texto) {
      x.fillStyle = est === 'Preenchido' && p.pos === 'Centro' && !p.separar ? '#000' : tinta(q, ct, 4);
      const s =
        p.conteudo === 'Posição'
          ? `${Math.round(q.mx)}, ${Math.round(q.my)}`
          : p.conteudo === 'Contagem'
            ? String(q.n).padStart(2, '0')
            : p.conteudo === 'Personalizado'
              ? p.frase
              : (p.conteudo === 'Nome' && nomeCurto(p, q.tipo, q.n)) || (h1(q.id, k + 6) * 9.9999).toFixed(4);
      tx(s, q.mx, p.pos === 'Topo' ? q.y + f * 0.9 : p.pos === 'Base' ? q.y + q.h - f * 0.9 : q.my);
    }
  }
  x.globalAlpha = 1;
}
