// Base dos efeitos de texto: parâmetros comuns e o desenho das letras como máscara.
import { faixa, opcoes, chave, cor, texto, grupo } from '../motor/contexto.js';
import { FONTES, COM_PESO } from '../motor/fontes.js';

const INSTALADA = 'Do computador';
const escreve = p => p.alvo !== 'Imagem';
/** Parâmetros de texto. `valores` troca os padrões; `alvo` inclui a escolha entre texto e imagem. */
export function paramsTexto(valores = {}, { alvo = true } = {}) {
  const L = [
    ...(alvo ? [opcoes('alvo', 'Aplicar em', ['Texto', 'Imagem'], 'Texto')] : []),
    texto('txt', 'Seu texto', 'RETÍCULA', escreve, true),
    opcoes('fonte', 'Fonte', [...FONTES, INSTALADA], 'Archivo Black', escreve),
    texto('fonteNome', 'Nome da fonte instalada', 'Impact', p => escreve(p) && p.fonte === INSTALADA),
    faixa('peso', 'Peso', 100, 900, 100, 800, '', p => escreve(p) && (COM_PESO.has(p.fonte) || p.fonte === INSTALADA)),
    faixa('tam', 'Tamanho', 10, 200, 1, 86, '%', escreve),
    faixa('larguraL', 'Largura das letras', 30, 250, 1, 100, '%', escreve),
    faixa('espaco', 'Espaço entre letras', -20, 60, 1, 0, '', escreve),
    faixa('entre', 'Entrelinha', 50, 200, 1, 92, '%', p => escreve(p) && !p.letra && p.txt.includes('\n')),
    opcoes('alinha', 'Alinhamento', ['Esquerda', 'Centro', 'Direita'], 'Centro', p => escreve(p) && !p.letra && p.txt.includes('\n')),
    faixa('tx', 'Posição X', 0, 100, 1, 50, '%', escreve),
    faixa('ty', 'Posição Y', 0, 100, 1, 50, '%', escreve),
    chave('letra', 'Uma letra por vez', false, escreve),
    faixa('ritmo', 'Letras por segundo', 0.2, 12, 0.1, 1, '', p => escreve(p) && p.letra),
  ];
  return L.map(p => (p.k in valores ? { ...p, d: valores[p.k] } : p));
}
/** Cor do texto e fundo. */
export const paramsCor = ({ tinta = '#ffffff', fundo = '#0b0b0b', sobre = 'Cor' } = {}) => [
  grupo('Cor e fundo'),
  cor('cor', 'Cor', tinta),
  opcoes('sobre', 'Fundo', ['Cor', 'Imagem', 'Transparente'], sobre),
  cor('fundo', 'Cor do fundo', fundo, p => p.sobre === 'Cor'),
];
/** Trecho de GLSL que mistura a tinta ao fundo escolhido. Espera a cobertura em `a`. */
export const FUNDO = `
  vec4 sobreFundo(vec3 tinta, float a) {
    int s=int(p_sobre);
    vec4 f=s==0?vec4(p_fundo,1.):s==1?texture(T,uv):vec4(tinta,0.);
    float z=a+f.a*(1.-a);
    return vec4(z>0.?(tinta*a+f.rgb*f.a*(1.-a))/z:tinta,z);
  }
`;
export const familia = p => (p.fonte === INSTALADA ? `"${p.fonteNome.replace(/["\\]/g, '')}", sans-serif` : `"${p.fonte}", sans-serif`);

/** Linhas que aparecem no instante t. */
export function linhas(p, t = 0, o = {}) {
  if (!p.letra) return p.txt.split('\n');
  const L = [...p.txt.replace(/\s/g, '')];
  if (!L.length) return [''];
  // Ao gravar em ciclo, o vídeo passa por todas as letras um número inteiro de vezes.
  const n = o.fechar ? Math.max(1, Math.round((p.ritmo * o.dur) / L.length)) * L.length : p.ritmo * o.dur;
  return [L[Math.floor(o.dur ? (t / o.dur) * n : 0) % L.length]];
}
/**
 * Mede o texto e devolve cada letra com posição, em pixels da imagem.
 * Em 100%, o texto encosta na borda mais apertada.
 */
