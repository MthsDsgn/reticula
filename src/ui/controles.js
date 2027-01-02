import { guardarImagem, imagem } from '../motor/imagens.js';
import { lerPaleta } from '../efeitos/paletas.js';
export function el(t, p = {}, ...f) {
  const e = document.createElement(t);
  for (const [k, v] of Object.entries(p)) {
    if (k === 'style') e.style.cssText = v;
    else e[k] = v;
  }
  e.append(...f.filter(x => x != null));
  return e;
}
export const enfeitar = i => i.style.setProperty('--p', ((i.value - i.min) / (i.max - i.min)) * 100 + '%');
const casas = p => (String(p).split('.')[1] || '').length,
  fmt = (v, p) => Number(v).toFixed(casas(p)).replace('.', ',');
/** Cria o controle visual de um parâmetro. muda(valor, final) — final=false enquanto arrasta. */
export function controle(p, v, muda) {
  if (p.t === 'faixa') {
    const id = 'c' + Math.random().toString(36).slice(2),
      r = el('input', { type: 'range', id, min: p.min, max: p.max, step: p.passo, value: v }),
      n = el('input', { type: 'text', className: 'num', ariaLabel: p.n }),
      mostra = () => {
        n.value = fmt(r.value, p.passo) + (p.un || '');
        enfeitar(r);
      };
    mostra();
    r.oninput = () => {
      mostra();
      muda(+r.value, false);
    };
    r.onchange = () => muda(+r.value, true);
    r.ondblclick = () => {
      r.value = p.d;
      mostra();
      muda(p.d, true);
    };
    n.onfocus = () => {
      n.value = fmt(r.value, p.passo);
      n.select();
    };
    n.onblur = mostra;
    n.onkeydown = e => {
      if (e.key === 'Enter') {
        const x = parseFloat(n.value.replace(',', '.'));
        if (!isNaN(x)) {
          r.value = x;
          muda(+r.value, true);
        }
        n.blur();
      } else if (e.key === 'Escape') n.blur();
    };
    const d = el(
      'div',
      { className: 'par' },
      el('label', { htmlFor: id, title: 'Clique duas vezes na barra para voltar ao padrão' }, p.n, n),
      r,
    );
    if (p.sorteio) {
      r.style.width = 'calc(100% - 76px)';
      r.style.display = 'inline-block';
      d.append(
        el(
          'button',
          {
            style: 'height:24px;margin-left:8px;padding:0 9px;vertical-align:top',
            onclick: () => {
              r.value = p.min + Math.floor(Math.random() * (p.max - p.min + 1));
              mostra();
              muda(+r.value, true);
            },
          },
          'Sortear',
        ),
      );
    }
    return d;
  }
  if (p.t === 'op' && p.op.length > 14) {
    const s = el('select', { ariaLabel: p.n, onchange: () => muda(s.value, true) }),
      item = ([k, nome]) => el('option', { value: k, selected: k === v }, nome),
      pula = d => {
        s.selectedIndex = (s.selectedIndex + d + s.options.length) % s.options.length;
        muda(s.value, true);
      },
      seta = (d, n, c) =>
        el('button', {
          className: 'seta',
          title: n,
          ariaLabel: n,
          innerHTML: `<svg viewBox="0 0 16 16"><path d="${c}"/></svg>`,
          onclick: () => pula(d),
        });
    if (p.familias)
      for (const [f, itens] of Object.entries(p.familias))
        s.append(el('optgroup', { label: f }, ...p.op.filter(q => q[0] in itens).map(item)));
    else s.append(...p.op.map(item));
    return el(
      'div',
      { className: 'par' },
      el('div', { className: 'nome' }, p.n),
      el('div', { className: 'escolha' }, s, seta(-1, 'Anterior', 'm10 4-4 4 4 4'), seta(1, 'Próximo', 'm6 4 4 4-4 4')),
    );
  }
  if (p.t === 'op') {
    const c = el('div', { className: 'chips', role: 'group', ariaLabel: p.n });
    for (const [k, nome] of p.op)
      c.append(
        el(
          'button',
          {
            ariaPressed: String(k === v),
            onclick: e => {
              c.querySelectorAll('button').forEach(b => (b.ariaPressed = 'false'));
              e.currentTarget.ariaPressed = 'true';
              muda(k, true);
            },
          },
          nome,
        ),
      );
    return el('div', { className: 'par' }, el('div', { className: 'nome' }, p.n), c);
  }
  if (p.t === 'chave') {
    const i = el('input', { type: 'checkbox', checked: !!v, onchange: () => muda(i.checked, true) });
    return el('label', { className: 'chave' }, p.n, i);
  }
  if (p.t === 'cor') {
    const c = el('input', { type: 'color', value: v, ariaLabel: p.n }),
      t = el('input', { type: 'text', value: v, maxLength: 7, spellcheck: false, ariaLabel: p.n + ' em hexadecimal' });
    c.oninput = () => {
      t.value = c.value;
      muda(c.value, false);
    };
    c.onchange = () => muda(c.value, true);
    t.onchange = () => {
      let h = t.value.trim();
      if (!h.startsWith('#')) h = '#' + h;
      if (/^#[0-9a-f]{3}$/i.test(h)) h = '#' + [...h.slice(1)].map(x => x + x).join('');
      if (/^#[0-9a-f]{6}$/i.test(h)) {
        c.value = t.value = h.toLowerCase();
        muda(c.value, true);
      } else t.value = c.value;
    };
    const g =
      p.pegar &&
      el('button', {
        className: 'pegar',
        title: 'Escolher a cor na imagem',
        ariaLabel: 'Escolher a cor na imagem',
        innerHTML:
          '<svg viewBox="0 0 16 16"><path d="m9 4 3 3M8 5l3 3-6 6H2v-3zM10 3l1-1a1.400 1.400 0 0 1 2 0l1 1a1.400 1.400 0 0 1 0 2l-1 1z"/></svg>',
        onclick: () =>
          window.dispatchEvent(
            new CustomEvent('pegar-cor', {
              detail: h => {
                c.value = t.value = h;
                muda(h, true);
              },
            }),
          ),
      });
    return el('div', { className: 'cor' }, p.n, el('div', {}, g || null, t, c));
  }
  if (p.t === 'grad') {
    let g = [...v];
    const max = p.max || 8,
      presas = new Set(),
      l = el('div', { className: 'paradas' + (p.paleta ? ' muitas' : '') }),
      usa = (c, fim = true) => {
        g = [...c].slice(0, max);
        presas.clear();
        monta();
        muda([...g], fim);
      },
      monta = () => {
        l.replaceChildren(
          ...g.map((c, i) => {
            const x = el('input', {
              type: 'color',
              value: c,
              ariaLabel: `Cor ${i + 1}${presas.has(i) ? ', travada' : ''}`,
              className: presas.has(i) ? 'presa' : '',
              title: p.paleta ? `${c}. Botão direito: travar no sorteio` : c,
            });
            x.oninput = () => {
              g[i] = x.value;
              muda([...g], false);
            };
            x.onchange = () => muda([...g], true);
            if (p.paleta)
              x.oncontextmenu = e => {
                e.preventDefault();
                presas.has(i) ? presas.delete(i) : presas.add(i);
                monta();
              };
            return x;
          }),
          el(
            'button',
            {
              title: 'Remover última cor',
              ariaLabel: 'Remover última cor',
              disabled: g.length <= 2,
              onclick: () => {
                presas.delete(g.length - 1);
                g.pop();
                monta();
                muda([...g], true);
              },
            },
            '−',
          ),
          el(
            'button',
            {
              title: 'Adicionar cor',
              ariaLabel: 'Adicionar cor',
              disabled: g.length >= max,
              onclick: () => {
                g.push(g.at(-1));
                monta();
                muda([...g], true);
              },
            },
            '+',
          ),
        );
      };
    monta();
    const aviso = t => window.dispatchEvent(new CustomEvent('aviso', { detail: t })),
      botao = (n, t, f) => el('button', { title: t, onclick: f }, n),
      amostra = c =>
        p.paleta
          ? `linear-gradient(90deg,${c.map((q, i) => `${q} ${(i / c.length) * 100}% ${((i + 1) / c.length) * 100}%`).join()})`
          : `linear-gradient(90deg,${c.join()})`;
    return el(
      'div',
      { className: 'par' },
      el('div', { className: 'nome' }, p.n),
      l,
      p.paleta
        ? el(
            'div',
            { className: 'chips acoesPaleta' },
            botao('Da imagem', 'Montar a paleta com as cores da imagem', () =>
              window.dispatchEvent(new CustomEvent('cores-da-imagem', { detail: { n: g.length, usa } })),
            ),
            botao('Sortear', 'Sortear as cores. As travadas ficam', () => {
              const t = Math.random(),
                passo = [0.02, 0.08, 1 / 3, 0.5, 0.15][Math.floor(Math.random() * 5)];
              g = g.map((c, i) => {
                if (presas.has(i)) return c;
                const q = g.length > 1 ? i / (g.length - 1) : 0,
                  h = ((t + passo * i + Math.random() * 0.04) % 1) * 360,
                  s = 35 + Math.random() * 60,
                  x = el('canvas', { width: 1, height: 1 }).getContext('2d');
                x.fillStyle = `hsl(${h} ${s}% ${6 + q * 86}%)`;
                x.fillRect(0, 0, 1, 1);
                return '#' + [...x.getImageData(0, 0, 1, 1).data.slice(0, 3)].map(z => z.toString(16).padStart(2, '0')).join('');
              });
              monta();
              muda([...g], true);
            }),
            botao('Inverter', 'Inverter a ordem das cores', () => usa([...g].reverse())),
            botao('Importar', 'Abrir uma paleta .hex, .gpl, .pal, .txt ou .json', async () => {
              const r = await nativo.abrirTexto('Importar paleta', ['hex', 'gpl', 'pal', 'txt', 'json']);
              if (!r) return;
              const c = lerPaleta(r.texto);
              if (c.length < 2) return aviso('Não achei cores nesse arquivo.');
              usa(c);
              if (c.length > max) aviso(`A paleta tem ${c.length} cores. Usei as primeiras ${max}.`);
            }),
            botao('Exportar', 'Salvar a paleta em um arquivo .hex', () =>
              nativo.salvar({ nome: 'paleta', ext: 'hex', dados: g.map(c => c.slice(1)).join('\r\n') + '\r\n' }),
            ),
          )
        : null,
      el(
        'div',
        { className: 'rampas' },
        ...(p.modelos || []).map(([n, c]) =>
          el('button', { title: n, ariaLabel: n, style: `background:${amostra(c)}`, onclick: () => usa(c) }),
        ),
      ),
    );
  }
  if (p.t === 'imagem') {
    const d = el('div', { className: 'par foto' }),
      usa = async b => {
        const u = URL.createObjectURL(b),
          i = new Image();
        i.src = u;
        try {
          await i.decode();
        } catch {
          URL.revokeObjectURL(u);
          return window.dispatchEvent(
            new CustomEvent('aviso', { detail: 'Não consegui ler essa segunda foto. Use PNG, JPEG, WebP, BMP, GIF ou AVIF.' }),
          );
        }
        const M = Math.max(i.naturalWidth, i.naturalHeight),
          f = Math.min(1, 4096 / M),
          bm = await createImageBitmap(i, {
            resizeWidth: Math.max(1, Math.round(i.naturalWidth * f)),
            resizeHeight: Math.max(1, Math.round(i.naturalHeight * f)),
            resizeQuality: 'high',
          });
        URL.revokeObjectURL(u);
        v = guardarImagem(bm, b.name || 'foto');
        monta();
        muda(v, true);
      };
    const escolhe = async () => {
      const r = await nativo.abrir();
      if (r) usa(new File([r.dados], r.nome));
    };
    const monta = () => {
      const g = v && imagem(v);
      let mini = null;
      if (g) {
        mini = el('canvas', { width: 104, height: 72 });
        const f = Math.max(104 / g.fonte.width, 72 / g.fonte.height),
          w = g.fonte.width * f,
          h = g.fonte.height * f,
          x = mini.getContext('2d');
        x.imageSmoothingQuality = 'high';
        x.drawImage(g.fonte, (104 - w) / 2, (72 - h) / 2, w, h);
      }
      d.replaceChildren(
        ...[
          el('div', { className: 'nome' }, p.n),
          el(
            'div',
            { className: 'solta' },
            mini,
            el(
              'div',
              {},
              el('button', { onclick: escolhe }, g ? 'Trocar foto' : 'Escolher foto'),
              g
                ? el(
                    'button',
                    {
                      onclick: () => {
                        v = null;
                        monta();
                        muda(null, true);
                      },
                    },
                    'Tirar',
                  )
                : null,
              el('p', { className: 'nota' }, g ? g.nome : 'Ou arraste uma foto até aqui.'),
            ),
          ),
        ].filter(Boolean),
      );
    };
    monta();
    d.usar = usa;
    d.ondragover = e => {
      e.preventDefault();
      e.stopPropagation();
      d.classList.add('sobre');
    };
    d.ondragleave = () => d.classList.remove('sobre');
    d.ondrop = e => {
      e.preventDefault();
      e.stopPropagation();
      d.classList.remove('sobre');
      document.body.classList.remove('arrasta');
      const f = [...e.dataTransfer.files].find(f => f.type.startsWith('image/'));
      f ? usa(f) : window.dispatchEvent(new CustomEvent('aviso', { detail: 'Aqui entra só foto. Solte um PNG, JPEG ou WebP.' }));
    };
    return d;
  }
  if (p.t === 'texto') {
    const i = el(p.longo ? 'textarea' : 'input', { value: v, ariaLabel: p.n, spellcheck: false });
    if (!p.longo) i.type = 'text';
    i.oninput = () => muda(i.value, false);
    i.onchange = () => muda(i.value, true);
    return el('div', { className: 'par' }, el('div', { className: 'nome' }, p.n), i);
  }
}
