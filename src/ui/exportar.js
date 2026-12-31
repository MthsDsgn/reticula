import { el, controle } from './controles.js';
import { faixa, opcoes, cor } from '../motor/contexto.js';
import { renderizar } from '../motor/pilha.js';
import { gerarVideo } from './video.js';
import { prepararObjetos } from './preparar.js';
const F = { PNG: ['png', 'image/png'], 'PNG 16 bits': ['png'], JPEG: ['jpg', 'image/jpeg'], WebP: ['webp', 'image/webp'], MP4: ['mp4'] };
const op = { formato: 'PNG', tam: 'Original', lado: 3840, q: 92, fundo: '#ffffff', fps: '30', fechar: true, qv: 85 };
const medida = (doc, o, max) => {
  const M = Math.max(doc.w, doc.h),
    L = o.tam === 'Original' ? M : o.tam === '4K' ? 3840 : o.tam === '2K' ? 2560 : o.tam === 'Full HD' ? 1920 : o.lado,
    f = Math.min(L, max) / M;
  return [Math.max(1, Math.round(doc.w * f)), Math.max(1, Math.round(doc.h * f))];
};
/** Gera o arquivo final. Exposto para os testes automáticos. */
export async function gerar(m, doc, camadas, o, t = 0, dur = 5) {
  await prepararObjetos(m, doc, camadas, { t });
  const [w, h] = medida(doc, o, m.maximo),
    r = renderizar(m, doc.fonte, camadas, { saida: [w, h], t, dur }),
    [ext, mime] = F[o.formato];
  let s;
  if (!mime) {
    const px16 = m.ler16(r);
    let alfa = false;
    for (let i = 3; i < px16.length; i += 4)
      if (px16[i] < 65535) {
        alfa = true;
        break;
      }
    s = { ext, px16, w, h, alfa };
  } else {
    const b = m.ler(r),
      c = el('canvas', { width: w, height: h }),
      x = c.getContext('2d');
    x.putImageData(new ImageData(new Uint8ClampedArray(b.buffer), w, h), 0, 0);
    if (ext === 'jpg') {
      x.globalCompositeOperation = 'destination-over';
      x.fillStyle = o.fundo;
      x.fillRect(0, 0, w, h);
    }
    const bl = await new Promise(k => c.toBlob(k, mime, ext === 'png' ? undefined : o.q / 100));
    if (!bl) throw new Error('memória insuficiente para este tamanho');
    s = { ext, dados: await bl.arrayBuffer(), w, h };
  }
  m.soltar(r);
  return s;
}
const conselho = (m, texto) => (m.perdido || m.gl.isContextLost() ? '. Feche o Retícula e abra de novo.' : texto);
export function dialogoExportar({ m, doc, camadas, tempo = {}, dlg, avisar, ocupar, feito, depois }) {
  const kb = n => (n > 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.round(n / 1024) + ' KB');
  const mp4 = () => op.formato === 'MP4';
  if (mp4() && !tempo.tem) op.formato = 'PNG';
  const monta = () => {
    const [w, h] = medida(doc, op, m.maximo),
      amp = w > doc.w;
    const P = (p, k) =>
      controle(p, op[k], (v, fim) => {
        op[k] = v;
        if (fim || p.t !== 'faixa') monta();
      });
    dlg.replaceChildren(
      el(
        'div',
        { className: 'cx' },
        ...[
          el('h2', {}, 'Exportar'),
          P(
            opcoes(
              '',
              'Formato',
              Object.keys(F).filter(f => f !== 'MP4' || tempo.tem),
              'PNG',
            ),
            'formato',
          ),
          P(
            opcoes(
              '',
              'Tamanho (lado maior)',
              ['Original', ['Full HD', 'Full HD · 1920'], ['2K', '2K · 2560'], ['4K', '4K · 3840'], 'Personalizado'],
              'Original',
            ),
            'tam',
          ),
          op.tam === 'Personalizado' ? P(faixa('', 'Lado maior', 64, Math.min(m.maximo, 8192), 1, 3840, ' px'), 'lado') : null,
          ['JPEG', 'WebP'].includes(op.formato) ? P(faixa('', 'Qualidade', 40, 100, 1, 92, '%'), 'q') : null,
          mp4() ? P(faixa('', 'Qualidade do vídeo', 30, 100, 1, 85, '%'), 'qv') : null,
          mp4() ? P(opcoes('', 'Quadros por segundo', ['24', '30', '60'], '30'), 'fps') : null,
          mp4() && !doc.video ? P({ t: 'chave', n: 'Ajustar a velocidade para repetir sem emenda' }, 'fechar') : null,
          ['JPEG', 'MP4'].includes(op.formato) ? P(cor('', 'Fundo das áreas transparentes', '#ffffff'), 'fundo') : null,
          el(
            'p',
            { className: 'nota' },
            `Saída: ${w} × ${h} px, na proporção original. `,
            mp4()
              ? `${String(+tempo.dur.toFixed(1)).replace('.', ',')} s em H.264, ${Math.round(tempo.dur * op.fps)} quadros${doc.video ? ', com o som do original se houver' : ''}. `
              : tempo.tem
                ? 'Salva o quadro que está na tela. '
                : '',
            op.tam === 'Original' && Math.max(w, h) < 1600
              ? 'A imagem é pequena. Em 2K ou 4K a trama do efeito sai bem mais nítida.'
              : amp
                ? 'A foto é ampliada com Lanczos e o efeito é redesenhado nesse tamanho, então a trama sai nítida.'
                : op.formato === 'PNG 16 bits'
                  ? 'Guarda 65.536 tons por canal. O arquivo fica grande.'
                  : op.formato === 'WebP' && op.q === 100
                    ? 'Em 100% o WebP é gravado sem perdas.'
                    : '',
          ),
          el(
            'div',
            { className: 'fim' },
            el('button', { onclick: () => dlg.close() }, 'Cancelar'),
            el('button', { className: 'primario', onclick: salvar }, 'Salvar arquivo'),
          ),
        ].filter(Boolean),
      ),
    );
  };
  const filme = async () => {
    const sinal = {},
      bar = el('progress', { max: 1, value: 0 }),
      tx = el('p', { className: 'nota' }, 'Preparando…');
    let i0 = 0;
    dlg.replaceChildren(
      el(
        'div',
        { className: 'cx' },
        el('h2', {}, 'Gravando vídeo'),
        bar,
        tx,
        el('div', { className: 'fim' }, el('button', { onclick: () => (sinal.cancelado = true) }, 'Cancelar')),
      ),
    );
    dlg.oncancel = e => {
      e.preventDefault();
      sinal.cancelado = true;
    };
    const [w, h] = medida(doc, op, m.maximo);
    try {
      await prepararObjetos(m, doc, camadas, {
        todo: true,
        sinal,
        progresso: k => {
          bar.value = k;
          tx.textContent = `Procurando objetos no vídeo: ${Math.floor(k * 100)}%`;
        },
      });
      i0 = performance.now();
      const s = await gerarVideo(m, doc, camadas, {
        w,
        h,
        fps: +op.fps,
        dur: tempo.dur,
        q: op.qv,
        fundo: op.fundo,
        fechar: op.fechar && !doc.video,
        irQuadro: doc.video ? tempo.irQuadro : null,
        sinal,
        progresso: p => {
          bar.value = p;
          const r = (((performance.now() - i0) / 1000) * (1 - p)) / Math.max(p, 0.001);
          tx.textContent =
            `${Math.round(p * 100)}%` + (p > 0.03 ? ` · faltam ${r < 90 ? Math.ceil(r) + ' s' : Math.ceil(r / 60) + ' min'}` : '');
        },
      });
      dlg.oncancel = null;
      dlg.close();
      if (!s) avisar('Gravação cancelada.');
      else {
        const r = await nativo.salvar({ nome: doc.nome + '-reticula', ...s });
        if (r) {
          feito();
          avisar(
            `Salvo: ${s.w} × ${s.h}, ${s.quadros} quadros, ${kb(r.bytes)}.${doc.video && !s.som ? ' O original não tinha som que eu conseguisse ler.' : ''}`,
            false,
            ['Abrir pasta', () => nativo.mostrar(r.caminho)],
          );
        }
      }
    } catch (e) {
      console.error(e);
      dlg.oncancel = null;
      dlg.close();
      avisar('Não consegui gravar o vídeo: ' + e.message + conselho(m, '. Tente um tamanho menor.'), true);
    }
    depois();
  };
  const salvar = async () => {
    if (mp4()) return filme();
    dlg.close();
    ocupar(true);
    await new Promise(r => setTimeout(r, 40));
    try {
      const s = await gerar(m, doc, camadas, op, tempo.agora?.() || 0, tempo.dur);
      ocupar(false);
      const r = await nativo.salvar({ nome: doc.nome + '-reticula', ...s });
      if (r) {
        feito();
        avisar(`Salvo: ${s.w} × ${s.h}, ${kb(r.bytes)}.`, false, ['Abrir pasta', () => nativo.mostrar(r.caminho)]);
      }
    } catch (e) {
      console.error(e);
      avisar('Não consegui exportar: ' + e.message + conselho(m, '. Tente um tamanho menor ou outra pasta.'), true);
    }
    ocupar(false);
    depois();
  };
  monta();
  dlg.showModal();
}
