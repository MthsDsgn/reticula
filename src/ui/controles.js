import { guardarImagem, imagem } from '../motor/imagens.js';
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
    const l = el('div', { className: 'paradas' }),
      monta = () => {
        l.replaceChildren(
          ...g.map((c, i) => {
            const x = el('input', { type: 'color', value: c, ariaLabel: `Cor ${i + 1}` });
            x.oninput = () => {
              g[i] = x.value;
              muda([...g], false);
            };
            x.onchange = () => muda([...g], true);
            return x;
          }),
          el(
            'button',
            {
              title: 'Remover última cor',
              ariaLabel: 'Remover última cor',
              disabled: g.length <= 2,
              onclick: () => {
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
              disabled: g.length >= 8,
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
    return el(
      'div',
      { className: 'par' },
      el('div', { className: 'nome' }, p.n),
      l,
      el(
        'div',
        { className: 'rampas' },
        ...(p.modelos || []).map(([n, c]) =>
          el('button', {
            title: n,
            ariaLabel: n,
            style: `background:linear-gradient(90deg,${c.join()})`,
            onclick: () => {
              g = [...c];
              monta();
              muda([...g], true);
            },
          }),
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
