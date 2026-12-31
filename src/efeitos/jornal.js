import { faixa, opcoes, chave, cor, semente, texto, grupo } from '../motor/contexto.js';
const FRASES = [
  'A banda ensaiou no coreto até o sol baixar.',
  'O padeiro abriu as portas antes das cinco.',
  'Na biblioteca, uma goteira virou assunto da semana.',
  'O ônibus das sete passou cheio de violões.',
  'Dona Lúcia guarda recortes desde a primeira edição.',
  'O relógio da matriz voltou a funcionar depois de nove anos.',
  'As crianças pintaram o muro com tinta de terra.',
  'Ninguém soube explicar o cheiro de café na rua de cima.',
  'A feira cresceu e agora ocupa três quarteirões.',
  'O fotógrafo revelou doze rolos esquecidos numa gaveta.',
  'Choveu pouco, mas o rio subiu dois palmos.',
  'O teatro reabre no sábado com entrada livre.',
  'Um gato dorme todas as tardes na vitrine da alfaiataria.',
  'A oficina recuperou uma prensa que estava parada.',
  'O time da vila treinou debaixo de neblina.',
  'Os vizinhos dividiram a conta e consertaram a ponte.',
  'A professora trocou o quadro por uma parede de giz.',
  'O carteiro conhece cada cachorro pelo nome.',
  'Há uma fila para ver a exposição de cartazes.',
  'O mercado guardou as caixas de madeira para o festival.',
  'A luz faltou, e a praça virou sala de histórias.',
  'O desenho da calçada segue o traçado antigo.',
  'Quem chega cedo encontra lugar perto da janela.',
  'A costureira guardou os moldes em ordem de cor.',
];
const IDIOMAS = {
  Português: {
    f: FRASES,
    t: ['Gazeta da Ladeira', 'Folha do Cais', 'O Tipógrafo', 'Diário da Serra', 'A Voz do Largo', 'Tribuna do Vale'],
    d: ['muda a cidade', 'ganha as ruas', 'em nova fase', 'vira assunto', 'abre caminhos', 'chega à praça', 'por dentro'],
    a: ['Projeto', 'Hoje:', 'O caso', 'Entrevista:', ''],
    e: 'Edição',
    p: 'Página',
  },
  Inglês: {
    f: [
      'The bakery on the hill opened an hour early.',
      'Rain kept the ferries at the dock until noon.',
      'A lost ledger turned up behind the old press.',
      'Neighbours painted the footbridge over two weekends.',
      'The night shift found the clock running backwards.',
      'Every stall sold out before the band arrived.',
      'Her maps of the harbour hang in the reading room.',
      'The orchard gave more pears than anyone could carry.',
      'A film crew borrowed the tram for one afternoon.',
      'Letters from the lighthouse are now on display.',
      'The choir moved outdoors when the lights failed.',
      'Two sisters keep the last typewriter shop in town.',
    ],
    t: ['The Hill Courier', 'Harbour Ledger', 'The Evening Press', 'Valley Record'],
    d: ['takes the town', 'moves ahead', 'behind the scenes', 'makes its mark', 'opens doors'],
    a: ['Today:', 'Inside', 'Why', 'The story of', ''],
    e: 'Issue',
    p: 'Page',
  },
  Espanhol: {
    f: [
      'La imprenta volvió a trabajar después del verano.',
      'El tranvía pasó vacío y con las ventanas abiertas.',
      'Nadie recuerda quién plantó los naranjos de la plaza.',
      'Los músicos ensayaron en la azotea del mercado.',
      'La lluvia borró los carteles de la avenida.',
      'Una vecina guarda las llaves de tres museos.',
      'El faro se encendió antes de la hora prevista.',
      'Los niños contaron cuarenta cometas en la playa.',
      'El zapatero cerró temprano para ver el eclipse.',
      'La biblioteca presta paraguas en los días grises.',
    ],
    t: ['El Correo del Puerto', 'La Hoja Mayor', 'Diario del Valle', 'El Tipógrafo'],
    d: ['cambia la ciudad', 'sale a la calle', 'por dentro', 'da que hablar'],
    a: ['Hoy:', 'Proyecto', 'El caso', ''],
    e: 'Número',
    p: 'Página',
  },
  Francês: {
    f: [
      'Le marché a rouvert sous une pluie fine.',
      "L'horloge de la gare avance de trois minutes.",
      'Les cerfs-volants ont gagné la plage dès midi.',
      'Un carnet oublié raconte la vie du quartier.',
      'La troupe répète dans une ancienne filature.',
      'Le boulanger offre le pain du soir aux voisins.',
      'On a repeint le pont en bleu, puis en vert.',
      'La dernière séance a fait salle comble.',
      'Les lettres du phare sortent enfin des tiroirs.',
      'Un chat garde la porte de la librairie.',
    ],
    t: ['Le Courrier du Port', "L'Écho de la Colline", 'La Feuille du Soir'],
    d: ['change la ville', 'fait parler', 'en coulisses', 'ouvre la voie'],
    a: ["Aujourd'hui :", 'Projet', "L'affaire", ''],
    e: 'Numéro',
    p: 'Page',
  },
  Italiano: {
    f: [
      'Il mercato ha riaperto sotto una pioggia sottile.',
      'La banda prova ancora nel vecchio cortile.',
      'Qualcuno ha lasciato cento libri sulle panchine.',
      'Il traghetto delle sette è partito in ritardo.',
      'La sarta conserva i modelli in ordine di colore.',
      'Un orologio fermo da anni ha ripreso a battere.',
      'I ragazzi hanno dipinto il muro con la terra.',
      'Il fotografo ha ritrovato dodici rullini.',
      'La luce è mancata e la piazza ha cantato.',
      'Il faro si accende prima del tramonto.',
    ],
    t: ['Il Corriere del Molo', 'La Gazzetta del Colle', 'Il Foglio di Sera'],
    d: ['cambia la città', 'fa notizia', 'dietro le quinte', 'apre la strada'],
    a: ['Oggi:', 'Progetto', 'Il caso', ''],
    e: 'Numero',
    p: 'Pagina',
  },
};
const SER = ['Georgia', '"Times New Roman"', '"Palatino Linotype"', '"Book Antiqua"', 'Cambria'],
  SAN = ['Arial', '"Arial Narrow"', '"Franklin Gothic Medium"', 'Verdana', '"Segoe UI"'];