export function medir(p, w, h, L) {
  const x = medir.x || (medir.x = document.createElement('canvas').getContext('2d')),
    B = 200,
    fonte = `${p.peso ?? 400} ${B}px ${familia(p)}`,
    esp = (p.espaco / 100) * B,
    k = p.larguraL / 100;
  x.font = fonte;
  const larg = s => [...s].reduce((a, c) => a + x.measureText(c).width + esp, -esp) * k,
    W = L.map(s => (s ? larg(s) : 0)),
    mx = Math.max(1, ...W),
    q = L.map(s => x.measureText(s || 'H')),
    sobe = q[0].actualBoundingBoxAscent,
    desce = q.at(-1).actualBoundingBoxDescent,
    pula = (p.entre / 100) * B,
    alt = Math.max(1, sobe + desce + pula * (L.length - 1)),
    e = Math.min(w / mx, h / alt) * (p.tam / 100),
    x0 = (p.tx / 100) * w - (mx * e) / 2,
    y0 = (p.ty / 100) * h - (alt * e) / 2,
    letras = [];
  L.forEach((s, i) => {
    let X = x0 + (mx - W[i]) * e * { Esquerda: 0, Centro: 0.5, Direita: 1 }[p.alinha];
    for (const c of s) {
      letras.push({ c, x: X, y: y0 + (sobe + pula * i) * e, linha: i });
      X += (x.measureText(c).width + esp) * k * e;
    }
  });
  return { letras, corpo: B * e, k, caixa: [x0 / w, y0 / h, (mx * e) / w, (alt * e) / h], alt: alt * e };
}
/** Pinta as letras em um Canvas 2D. `mexe(letra, i)` pode devolver { dx, dy, op, giro, z }. */
export function pintar(x, p, M, { contorno = 0, mexe } = {}) {
  x.font = `${p.peso ?? 400} ${M.corpo}px ${familia(p)}`;
  x.textBaseline = 'alphabetic';
  x.lineJoin = 'round';
  // contorno por fora: traça o dobro e apaga o miolo, para as junções internas da letra não aparecerem
  const passos = contorno ? [0, 1] : [1];
  for (const passo of passos) {
    const tinta = x.fillStyle;
    if (contorno && passo) x.fillStyle = '#000';
    M.letras.forEach((l, i) => {
      const d = mexe?.(l, i) || {};
      if (d.op === 0) return;
      x.save();
      x.globalAlpha = d.op ?? 1;
      x.translate(l.x + (d.dx || 0), l.y + (d.dy || 0));
      if (d.giro) x.rotate(d.giro);
      x.scale(M.k * (d.z ?? 1), d.z ?? 1);
      if (contorno) {
        x.lineWidth = contorno * 2;
      }
      if (contorno && !passo) x.strokeText(l.c, 0, 0);
      else x.fillText(l.c, 0, 0);
      x.restore();
    });
    x.fillStyle = tinta;
  }
}
/** Texto em branco sobre preto, como textura. Devolve também a caixa ocupada, de 0 a 1. */
export function mascara(ctx, p = ctx.p, op = {}) {
  const M = medir(p, ctx.w, ctx.h, linhas(p, ctx.t, ctx));
  op.antes?.(M);
  const t = ctx.desenhar((x, w, h) => {
    x.fillStyle = '#000';
    x.fillRect(0, 0, w, h);
    x.fillStyle = x.strokeStyle = '#fff';
    pintar(x, p, M, op);
  });
  return { t: ctx.mips(t), caixa: M.caixa, M };
}
/** Há algo na parte comum do texto que se move? */
export const letraMexe = p => escreve(p) && p.letra && p.txt.replace(/\s/g, '').length > 1;
