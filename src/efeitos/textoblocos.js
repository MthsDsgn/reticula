// A imagem (ou o texto) é fatiada em células. Cada célula pode mostrar o próprio pedaço, uma cópia inteira
// do texto ou algo entre os dois. Com células largas vira mosaico de letras; com colunas finas, persiana.
import { faixa, opcoes, chave, semente, grupo, fase, oculto } from '../motor/contexto.js';
import { paramsTexto, paramsCor, mascara, letraMexe, FUNDO } from './textobase.js';
const GLSL =
  FUNDO +
  `
  uniform sampler2D M;
  uniform vec4 caixa;   // onde está o conteúdo: canto e tamanho, de 0 a 1
  uniform vec2 N;       // colunas e linhas naquele instante (pode ser fracionado)
  uniform vec2 copia;   // 0 = o próprio pedaço, 1 = o conteúdo inteiro
  uniform float f1, f2;
  // linhas mais altas no centro e mais finas nas pontas, sem buracos
  float curva(float y) { float s=(y-.5)*2.; return .5+sign(s)*pow(abs(s),1.+p_barril*1.6)*.5; }
  float volta(float y) { float s=(y-.5)*2.; return .5+sign(s)*pow(abs(s),1./(1.+p_barril*1.6))*.5; }
  void main() {
    vec2 u=uv;
    float col=floor((u.x-.5)*N.x+.5);
    u.y+=p_balanco*.06*sin(col*p_freq*.5+f2*TAU)*(.35+abs(u.y-.5)*1.6);
    float y=curva(clamp(u.y,0.,1.));
    vec2 q=vec2((u.x-.5)*N.x+.5,(y-.5)*N.y+.5), id=floor(q), l=q-id;
    // centro e tamanho da célula no espaço da imagem
    vec2 cc=(id)/N+.5, cs=1./N;
    float y0=(id.y-.5)/N.y+.5, y1=(id.y+.5)/N.y+.5;
    y0=volta(clamp(y0,0.,1.)); y1=volta(clamp(y1,0.,1.));
    cc.y=(y0+y1)*.5; cs.y=y1-y0;
    l.y=clamp((u.y-y0)/max(cs.y,1e-4),0.,1.);
    vec2 meio=caixa.xy+caixa.zw*.5;
    vec2 centro=mix(cc,meio,copia), tam=mix(cs,caixa.zw*(1.+p_folga/100.),copia);
    // estreitamento das linhas de fora
    float fora=abs(cc.y-.5)*2., estreita=1.-p_afina/100.*fora*fora;
    // deslocamento em degraus: cada coluna (ou linha) anda um tanto inteiro
    float k=p_eixo<.5?id.x:id.y, outro=p_eixo<.5?u.y*6.:u.x*6.;
    float on=sin(k*p_freq+f1*TAU+outro*p_torce*.5);
    on+=(h11(k*1.37+p_semente*7.)-.5)*2.*p_acaso/100.*(1.-.25*sin(f1*TAU+k));
    float d=floor(on*5.+.5)/5.*p_desl/100.*.35;
    vec2 des=p_sentido<.5?vec2(d,0.):vec2(0.,d);
    // as pontas se soltam: quanto mais longe do centro, maior o salto
    float ponta=smoothstep(.25,.5,abs(u.x-.5));
    des.x+=(h21(vec2(id.x,id.y+p_semente*3.))-.5)*ponta*p_ponta/100.*.5;
    vec2 s=centro+(l-.5)*tam;
    s.x=(s.x-meio.x)/max(estreita,.05)+meio.x;
    s+=des;
    if(p_repete>.5) s=caixa.xy+fract((s-caixa.xy)/caixa.zw)*caixa.zw;
    vec2 esc=tam/max(cs,vec2(1e-4)); esc.x/=max(estreita,.05);
    // células achatadas comprimem mais em um sentido: soma amostras só nele, para o outro continuar nítido
    vec2 pix=esc;
    bool deita=pix.x>pix.y;
    float maior=max(pix.x,pix.y), lod=log2(max(max(maior/8.,min(pix.x,pix.y)),1.));
    vec2 anda=(deita?vec2(maior/R.x,0.):vec2(0.,maior/R.y))/8.;
    // o balanço empurra as faixas da borda para fora: ali só aparece o fundo
    bool dentro=u.y>=0.&&u.y<1.&&all(greaterThanEqual(s,vec2(0.)))&&all(lessThanEqual(s,vec2(1.)));
    // vão entre as células
    vec2 b=(.5-abs(l-.5))*vec2(R.x/N.x,cs.y*R.y)-p_vao*U*.5;
    float vao=p_vao>0.?clamp(min(b.x,b.y)+.5,0.,1.):1.;
    if(p_alvo>.5) {
      vec4 c=vec4(0.);
      if(dentro) for(int i=0;i<8;i++) c+=SL(s+anda*(float(i)-3.5),lod)/8.;
      o=sobreFundo(c.rgb,c.a*vao);
      return;
    }
    float a=0.;
    if(dentro) for(int i=0;i<8;i++) a+=textureLod(M,s+anda*(float(i)-3.5),lod).r/8.;
    o=sobreFundo(p_cor,a*vao);
  }
`;
const sobe = (a, b, x) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
const ABRE = p => p.anim === 'Abrir e fechar',
  ONDA = p => p.anim === 'Onda' || p.anim === 'Persiana';