const rng = s => () => {
  s |= 0;
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
/** Diagrama uma página inteira em torno da palavra-chave. Devolve a caixa da palavra (uv). */
function pagina(x, W, H, p) {
  const I = IDIOMAS[p.idioma] || IDIOMAS['Português'],
    r = rng(p.corte * 9973 + p.semente * 131),
    es = v => v[(r() * v.length) | 0],
    mi = Math.min(W, H),
    al = p.aleatorio;
  const lay = p.layout === 'Alternar' ? es(['Primeira página', 'Parágrafo', 'Citação']) : p.layout,
    cols = al ? 1 + ((r() * 4) | 0) : p.colunas,
    sans = p.fonteP === 'Alternar' ? r() < 0.4 : p.fonteP === 'Sem serifa',
    fam = `${es(sans ? SAN : SER)}, ${sans ? '"Liberation Sans", sans-serif' : '"Liberation Serif", serif'}`,
    corpo = `${es(SER)}, "Liberation Serif", serif`;
  const palavra = (p.palavra || 'Retícula').trim(),
    ax = (p.ax / 100) * W,
    ay = (p.ay / 100) * H,
    fp = (p.tam / 100) * mi * (lay === 'Parágrafo' ? 0.42 : lay === 'Citação' ? 0.8 : 1),
    peso = r() < 0.55 ? 700 : 400,
    ital = r() < 0.3 ? 'italic ' : '';
  const fk = `${ital}${peso} ${fp}px ${fam}`;
  x.fillStyle = p.papel;
  x.fillRect(0, 0, W, H);
  const inc = ((r() - 0.5) * 2 * p.inclina * Math.PI) / 180;
  x.translate(ax, ay);
  x.rotate(inc);
  x.translate(-ax, -ay);
  x.fillStyle = p.tinta;
  x.textBaseline = 'alphabetic';
  x.font = fk;
  const lw = x.measureText(palavra).width,
    bx = ax - lw / 2,
    by = ay + fp * 0.34;
  const frases = p.frases.trim() ? p.frases.split(/(?<=[.!?])\s+|\n+/).filter(Boolean) : I.f;
  const fluxo = () => {
    let s = [];
    return n => {
      while (s.length < n) s.push(...es(frases).split(' '));
      return s.splice(0, n);
    };
  };
  const coluna = (cx, cy, cw, ch, fs, lh) => {
    x.font = `400 ${fs}px ${corpo}`;
    const pega = fluxo();
    let y = cy + fs,
      l = [],
      resto = null;
    while (y < cy + ch) {
      const w = resto ?? pega(1)[0];
      resto = null;
      const t = [...l, w].join(' ');
      if (x.measureText(t).width > cw && l.length) {
        const tot = l.reduce((a, q) => a + x.measureText(q).width, 0),
          g = (cw - tot) / Math.max(1, l.length - 1);
        let X = cx;
        if (l.length > 2 && g < fs)
          for (const q of l) {
            x.fillText(q, X, y);
            X += x.measureText(q).width + g;
          }
        else x.fillText(l.join(' '), cx, y);
        l = [];
        resto = w;
        y += lh;
      } else l.push(w);
    }
  };
  const L0 = -W * 0.12,
    L1 = W * 1.12,
    topo = by - fp * 1.25,
    base = by + fp * 0.55,
    bloco = (y0, y1) => {
      const G = mi * 0.03,
        larg = (L1 - L0 - G * (cols + 1)) / Math.max(1, cols),
        fs = mi * 0.0225 * (cols > 3 ? 0.82 : cols < 2 ? 1.3 : 1);
      for (let c = 0; c < cols + 0; c++) {
        const X = L0 + G + c * (larg + G);
        coluna(X, y0, larg, y1 - y0, fs, fs * 1.34);
        if (c) {
          x.globalAlpha = 0.35;
          x.fillRect(X - G / 2, y0, Math.max(1, mi * 0.0012), y1 - y0);
          x.globalAlpha = 1;
        }
      }
    };
  const comp = es(I.d),
    antes = es(I.a);
  if (lay === 'Parágrafo') {
    const fs = fp,
      lh = fs * 1.42;
    x.font = `400 ${fs}px ${corpo}`;
    const pega = fluxo();
    const linha = (y, xi, dir) => {
      let X = xi;
      if (dir > 0)
        while (X < L1) {
          const w = pega(1)[0];
          x.fillText(w, X, y);
          X += x.measureText(w + ' ').width;
        }
      else
        while (X > L0) {
          const w = pega(1)[0],
            q = x.measureText(w + ' ').width;
          X -= q;
          x.fillText(w, X, y);
        }
    };
    linha(by, bx + lw + fs * 0.28, 1);
    linha(by, bx, -1);
    for (let k = 1; by - k * lh > -H * 0.2; k++) linha(by - k * lh, L0 - r() * fs * 3, 1);
    for (let k = 1; by + k * lh < H * 1.25; k++) linha(by + k * lh, L0 - r() * fs * 3, 1);
  } else {
    const T = es(I.t),
      ft = mi * 0.085;
    if (lay === 'Primeira página') {
      const yT = topo - mi * 0.24;
      bloco(yT + mi * 0.05, topo - mi * 0.01);
      x.fillRect(L0, yT + mi * 0.018, L1 - L0, mi * 0.004);
      x.fillRect(L0, yT + mi * 0.026, L1 - L0, mi * 0.0012);
      x.font = `700 ${ft}px ${corpo}`;
      x.textAlign = 'center';
      x.fillText(T, W / 2, yT);
      x.textAlign = 'left';
      x.font = `400 ${mi * 0.018}px ${corpo}`;
      x.fillText(`${I.e} ${100 + ((r() * 900) | 0)}`, W * 0.06, yT - ft * 1.05);
      x.fillText(`${I.p} ${1 + ((r() * 24) | 0)}`, W * 0.86, yT - ft * 1.05);
      if (yT - ft * 1.4 > 0) bloco(-H * 0.1, yT - ft * 1.5);
    } else {
      bloco(-H * 0.1, topo - mi * 0.05);
      x.fillRect(L0, topo - mi * 0.025, L1 - L0, mi * 0.003);
      x.fillRect(L0, base + mi * 0.03, L1 - L0, mi * 0.003);
    }
    x.font = fk;
    x.fillText(comp, bx + lw + fp * 0.28, by);
    if (antes) {
      x.textAlign = 'right';
      x.fillText(antes, bx - fp * 0.28, by);
      x.textAlign = 'left';
    }
    bloco(base + mi * (lay === 'Citação' ? 0.06 : 0.03), H * 1.15);
  }
  if (lay === 'Parágrafo') {
    x.fillStyle = p.papel;
    x.fillRect(bx - fp * 0.08, by - fp * 0.95, lw + fp * 0.16, fp * 1.28);
  }
  if (p.destaque === 'Marca-texto') {
    x.fillStyle = p.marca;
    x.beginPath();
    const j = () => (r() - 0.5) * fp * 0.06;
    x.moveTo(bx - fp * 0.1 + j(), by - fp * 0.92 + j());
    x.lineTo(bx + lw + fp * 0.1 + j(), by - fp * 0.92 + j());
    x.lineTo(bx + lw + fp * 0.1 + j(), by + fp * 0.3 + j());
    x.lineTo(bx - fp * 0.1 + j(), by + fp * 0.3 + j());
    x.fill();
  } else if (p.destaque === 'Sublinhado') {
    x.fillStyle = p.marca;
    x.fillRect(bx, by + fp * 0.1, lw, fp * 0.09);
  }
  x.fillStyle = p.corP;
  x.font = fk;
  x.fillText(palavra, bx, by);
  return { c: [ax / W, (by - fp * 0.33) / H], t: [lw / 2 / W, (fp * 0.6) / H], exp: 1 + (((r() - 0.5) * p.brilhoV) / 100) * 0.22 };
}
export default {
  id: 'jornal',
  nome: 'Recorte de jornal',
  ref: 'Matchcut',
  cat: 'Gráfico',
  desc: 'Diagrama uma página de jornal com a sua palavra em destaque. Gera a página inteira, então cobre a imagem de baixo.',
  gerador: true,
  params: [
    texto('palavra', 'Palavra em destaque', 'Retícula'),
    opcoes('idioma', 'Idioma do jornal', Object.keys(IDIOMAS), 'Português'),
    semente('corte', 'Corte (varia o layout)', 1),
    semente('semente', 'Semente', 1),
    texto('frases', 'Seus parágrafos (opcional)', '', null, true),
    grupo('Diagramação'),
    opcoes('layout', 'Layout', ['Alternar', 'Primeira página', 'Parágrafo', 'Citação'], 'Primeira página'),
    chave('aleatorio', 'Variar colunas', false),
    faixa('colunas', 'Colunas', 1, 5, 1, 3, '', p => !p.aleatorio),
    opcoes('fonteP', 'Fonte da palavra', ['Alternar', 'Com serifa', 'Sem serifa'], 'Com serifa'),
    faixa('tam', 'Tamanho da palavra', 5, 30, 0.5, 14, '%'),
    faixa('ax', 'Posição horizontal', 10, 90, 1, 50, '%'),
    faixa('ay', 'Posição vertical', 15, 85, 1, 52, '%'),
    faixa('inclina', 'Inclinação máxima', 0, 12, 0.5, 3, '°'),
    grupo('Papel e tinta'),
    opcoes('destaque', 'Destaque', ['Marca-texto', 'Sublinhado', 'Nenhum'], 'Marca-texto'),
    faixa('grao', 'Grão do papel', 0, 100, 1, 35),
    faixa('brilhoV', 'Variação de brilho', 0, 100, 1, 45, '%'),
    faixa('borda', 'Desfoque das bordas', 0, 100, 1, 45, '%'),
    cor('papel', 'Papel', '#eee9dc'),
    cor('tinta', 'Texto', '#262421'),
    cor('corP', 'Palavra', '#262421'),
    cor('marca', 'Marcador', '#ffc946', p => p.destaque !== 'Nenhum'),
    grupo('Animação'),
    faixa('cortes', 'Número de cortes', 2, 48, 1, 30),
    faixa('ms', 'Tempo por corte', 50, 300, 10, 100, ' ms'),
  ],
  anima: (v, t) => {
    const n = Math.floor((t * 1000) / v.ms) % v.cortes;
    return { corte: v.corte + n, layout: n ? 'Alternar' : v.layout, fonteP: n ? 'Alternar' : v.fonteP, aleatorio: v.aleatorio || n > 0 };
  },
  alca: { x: 'ax', y: 'ay', de: v => v / 100, para: v => v * 100 },
  modelos: [
    ['Manchete', {}],
    ['Corte de documentário', { layout: 'Alternar', fonteP: 'Alternar', aleatorio: true, borda: 60 }],
    ['Citação', { layout: 'Citação', tam: 13, colunas: 2 }],
    ['No texto', { layout: 'Parágrafo', tam: 18, borda: 70 }],
    ['Azul', { papel: '#e3e8ea', marca: '#7ec8ff' }],
  ],
  render(ctx) {
    let q;
    const t = ctx.desenhar((x, W, H) => {
        q = pagina(x, W, H, ctx.p);
      }),
      s = (ctx.p.borda / 100) * 9 * ctx.u,
      b1 = ctx.desfocar(t, s * 0.4),
      b2 = ctx.desfocar(t, s),
      b3 = ctx.desfocar(t, s * 2.1);
    return ctx.passe(
      `
        uniform sampler2D A,B,D;
        uniform vec2 c,t;
        uniform float ex;
        void main() {
          vec2 d=max(abs(uv-c)-t,0.)*R/min(R.x,R.y);
          float k=smoothstep(.02,.52,length(d*vec2(.8,1.1)))*3.*step(.5,p_borda);
          vec3 a=texture(T,uv).rgb;
          vec3 r=k<1.?mix(a,texture(A,uv).rgb,k):k<2.?mix(texture(A,uv).rgb,texture(B,uv).rgb,k-1.):mix(texture(B,uv).rgb,texture(D,uv).rgb,min(k-2.,1.));
          vec2 p=uv*R/U;
          float g=(fbm(p*.55)-.5)*.18+(vnoise(p*1.3)-.5)*.1;
          float pt=smoothstep(.988,1.,vnoise(p*.7+90.))*.35;
          r*=1.+g*p_grao/100.;
          r-=pt*p_grao/100.;
          r*=ex;
          o=vec4(clamp(r,0.,1.),1.);
        }
      `,
      { T: t, A: b1, B: b2, D: b3, c: q.c, t: q.t, ex: q.exp },
    );
  },
};
