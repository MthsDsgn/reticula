// Testes automáticos. npm test roda o essencial em qualquer computador;
// npm run test:completo também compara com tests/referencias e procura controles sem efeito.
// Para conferir só alguns: npm run test:completo -- --efeito=ascii,vidro
import { Motor } from '../src/motor/motor.js';
import { renderizar, animado, animavel, vetorial } from '../src/motor/pilha.js';
import { ALGORITMOS, emTons, emPaleta } from '../src/efeitos/reticulas.js';
import { lerPaleta } from '../src/efeitos/paletas.js';
import { sortear } from '../src/ui/sorteio.js';
import { LISTA, EFEITOS } from '../src/efeitos/indice.js';
import { padroes } from '../src/motor/contexto.js';
import { gerar } from '../src/ui/exportar.js';
import { gerarVideo, carregarVideo } from '../src/ui/video.js';
import { guardarImagem } from '../src/motor/imagens.js';
import { prepararObjetos } from '../src/ui/preparar.js';
import { nomeDe } from '../src/ia/objetos.js';
import { novoEstado, avancar, seguir } from '../src/efeitos/seguidor.js';
const opcoes = new URLSearchParams(location.search),
  atualizar = opcoes.has('atualizar'),
  completo = atualizar || opcoes.has('completo'),
  ALVOS = opcoes.has('efeito') ? LISTA.filter(e => opcoes.get('efeito').split(',').includes(e.id)) : LISTA,
  falhas = [];
let n = 0;
const ok = (c, t) => {
  n++;
  if (!c) {
    falhas.push(t);
    console.log('  FALHOU  ' + t);
  }
};
const c = document.createElement('canvas'),
  m = new Motor(c);
// Sem placa de vídeo não há o que comparar: para na hora, em vez de aprovar imagens vazias.
const interromper = motivo => {
  console.log(`\nInterrompido depois de ${n} verificações: ${motivo}`);
  nativo.fim(1);
};
m.aoPerder = () => interromper('a placa de vídeo reiniciou');
addEventListener('error', e => interromper(e.message));
addEventListener('unhandledrejection', e => interromper(e.reason?.message || e.reason));
console.log(`GPU: ${m.placa} | 16 bits: ${m.flutuante} | textura máx.: ${m.maximo}`);
const imagem = async (u, b) => {
  const i = new Image();
  i.src = b ? URL.createObjectURL(b) : u;
  await i.decode();
  return i;
};
const F = m.textura(await imagem('imagens/astronauta.png')),
  S = 384;
// O detector trabalha ao fundo: os testes de imagem esperam por ele antes de começar.
for (const precisao of ['Alta', 'Rápida']) await prepararObjetos(m, { fonte: F }, [{ efeito: 'movimento', v: { precisao } }]);
const pixels = (i, w = i.width, h = i.height) => {
  const k = document.createElement('canvas');
  k.width = w;
  k.height = h;
  const x = k.getContext('2d', { willReadFrequently: true });
  x.drawImage(i, 0, 0);
  return x.getImageData(0, 0, w, h).data;
};
const webp = async (b, w, h) => {
  const k = document.createElement('canvas');
  k.width = w;
  k.height = h;
  k.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(b), w, h), 0, 0);
  // Retículas de duas cores ficam menores e fiéis sem perdas; o resto usa compressão comum.
  const salva = q => new Promise(r => k.toBlob(r, 'image/webp', q)),
    exata = await salva(1),
    b2 = exata.size < 60000 ? exata : await salva(0.5);
  return new Uint8Array(await b2.arrayBuffer());
};
const psnr = (a, b) => {
  let e = 0;
  for (let i = 0; i < a.length; i++) {
    const d = a[i] - b[i];
    e += d * d;
  }
  e /= a.length;
  return e ? 10 * Math.log10(65025 / e) : 99;
};
const media8 = (b, w) => {
  const s = w / 8,
    o = [];
  for (let y = 0; y < s; y++)
    for (let x = 0; x < s; x++) {
      let t = 0;
      for (let j = 0; j < 8; j++)
        for (let i = 0; i < 8; i++) {
          const k = ((y * 8 + j) * w + x * 8 + i) * 4;
          t += ((b[k] + b[k + 1] + b[k + 2]) * b[k + 3]) / 255;
        }
      o.push(t / 192);
    }
  return o;
};
// 1. todos os efeitos: padrão, modelos e cada opção; sem erro, sem imagem vazia, repetível e igual à referência
for (const ef of ALVOS) {
  const casos = [
      ['padrao', {}],
      ...(ef.modelos || []).map(([k, v]) => ['modelo-' + k, v]),
      ...ef.params.filter(p => p.t === 'op').flatMap(p => p.op.filter(q => q[0] !== p.d).map(q => [`${p.k}-${q[0]}`, { [p.k]: q[0] }])),
    ],
    t0 = performance.now();
  let pior = 99;
  for (const [k, v] of casos) {
    const nome = `${ef.id}/${k}`;
    try {
      const r = renderizar(m, F, [{ efeito: ef.id, v }], { saida: [S, S] }),
        a = m.ler(r);
      m.soltar(r);
      let mi = 255,
        ma = 0;
      for (let i = 0; i < a.length; i += 4) {
        const q = ((a[i] + a[i + 1] + a[i + 2]) * a[i + 3]) / 255;
        mi = Math.min(mi, q / 3);
        ma = Math.max(ma, q / 3);
      }
      ok(ma - mi > 20, `${nome}: imagem vazia ou chapada`);
      if (k === 'padrao') {
        const r2 = renderizar(m, F, [{ efeito: ef.id, v }], { saida: [S, S] }),
          b = m.ler(r2);
        m.soltar(r2);
        ok(psnr(a, b) > 60, `${nome}: resultado não se repete`);
      }
      const arq = `referencias/${ef.id}/${k.normalize('NFD').replace(/[^\w-]/g, '')}.webp`;
      if (!completo) continue;
      if (atualizar) await nativo.gravar(arq, await webp(a, S, S));
      else {
        try {
          const p = media8(pixels(await imagem(arq)), S),
            q = media8(a, S),
            z = psnr(p, q);
          pior = Math.min(pior, z);
          ok(z > 28, `${nome}: mudou em relação à referência (${z.toFixed(1)} dB)`);
        } catch {
          ok(false, `${nome}: referência ausente`);
        }
      }
    } catch (e) {
      ok(false, `${nome}: ${e.message.slice(0, 300)}`);
    }
  }
  console.log(
    `${ef.nome.padEnd(24)} ${String(casos.length).padStart(3)} casos  ${Math.round((performance.now() - t0) / casos.length)} ms/caso${atualizar || !completo ? '' : '  pior ' + pior.toFixed(1) + ' dB'}`,
  );
}
// 2. extremos: nenhum controle pode quebrar no mínimo ou no máximo
for (const ef of ALVOS)
  for (const p of ef.params.filter(p => p.t === 'faixa'))
    for (const x of [p.min, p.max]) {
      try {
        const r = renderizar(m, F, [{ efeito: ef.id, v: { [p.k]: x } }], { saida: [96, 96] });
        m.ler(r);
        m.soltar(r);
      } catch (e) {
        ok(false, `${ef.id}.${p.k}=${x}: ${e.message.slice(0, 200)}`);
      }
      n++;
    }