export default {
  id: 'textoblocos',
  nome: 'Texto em blocos',
  ref: 'tipografia cinética mosaico fatias persiana',
  cat: 'Texto',
  desc: 'Fatia as letras em colunas, linhas ou células que mostram cópias do texto. Funciona também com a imagem.',
  params: [
    ...paramsTexto({ txt: 'BATCH' }),
    grupo('Células'),
    faixa('cols', 'Colunas', 1, 160, 1, 14),
    faixa('lins', 'Linhas', 1, 160, 1, 14),
    faixa('copiaX', 'Repetir na horizontal', 0, 100, 1, 100, '%'),
    faixa('copiaY', 'Repetir na vertical', 0, 100, 1, 100, '%'),
    faixa('folga', 'Folga em volta da cópia', 0, 100, 1, 12, '%', p => p.copiaX > 0 || p.copiaY > 0),
    faixa('barril', 'Centro maior', 0, 1, 0.01, 0, '', p => p.lins > 1),
    faixa('afina', 'Estreitar em cima e embaixo', 0, 90, 1, 0, '%', p => p.lins > 1),
    faixa('vao', 'Vão entre células', 0, 20, 0.5, 0),
    grupo('Deslocamento'),
    faixa('desl', 'Deslocar fatias', 0, 100, 1, 0, '%'),
    opcoes('eixo', 'Fatias', ['Colunas', 'Linhas'], 'Colunas', p => p.desl > 0),
    opcoes('sentido', 'Direção', ['Horizontal', 'Vertical'], 'Horizontal', p => p.desl > 0),
    faixa('freq', 'Ondas', 0.02, 2, 0.01, 0.2, '', p => p.desl > 0 || p.balanco > 0),
    faixa('torce', 'Torcer', 0, 4, 0.1, 0, '', p => p.desl > 0),
    faixa('acaso', 'Acaso', 0, 100, 1, 0, '%', p => p.desl > 0),
    faixa('ponta', 'Soltar as pontas', 0, 100, 1, 0, '%'),
    faixa('balanco', 'Balanço', 0, 1, 0.01, 0),
    chave('repete', 'Repetir o que sai do quadro', false),
    semente('semente', 'Semente', 1, p => p.ponta > 0 || (p.desl > 0 && p.acaso > 0)),
    ...paramsCor({}),
    grupo('Animação'),
    opcoes('anim', 'Movimento', ['Nenhum', 'Onda', 'Abrir e fechar', 'Persiana'], 'Abrir e fechar'),
    faixa('cols2', 'Células no fim', 1, 40, 1, 4, '', ABRE),
    faixa('vel', 'Voltas por segundo', 0.05, 2, 0.05, 0.2, '', p => p.anim !== 'Nenhum'),
    oculto('volta', 0),
  ],
  modelos: [
    ['Olho de mosca', { txt: 'G', cols: 34, lins: 34, copiaX: 45, copiaY: 45, anim: 'Abrir e fechar', cols2: 3, vel: 0.2, folga: 8 }],
    [
      'Fatias',
      {
        anim: 'Onda',
        txt: 'g',
        tam: 92,
        cols: 72,
        lins: 1,
        copiaX: 0,
        copiaY: 0,
        desl: 34,
        freq: 0.2,
        torce: 0.8,
        fonte: 'Aspekta',
        peso: 800,
        vel: 0.1,
      },
    ],
    [
      'Barril',
      {
        anim: 'Onda',
        txt: 'BATCH',
        tam: 90,
        cols: 64,
        lins: 9,
        copiaX: 0,
        copiaY: 100,
        folga: 10,
        barril: 0.55,
        afina: 46,
        ponta: 46,
        balanco: 0.4,
        freq: 0.14,
        cor: '#0c0c0c',
        fundo: '#d4d4cc',
        vel: 0.15,
      },
    ],
    ['Persiana', { txt: 'ABRIR', cols: 24, lins: 1, copiaX: 0, copiaY: 0, anim: 'Persiana', fonte: 'Anton', fundo: '#e4371b' }],
    [
      'Azulejo',
      {
        anim: 'Onda',
        txt: 'oi',
        cols: 6,
        lins: 6,
        fonte: 'Unbounded',
        peso: 900,
        fundo: '#1d2bff',
        desl: 40,
        eixo: 'Linhas',
        freq: 1.57,
        repete: true,
      },
    ],
    ['Foto fatiada', { anim: 'Onda', alvo: 'Imagem', cols: 40, lins: 1, copiaX: 0, copiaY: 0, desl: 45, freq: 0.22 }],
    ['Foto em cópias', { anim: 'Onda', alvo: 'Imagem', cols: 9, lins: 9, copiaX: 70, copiaY: 70, folga: 0 }],
  ],
  mexe: p => ABRE(p) || p.anim === 'Persiana' || (p.anim === 'Onda' && (p.desl > 0 || p.balanco > 0)) || letraMexe(p),
  anima: (p, t, o) => ({ volta: p.anim === 'Nenhum' ? 0 : fase(p.vel, t, o) }),
  render(ctx) {
    const { p } = ctx,
      img = p.alvo === 'Imagem',
      g = img ? null : mascara(ctx),
      v = ((p.volta % 1) + 1) % 1;
    let N = [p.cols, p.lins],
      copia = [p.copiaX / 100, p.copiaY / 100];
    if (ABRE(p)) {
      // muitas células → cada uma abre até mostrar o texto inteiro → poucas células → o texto inteiro, uma vez só
      const z = v < 0.72 ? sobe(0, 0.72, v) : 1 - sobe(0.72, 1, v),
        mistura = (a, b) => Math.exp(Math.log(a) * (1 - z) + Math.log(Math.min(a, b)) * z),
        abre = k => k + (1 - k) * sobe(0, 0.32, v) - sobe(0.4, 0.7, v) + k * sobe(0.72, 1, v);
      N = N.map(n => mistura(n, p.cols2));
      copia = copia.map(k => Math.min(1, Math.max(0, abre(k))));
    }
    if (p.anim === 'Persiana') {
      const k = 0.5 - 0.5 * Math.cos(v * Math.PI * 2);
      copia = [copia[0] + (1 - copia[0]) * k * 0.4, copia[1]];
    }
    if (img) ctx.mips();
    const w = ONDA(p) ? p.volta : 0;
    return ctx.passe(GLSL, { M: img ? ctx.src : g.t, caixa: img ? [0, 0, 1, 1] : g.caixa, N, copia, f1: w, f2: w });
  },
};