console.log('Extremos de todos os controles: verificado');
// 2b. todo controle precisa mudar o resultado (nenhum parâmetro morto)
if (completo) {
  const mortos = [],
    D = 200,
    tira = (ef, v, t) => {
      const r = renderizar(m, F, [{ efeito: ef.id, v }], { saida: [D, D], t, dur: 4 }),
        b = m.ler(r);
      m.soltar(r);
      return b;
    },
    dif = (a, b) => {
      let s = 0;
      for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]);
      return s / a.length;
    };
  let k = 0;
  for (const ef of ALVOS) {
    const cen = [
      {},
      ...(ef.modelos || []).map(q => q[1]),
      ...ef.params.filter(p => p.t === 'op').flatMap(p => p.op.map(q => ({ [p.k]: q[0] }))),
      ...ef.params.filter(p => p.t === 'chave').map(p => ({ [p.k]: !p.d })),
      ...(ef.params.some(p => p.k === 'txt') ? [{ txt: 'Ab\nc', letra: false }] : []),
    ];
    let anim = false;
    for (const p of ef.params) {
      if (p.t === 'grupo') {
        anim = p.n.startsWith('Animação');
        continue;
      }
      if (
        !['faixa', 'op', 'chave', 'cor', 'grad', 'texto'].includes(p.t) ||
        p.soVideo ||
        p.k === 'certeza' ||
        p.k === 'fonteNome' || // depende das fontes instaladas
        (ef.id === 'movimento' && p.k === 'original')
      )
        continue;
      const cs = cen.filter(c => !p.q || p.q({ ...padroes(ef), ...c }));
      if (!cs.length) {
        mortos.push(`${ef.id}.${p.k} (nunca aparece)`);
        continue;
      }
      k++;
      let melhor = 0;
      for (const c of cs) {
        const vals =
          p.t === 'faixa'
            ? [p.min, (p.min + p.max) / 2, p.max]
            : p.t === 'op'
              ? p.op.map(q => q[0])
              : p.t === 'chave'
                ? [false, true]
                : p.t === 'cor'
                  ? ['#ff0000', '#00ff00', '#d9602f']
                  : p.t === 'grad'
                    ? [
                        ['#ff0000', '#00ff00'],
                        ['#0000ff', '#ffffff'],
                      ]
                    : ['Ab#@ ', 'zZ.: '];
        for (const t of anim || p.k === 'ritmo' ? [1.37, 0.7] : [0]) {
          const im = vals.map(x => tira(ef, { ...c, [p.k]: x }, t));
          for (let i = 1; i < im.length; i++) melhor = Math.max(melhor, dif(im[0], im[i]));
          if (melhor > 0.4) break;
        }
        if (melhor > 0.4) break;
      }
      if (melhor < 0.05) mortos.push(`${ef.id}.${p.k} (${melhor.toFixed(3)})`);
    }
  }
  ok(!mortos.length, 'controles sem efeito: ' + mortos.join(', '));
  console.log(`Controles que mudam o resultado: ${k - mortos.length} de ${k}`);
}
// 2c. rastreio em vídeo: identidade, suavização, movimento e mesma leitura em qualquer tamanho
{
  const mv = EFEITOS.movimento,
    k = document.createElement('canvas');
  k.width = 640;
  k.height = 360;
  const x = k.getContext('2d'),
    Fv = { video: true };
  let quadro = t => {
    x.fillStyle = '#101418';
    x.fillRect(0, 0, 640, 360);
    x.fillStyle = '#fff';
    x.fillRect(560, 40, 40, 40);
    x.beginPath();
    x.arc(80 + t * 220, 200, 26, 0, 7);
    x.fill();
    const n = m.textura(k);
    if (Fv.tex) m.apagar(Fv);
    Object.assign(Fv, n, { video: true });
  };
  const espia = async (v, lado, ate = 1.5, fps = 30) => {
    const c = [{ efeito: 'movimento', v: { detec: 'Brilho', ...v } }],
      out = [],
      orig = mv.regioes;
    mv.regioes = function (ctx) {
      const r = orig.call(this, ctx);
      out.push(r.R.map(q => ({ id: q.id, x: q.mx / ctx.w, y: q.my / ctx.h, al: q.al })));
      return r;
    };
    try {
      for (let i = 0; i <= ate * fps; i++) {
        quadro(i / fps);
        m.soltar(renderizar(m, Fv, c, { saida: [lado, ((lado * 9) / 16) | 0], t: i / fps, dur: 3 }));
      }
    } finally {
      mv.regioes = orig;
    }
    return out;
  };
  const real = t => (80 + t * 220) / 640,
    bola = q => q.filter(r => Math.abs(r.y - 200 / 360) < 0.08).sort((a, b) => b.al - a.al)[0];
  const a = await espia({ suavizar: 0 }, 320),
    ids = new Set(a.map(q => bola(q)?.id));
  ok(ids.size === 1 && !ids.has(undefined), `rastreio: a bola trocou de identidade (${[...ids]})`);
  const e0 = Math.abs(bola(a.at(-1)).x - real(1.5));
  ok(e0 < 0.015, `rastreio sem suavização fora do alvo: ${e0.toFixed(3)}`);
  const b = await espia({ suavizar: 65 }, 320),
    e1 = real(1.5) - bola(b.at(-1)).x;
  ok(e1 > e0 && e1 < 0.08, `suavização: atraso ${e1.toFixed(3)}`);
  const g = await espia({ suavizar: 65 }, 1280, 0.5),
    p = await espia({ suavizar: 65 }, 320, 0.5);
  ok(Math.abs(bola(g.at(-1)).x - bola(p.at(-1)).x) < 0.012, 'rastreio: prévia e exportação divergem');
  const l = await espia({ suavizar: 65 }, 320, 1.5, 15);
  ok(Math.abs(bola(l.at(-1)).x - bola(b.at(-1)).x) < 0.03, 'rastreio: depende dos quadros por segundo');
  const mo = (await espia({ detec: 'Movimento', minArea: 4 }, 320)).at(-1);
  ok(mo.length > 0 && mo.every(r => Math.abs(r.y - 200 / 360) < 0.12), `modo Movimento pegou coisa parada: ${JSON.stringify(mo)}`);
  const un = (await espia({ unico: true }, 320)).at(-1);
  ok(un.filter(q => q.al > 0.9).length === 1, 'alvo único deveria seguir um só');
  console.log(
    `Rastreio em vídeo: 1 identidade em ${a.length} quadros, erro ${(e0 * 100).toFixed(1)}%, atraso suavizado ${(e1 * 100).toFixed(1)}%`,
  );
  // câmera andando sobre uma foto, com um disco que se move por conta própria: só o disco conta como movimento
  {
    const fundo = await imagem('imagens/cafe.png'),
      antigo = quadro,
      onde = t => 420 - t * 190;
    quadro = t => {
      x.drawImage(fundo, 60 + t * 90, 30, 400, 225, 0, 0, 640, 360);
      x.fillStyle = '#2bd4ff';
      x.beginPath();
      x.arc(onde(t), 120, 24, 0, 7);
      x.fill();
      const n = m.textura(k);
      m.apagar(Fv);
      Object.assign(Fv, n, { video: true });
    };
    const q = (await espia({ detec: 'Movimento' }, 480, 1.6)).slice(18).map(L => L.filter(r => r.al > 0.5)),
      noDisco = q.filter((L, i) => L.some(r => Math.abs(r.x - onde((i + 18) / 30) / 640) < 0.05 && Math.abs(r.y - 1 / 3) < 0.08)).length,
      sobra = q.reduce((s, L) => s + L.length, 0) / q.length;
    ok(noDisco / q.length > 0.9, `câmera em movimento: perdeu o alvo em ${q.length - noDisco} de ${q.length} quadros`);
    ok(
      sobra < 1.6,
      `câmera em movimento: marcou ${sobra.toFixed(1)} regiões por quadro, com um só alvo: ${JSON.stringify(q.map(L => L.map(r => [r.id % 1000, +r.x.toFixed(2), +r.y.toFixed(2)].join())))}`,
    );
    console.log(`Movimento com a câmera andando: alvo em ${noDisco} de ${q.length} quadros, ${sobra.toFixed(1)} região por quadro`);
    quadro = antigo;
  }
  // um alvo que some por 0,3 s volta com a mesma identidade
  {
    const E = novoEstado(),
      ids = new Set();
    for (let i = 0; i < 40; i++) {
      const t = i / 30,
        some = i > 15 && i < 25;
      seguir(E, some ? [] : [{ x: 0.2 + t * 0.4, y: 0.5, w: 0.1, h: 0.1 }], avancar(E, t), { raio: 0.05, asp: 0.56, memoria: 0.6 });
      E.faixas.forEach(f => ids.add(f.id));
    }
    ok(ids.size === 1, `o alvo escondido voltou como outro (${ids.size} identidades)`);
  }
  m.apagar(Fv);
  {
    const jt = o => {
      const r = renderizar(
          m,
          F,
          [
            { efeito: 'ascii', v: { seq: 'Mínima' } },
            { efeito: 'movimento', v: { detec: 'Brilho', original: o, auto: false, limiar: 170 } },
          ],
          { saida: [384, 384] },
        ),
        z = m.ler(r);
      m.soltar(r);
      return z;
    };
    ok(psnr(jt(true), jt(false)) < 40, 'rastreio: ler a imagem original não muda nada');
  }
  const cf = t => {
    const r = renderizar(m, F, [{ efeito: 'movimento', v: {} }], { saida: [384, 384], t, dur: 4, fechar: true }),
      z = m.ler(r);
    m.soltar(r);
    return z;
  };
  const f0 = cf(0),
    f1 = cf(3.9999),
    f2 = cf(1.6);
  ok(psnr(f0, f1) > 32, `rastreio em foto: o ciclo não fecha (${psnr(f0, f1).toFixed(1)} dB)`);
  ok(psnr(f0, f2) < 40, 'rastreio em foto: a animação não aparece');
}
// 2d. tricromia em vídeo: o que está parado fica sem franja; o que se move aparece em três instantes, um por cor
{
  const k = document.createElement('canvas');
  k.width = 640;
  k.height = 360;
  const x = k.getContext('2d'),
    Fv = {},
    quadro = t => {
      x.fillStyle = '#202020';
      x.fillRect(0, 0, 640, 360);
      x.fillStyle = '#fff';
      x.fillRect(500, 40, 60, 60);
      x.beginPath();
      x.arc(80 + t * 200, 220, 16, 0, 7);
      x.fill();
      const n = m.textura(k);
      if (Fv.tex) m.apagar(Fv);
      Object.assign(Fv, n, { video: true });
    };
  const cam = [{ efeito: 'tricromia', v: { intervalo: 250, grao: 0, sat: 100 } }];
  let b;
  for (let i = 0; i <= 30; i++) {
    quadro(i / 30);
    const r = renderizar(m, Fv, cam, { saida: [640, 360], t: i / 30, dur: 3 });
    b = m.ler(r);
    m.soltar(r);
  }
  const centro = (c, y0, y1, x0, x1) => {
      let s = 0,
        w = 0;
      for (let y = y0; y < y1; y++)
        for (let X = x0; X < x1; X++) {
          const v = b[(y * 640 + X) * 4 + c];
          if (v > 128) {
            s += X;
            w++;
          }
        }
      return w ? s / w : -1;
    },
    bola = [0, 1, 2].map(c => centro(c, 200, 240, 0, 480)),
    q = [0, 1, 2].map(c => centro(c, 50, 90, 480, 580));
  ok(Math.max(...q) - Math.min(...q) < 0.5, `tricromia: o que está parado ganhou franja (${q.map(v => v.toFixed(1))})`);
  ok(
    Math.abs(bola[2] - bola[1] - 50) < 5 && Math.abs(bola[1] - bola[0] - 50) < 5,
    `tricromia em vídeo: instantes errados (${bola.map(v => v.toFixed(0))})`,
  );
  console.log(`Tricromia em vídeo: vermelho, verde e azul em x = ${bola.map(v => v.toFixed(0)).join(', ')} (esperado 50 px entre eles)`);
  quadro(0.2);
  const r = renderizar(m, Fv, cam, { saida: [640, 360], t: 0.2, dur: 3 });
  b = m.ler(r);
  m.soltar(r);
  ok(Math.abs(centro(0, 200, 240, 0, 480) - centro(2, 200, 240, 0, 480)) < 45, 'tricromia: ao voltar no tempo usou quadros do futuro');
  m.apagar(Fv);
}
// 2e. dupla exposição com a segunda foto
{
  const im = await createImageBitmap(await imagem('imagens/cafe.png')),
    foto = guardarImagem(im, 'cafe'),
    tira = v => {
      const r = renderizar(m, F, [{ efeito: 'dupla', v }], { saida: [384, 384] }),
        z = m.ler(r);
      m.soltar(r);
      return z;
    };
  for (const [modo] of EFEITOS.dupla.params.find(p => p.k === 'modo').op)
    ok(psnr(tira({ modo }), tira({ modo, foto })) < 30, `dupla (${modo}): a segunda foto não aparece`);
  ok(psnr(tira({ foto }), tira({ foto: 'inexistente' })) < 30, 'dupla: código desconhecido deveria cair na própria foto');
  console.log('Dupla exposição com segunda foto: ok');
}
// 2g. pontilhado: cada algoritmo mantém a luz média e escolhe só cores da paleta
if (ALVOS.some(e => e.id === 'dither')) {
  const w = 240,
    h = 160,
    pal = [
      [0, 0, 0],
      [1, 1, 1],
      [1, 0, 0],
    ],
    livres = new Set(['Frequência pela luz', 'Amplitude pela luz', 'Eco', 'Hachura', 'Curvas de nível', 'Labirinto', 'Atkinson']);
  for (const a in ALGORITMOS) {
    const luz = v => emTons(new Float32Array(w * h).fill(v), w, h, a, 2).reduce((x, y) => x + y, 0) / 255 / w / h,
      [x, y, z] = [0.25, 0.5, 0.75].map(luz);
    ok(a === 'Curvas de nível' || (x <= y && y <= z), `${a}: mais luz deveria acender mais pontos (${[x, y, z].map(q => q.toFixed(2))})`);
    if (!livres.has(a))
      ok(Math.abs(x - 0.25) < 0.16 && Math.abs(z - 0.75) < 0.16, `${a}: a luz média mudou (${x.toFixed(2)}, ${z.toFixed(2)})`);
    const s = emPaleta(
      Float32Array.from({ length: w * h * 3 }, (_, i) => (i % 97) / 97),
      w,
      h,
      a,
      pal,
    );
    ok(s.every(c => c < 3) && new Set(s).size > 1, `${a}: cor fora da paleta`);
  }
  console.log(`Pontilhado: ${Object.keys(ALGORITMOS).length} algoritmos com a luz conferida`);
  ok(lerPaleta('GIMP Palette\nName: a\n#\n255 0 0 x\n 0 128 255\n').join() === '#ff0000,#0080ff', 'paleta .gpl');
  ok(lerPaleta('JASC-PAL\n0100\n2\n1 2 3\n255 255 255').join() === '#010203,#ffffff', 'paleta .pal');
  ok(
    lerPaleta('; nota\nFF00aa12\n#00ff00\n1a2b3c').join() === '#00aa12,#00ff00,#1a2b3c',
    `paleta .hex e .txt (${lerPaleta('FF00aa12\n#00ff00\n1a2b3c')})`,
  );
}
// 2h. controles animados: saem do valor certo, voltam ao começo e chegam ao desenho
{
  const a = { de: 10, para: 50, curva: 'Linear', modo: 'Vai e volta', voltas: 1 };
  ok(animado(a, 0, 4) === 10 && Math.abs(animado(a, 2, 4) - 50) < 1e-6 && Math.abs(animado(a, 4, 4) - 10) < 1e-6, 'animação: vai e volta');
  ok(Math.abs(animado({ ...a, modo: 'Só vai' }, 1, 4) - 20) < 1e-6, 'animação: só vai');
  ok(Math.abs(animado({ ...a, modo: 'Repete', voltas: 4 }, 1.5, 4) - 30) < 1e-6, 'animação: repete');
  const c = [{ efeito: 'meiotom', v: {}, anim: { escala: { ...a, de: 0.2, para: 1 } } }],
    q = t => {
      const r = renderizar(m, F, c, { saida: [300, 300], t, dur: 4 }),
        z = m.ler(r);
      m.soltar(r);
      return z;
    };
  ok(animavel(c) && !animavel([{ efeito: 'meiotom', v: {} }]), 'animação: a barra de tempo depende do controle animado');
  ok(psnr(q(0), q(2)) < 25 && psnr(q(0), q(4)) > 60, 'animação: o desenho acompanha o controle');
  // sorteio: nunca sai do limite e respeita o que está travado
  for (const ef of LISTA)
    for (let k = 0; k < 6; k++) {
      const v = sortear(ef, {}, { [ef.params.find(p => p.k).k]: true });
      for (const p of ef.params) {
        if (p.t === 'faixa') ok(v[p.k] >= p.min && v[p.k] <= p.max, `sorteio: ${ef.id}.${p.k} = ${v[p.k]}`);
        if (p.t === 'op')
          ok(
            p.op.some(z => z[0] === v[p.k]),
            `sorteio: ${ef.id}.${p.k}`,
          );
      }
      if (k < 2) {
        const r = renderizar(m, F, [{ efeito: ef.id, v }], { saida: [120, 120] });
        m.soltar(r);
      }
    }
  console.log('Controles animados e sorteio: ok');
}
// 2i. vetor: o SVG precisa bater com a imagem da tela
for (const [id, v] of [
  ['dither', { tam: 5 }],
  ['dither', { tam: 8, forma: 'Círculo', vao: 20, cores: 'Cores reais' }],
  ['dither', { tam: 6, cores: 'Paleta', forma: 'Cruz' }],
  ['dither', { tam: 6, tons: 4, leitura: 'Luminosidade' }],
  ...['Círculo', 'Quadrado', 'Cruz', 'Triângulo', 'Linha', 'Anel', 'Traço', 'Cápsula', 'Losango'].map(forma => [
    'meiotom',
    { forma, amostra: 30, angulo: 30, rotacao: 10 },
  ]),
  ['meiotom', { modoCor: 'Aleatória', amostra: 26 }],
  ['meiotom', { modoCor: 'Original', amostra: 26 }],
  ['meiotom', { modoCor: 'Mapa de tons', amostra: 26, textura: 'Stucki' }],
]) {
  const c = [{ efeito: id, v }];
  ok(vetorial(c), `vetor: ${id} deveria aceitar SVG`);
  const s = await gerar(m, { fonte: F, w: 600, h: 600, nome: 'v' }, c, { formato: 'SVG', tam: 'Original' }),
    i = await imagem(null, new Blob([s.dados], { type: 'image/svg+xml' })),
    r = renderizar(m, F, c, { saida: [600, 600] }),
    z = psnr(media8(pixels(i, 600, 600), 600), media8(m.ler(r), 600));
  m.soltar(r);
  ok(z > 20, `vetor: ${id} ${JSON.stringify(v)} difere da tela (${z.toFixed(1)} dB)`);
}
ok(!vetorial([{ efeito: 'crt', v: {} }]) && !vetorial([{ efeito: 'dither', v: {}, opacidade: 50 }]), 'vetor: só quando dá para vetorizar');
console.log('SVG: igual à tela');
// 2f. animações dos efeitos fotográficos: mexem e repetem sem emenda
for (const id of [
  'solarizacao',
  'tricromia',
  'sopa',
  'dupla',
  'ruttetra',
  'scanner',
  'aura',
  'ecos',
  'textoblocos',
  'textopontos',
  'colunas',
]) {
  const v = { grao: 0, letra: false, soltos: 0, ...(id === 'solarizacao' ? { vel: 0.3 } : {}) },
    q = t => {
      const r = renderizar(m, F, [{ efeito: id, v }], { saida: [384, 384], t, dur: 4, fechar: true }),
        z = m.ler(r);
      m.soltar(r);
      return z;
    },
    a = q(1e-5),
    e = psnr(a, q(3.9999)),
    d = psnr(a, q(1.3));
  ok(e > 34, `${id}: o ciclo não fecha (${e.toFixed(1)} dB)`);
  ok(d < 34, `${id}: a animação quase não aparece (${d.toFixed(1)} dB)`);
  console.log(`Ciclo de ${id}: emenda ${e.toFixed(1)} dB, movimento ${d.toFixed(1)} dB`);
}
// 3. qualidade: sem camadas a imagem sai idêntica; tamanho e proporção preservados; prévia equivale à exportação
{
  const r = renderizar(m, F, []),
    a = m.ler(r);
  m.soltar(r);
  const o = pixels(await imagem('imagens/astronauta.png'));
  ok(psnr(a, o) > 80, 'sem efeitos a imagem deveria sair idêntica');
  console.log(`Fidelidade sem efeito: ${psnr(a, o).toFixed(0)} dB`);
}
const doc = { fonte: F, w: F.w, h: F.h, nome: 't' };
for (const [id, v] of [
  ['meiotom', {}],
  ['vidro', {}],
  ['desfoque', {}],
  ['camera', {}],
  ['caleidoscopio', {}],
  ['relevo', {}],
  ['topografia', {}],
  ...['texto', 'textoblocos', 'textopontos', 'cmyk', 'colunas', 'brilho', 'aberracao', 'ajustes'].map(i => [i, {}]),
  ...['solarizacao', 'cianotipo', 'tricromia', 'filme', 'sopa', 'halacao', 'dupla', 'ruttetra', 'scanner', 'aura', 'fotocopia', 'ecos'].map(
    i => [i, {}],
  ),
]) {
  const a = renderizar(m, F, [{ efeito: id, v }], { saida: [768, 768] }),
    b = renderizar(m, F, [{ efeito: id, v }], { saida: [2304, 2304] }),
    b2 = m.redimensionar(b, 768, 768);
  const z = psnr(media8(m.ler(a), 768), media8(m.ler(b2), 768));
  [a, b, b2].forEach(q => m.soltar(q));
  ok(z > 24, `${id}: prévia e exportação grande divergem (${z.toFixed(1)} dB)`);
  console.log(`Prévia × 3 vezes maior, ${id}: ${z.toFixed(1)} dB`);
}
// 4. exportação
m.esvaziar();
const cam = [{ efeito: 'meiotom', v: { amostra: 90, transparente: true } }];
for (const f of ['PNG', 'WebP', 'JPEG']) {
  const t = performance.now(),
    s = await gerar(m, doc, cam, { formato: f, tam: '4K', q: 92, fundo: '#ff0000' }),
    i = await imagem(null, new Blob([s.dados]));
  ok(i.width === 3840 && i.height === 3840, `${f} 4K: ${i.width}×${i.height}`);
  const p = pixels(i, 200, 200);
  let tr = 0;
  for (let k = 3; k < p.length; k += 4) tr += p[k] < 250;
  ok(f === 'JPEG' ? tr === 0 : tr > 100, `${f}: transparência`);
  console.log(`${f} 4K: ${(s.dados.byteLength / 1e6).toFixed(1)} MB em ${((performance.now() - t) / 1000).toFixed(1)} s`);
}
{
  const L = 256,
    px = new Uint16Array(L * L * 4);
  for (let i = 0; i < L * L; i++) {
    px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = i % 65536;
    px[i * 4 + 3] = 65535;
  }
  const b = await nativo.png16(px, L, L),
    t = m.textura(await imagem(null, new Blob([b]))),
    r = m.passe('void main(){ o=texture(T,uv); }', { T: t }, m.alvo(L, L)),
    v = m.ler16(r),
    tons = new Set();
  let e = 0;
  for (let i = 0; i < L * L; i++) {
    tons.add(v[i * 4]);
    e = Math.max(e, Math.abs(v[i * 4] - px[i * 4]));
  }
  ok(tons.size > 2000, `PNG de 16 bits: só ${tons.size} tons na ida e volta`);
  console.log(`PNG 16 bits, ida e volta: ${tons.size} tons distintos, erro máximo ${e}/65535`);
}
{
  const s = await gerar(m, { ...doc, w: 512, h: 512 }, [], { formato: 'PNG 16 bits', tam: 'Original' });
  ok(s.px16.length === 512 * 512 * 4 && !s.alfa, 'PNG 16 bits: dados');
}
{
  const k = document.createElement('canvas');
  k.width = 300;
  k.height = 900;
  k.getContext('2d').fillRect(0, 0, 150, 900);
  const t = m.textura(k),
    s = await gerar(m, { fonte: t, w: 300, h: 900, nome: 'v' }, [{ efeito: 'crt', v: {} }], { formato: 'PNG', tam: '4K' });
  ok(s.w === 1280 && s.h === 3840, `proporção vertical: ${s.w}×${s.h}`);
}
// Se a placa de vídeo cair, exportar precisa dar erro: nunca um arquivo em branco.
{
  const m2 = new Motor(document.createElement('canvas')),
    d2 = { ...doc, fonte: m2.textura(await imagem('imagens/astronauta.png')) };
  for (const f of ['PNG', 'PNG 16 bits']) await gerar(m2, d2, [], { formato: f, tam: 'Original' });
  m2.gl.getExtension('WEBGL_lose_context').loseContext();
  for (const f of ['PNG', 'PNG 16 bits']) {
    const erro = await gerar(m2, d2, [], { formato: f, tam: 'Original' }).then(
      () => null,
      e => e.message,
    );
    ok(erro?.includes('placa de vídeo'), `${f}: exportou em branco com a placa caída (${erro})`);
  }
}
// 4b. vídeo: grava, reabre, confere duração, cor e repetição sem emenda
try {
  const cam = [{ efeito: 'loop', v: { vel: 0.3 } }],
    s = await gerarVideo(m, doc, cam, { w: 480, h: 480, fps: 24, dur: 2, q: 95, fechar: true }),
    v = await carregarVideo(new Blob([s.dados], { type: 'video/mp4' }));
  if (!v) throw new Error('não reabre');
  ok(v.videoWidth === 480 && Math.abs(v.duration - 2) < 0.1, `MP4: ${v.videoWidth} px, ${v.duration} s`);
  const T = m.textura(v),
    q = m.passe('void main(){ o=texture(T,uv); }', { T }, m.alvo(480, 480)),
    r = renderizar(m, F, cam, { saida: [480, 480] }),
    z = psnr(media8(m.ler(q), 480), media8(m.ler(r), 480));
  ok(z > 28, `MP4: cor diferente do original (${z.toFixed(1)} dB)`);
  const f = renderizar(m, F, cam, { saida: [480, 480], t: 1.9999, dur: 2, fechar: true }),
    e = psnr(media8(m.ler(f), 480), media8(m.ler(r), 480));
  ok(e > 24, `MP4: o ciclo não fecha (${e.toFixed(1)} dB)`);
  [q, r, f].forEach(a => m.soltar(a));
  console.log(`MP4: ${s.quadros} quadros, ${(s.dados.byteLength / 1e3).toFixed(0)} KB, cor ${z.toFixed(1)} dB, emenda ${e.toFixed(1)} dB`);
} catch (e) {
  ok(false, 'MP4: ' + e.message);
}
// 4c. objetos: reconhece na foto e, no vídeo, mantém a identidade e dá o mesmo resultado ao pular no tempo
{
  const ve = async (fonte, v, t = 0, dur = 1) => {
    const ef = EFEITOS.movimento,
      orig = ef.regioes;
    let q;
    ef.regioes = function (ctx) {
      const r = orig.call(this, ctx);
      q = r.R.map(o => ({ id: o.id, n: o.n, nome: o.tipo === undefined ? '' : nomeDe(o.tipo), x: o.mx / ctx.w, y: o.my / ctx.h }));
      return r;
    };
    try {
      m.soltar(renderizar(m, fonte, [{ efeito: 'movimento', v: { detec: 'Objetos', suavizar: 0, ...v } }], { saida: [320, 320], t, dur }));
    } finally {
      ef.regioes = orig;
    }
    return q;
  };
  const nomes = async (arq, precisao) => {
    const T = m.textura(await imagem('imagens/' + arq));
    await prepararObjetos(m, { fonte: T }, [{ efeito: 'movimento', v: { precisao } }]);
    const r = (await ve(T, { precisao, certeza: 40 })).map(q => q.nome);
    m.apagar(T);
    return r;
  };
  const gente = await nomes('astronauta.png', 'Rápida'),
    cafe = await nomes('cafe.png', 'Alta');
  ok(gente.includes('pessoa'), `não reconheceu a astronauta: ${gente}`);
  ok(cafe.includes('copo'), `não reconheceu a xícara: ${cafe}`);
  {
    const T = m.textura(await imagem('imagens/cafe.png')),
      conta = async certeza => (
        await prepararObjetos(m, { fonte: T }, [{ efeito: 'movimento', v: {} }]),
        (await ve(T, { certeza })).length
      );
    ok((await conta(15)) > (await conta(90)), 'a certeza mínima não muda nada');
    m.apagar(T);
  }
  {
    const ns = (await ve(F, { detec: 'Automático' })).map(q => q.n).sort((a, b) => a - b);
    ok(
      ns.length > 3 && new Set(ns).size === ns.length && ns.every(n => n >= 1 && n < 1000),
      `números repetidos ou fora de ordem nas regiões: ${ns}`,
    );
  }
  // vídeo: a foto da astronauta desliza por um fundo cinza
  const k = document.createElement('canvas'),
    x = k.getContext('2d'),
    foto = await imagem('imagens/astronauta.png'),
    enc = [];
  k.width = k.height = 480;
  const T = m.textura(k),
    s = await gerarVideo(m, { fonte: T, w: 480, h: 480, video: null }, [], {
      w: 480,
      h: 480,
      fps: 20,
      dur: 2,
      q: 90,
      irQuadro: async t => {
        x.fillStyle = '#7a7d80';
        x.fillRect(0, 0, 480, 480);
        x.drawImage(foto, 20 + t * 100, 100, 260, 260);
        const n = m.textura(k);
        m.gl.deleteTexture(T.tex);
        Object.assign(T, n);
      },
    }),
    v = await carregarVideo(new Blob([s.dados], { type: 'video/mp4' })),
    V = m.textura(v);
  await prepararObjetos(m, { fonte: V }, [{ efeito: 'movimento', v: { detec: 'Objetos' } }], { todo: true });
  for (let i = 0; i < 20; i++) enc.push((await ve(V, {}, i / 10, 2)).find(q => q.nome === 'pessoa'));
  const ids = new Set(enc.map(q => q?.id)),
    volta = (await ve(V, {}, 0.7, 2)).find(q => q.nome === 'pessoa');
  ok(ids.size === 1 && !ids.has(undefined), `objeto em vídeo trocou de identidade: ${[...ids]}`);
  ok(enc[18]?.x - enc[2]?.x > 0.28 && enc[18]?.x - enc[2]?.x < 0.4, `objeto em vídeo não acompanha: ${enc[2]?.x} a ${enc[18]?.x}`);
  ok(volta && Math.abs(volta.x - enc[7].x) < 1e-6 && volta.id === enc[7].id, 'objeto em vídeo: pular no tempo muda o resultado');
  console.log(`Objetos: ${[...new Set([...gente, ...cafe])].join(', ')}; em vídeo, ${ids.size} identidade em ${enc.length} instantes`);
  URL.revokeObjectURL(v.src);
  m.apagar(V);
  m.apagar(T);
}
// 5. combinação de camadas e memória estável
{
  const L = LISTA.map(e => ({ efeito: e.id, v: {}, opacidade: 80, mistura: 'Sobrepor' }));
  try {
    for (let i = 0; i < 3; i++) m.soltar(renderizar(m, F, L, { saida: [512, 512] }));
    ok(m.livres.length <= 14, 'memória de vídeo cresce sem parar');
    console.log('Pilha com todos os efeitos juntos: ok');
  } catch (e) {
    ok(false, 'pilha completa: ' + e.message.slice(0, 200));
  }
}
ok(m.gl.getError() === 0, 'erro de GPU pendente');
console.log(falhas.length ? `\n${falhas.length} falha(s) em ${n} verificações` : `\nTudo certo: ${n} verificações`);
nativo.fim(falhas.length ? 1 : 0);
