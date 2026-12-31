import { faixa, opcoes, semente, grupo, oculto, fase } from '../motor/contexto.js';
import { GRAO, quadro24 } from './pecas.js';
const h = n => {
    n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d);
    n = Math.imul(n ^ (n >>> 12), 0x297a2d39);
    return ((n ^ (n >>> 15)) >>> 0) / 4294967296;
  },
  N = 2048;
// A CPU calcula, linha a linha, de onde o scanner leu a foto: onde a leitura desacelera, a imagem estica.
// O shader só consulta essa tabela. As oscilações usam ciclos inteiros para a animação fechar sem emenda.
export default {
  id: 'scanner',
  nome: 'Scanner arrastado',
  ref: 'Scanography',
  cat: 'Distorção',
  desc: 'Trechos esticados e tortos, como um papel puxado enquanto o scanner ainda lê.',
  params: [
    opcoes('dir', 'Sentido da leitura', ['De cima para baixo', 'Da esquerda para a direita'], 'De cima para baixo'),
    faixa('arrasto', 'Força do puxão', 0, 100, 1, 88, '%'),
    faixa('trechos', 'Quantidade de puxões', 0, 10, 1, 3),
    faixa('tam', 'Tamanho de cada puxão', 1, 30, 0.5, 9, '%'),
    faixa('lado', 'Desvio lateral', 0, 100, 1, 38, '%'),
    faixa('tremor', 'Tremor da mão', 0, 100, 1, 18, '%'),
    faixa('cor', 'Separação de cor', 0, 100, 1, 30, '%'),
    faixa('riscos', 'Riscos no vidro', 0, 12, 1, 4),
    faixa('luz', 'Contraste do scanner', 0.5, 2, 0.01, 1.12, '×'),
    faixa('grao', 'Grão', 0, 100, 1, 18, '%'),
    semente('semente', 'Semente', 7),
    oculto('anda'),
    oculto('quadro'),
    grupo('Animação'),
    faixa('vel', 'Velocidade do puxão', -1, 1, 0.01, 0.15),
  ],
  anima: (v, t, o) => ({ anda: fase(v.vel, t, o), quadro: quadro24(t) }),
  mexe: v => v.vel !== 0 && (v.trechos > 0 || v.lado > 0 || v.tremor > 0),
  modelos: [
    ['Puxão leve', {}],
    ['Derretido', { arrasto: 96, trechos: 6, tam: 16, lado: 70 }],
    ['De lado', { dir: 'Da esquerda para a direita', trechos: 4, tam: 12 }],
    ['Mão tremendo', { tremor: 80, lado: 20, trechos: 1 }],
    ['Rasgo de cor', { cor: 100, arrasto: 92, trechos: 4, lado: 60 }],
  ],
  /** Para cada linha da saída: de que linha da foto ela veio, o desvio lateral e quanto está esticada. */
  leitura(p) {
    const s = p.semente * 101,
      v = new Float64Array(N).fill(1),
      P = [...Array(p.trechos).keys()].map(i => ({
        c: (i + 0.25 + h(s + i * 7) * 0.5) / p.trechos + p.anda,
        w: (p.tam / 100) * (0.55 + h(s + i * 13 + 3) * 0.9) * 0.5,
      }));
    for (let y = 0; y < N; y++)
      for (const q of P) {
        let d = Math.abs((((y / N - q.c) % 1) + 1) % 1);
        d = Math.min(d, 1 - d);
        const g = Math.min(1, Math.exp(-((d / q.w) ** 4)));
        v[y] = Math.min(v[y], 1 - (p.arrasto / 100) * g);
      }
    let tot = 0;
    const o = new Float32Array(N * 2),
      a = [...Array(6).keys()].map(i => ({
        f: 1 + i * (1 + ((h(s + i * 17 + 1) * 1.6) | 0)),
        o: h(s + i * 23),
        n: (i % 2 ? -1 : 1) * (1 + (i % 3)),
        k: 1 / (1 + i * 0.8),
      })),
      t = [...Array(5).keys()].map(i => ({
        f: 23 + i * 19 + ((h(s + i * 5) * 9) | 0),
        o: h(s + i * 29),
        n: 2 + i,
        k: 0.5 + h(s + i * 31) * 0.5,
      })),
      soma = (L, y) => L.reduce((r, q) => r + q.k * Math.sin(2 * Math.PI * (q.f * y + q.o + q.n * p.anda)), 0);
    for (let y = 0; y < N; y++) {
      tot += v[y];
      o[y * 2] = tot;
    }
    for (let y = 0; y < N; y++) {
      const e = 1 - v[y],
        q = y / N;
      o[y * 2] = (o[y * 2] - 0.5) / tot;
      o[y * 2 + 1] = soma(a, q) * p.lado * 0.00028 * (1 + e * 2.2) + soma(t, q) * p.tremor * 0.000028;
    }
    return o;
  },
  render(ctx) {
    const D = ctx.dados(this.leitura(ctx.p), N, 1, 'rg32f');
    return ctx.passe(
      GRAO +
        `
          uniform sampler2D D;
          vec2 lin(float y) {
            float p=clamp(y,0.,1.)*${N}.-.5;
            int i=int(floor(p));
            return mix(texelFetch(D,ivec2(clamp(i,0,${N - 1}),0),0).rg,texelFetch(D,ivec2(clamp(i+1,0,${N - 1}),0),0).rg,fract(p));
          }
          void main() {
            bool V=p_dir<.5;
            float y=V?uv.y:uv.x, x=V?uv.x:uv.y;
            float L=V?R.y:R.x, C=V?R.x:R.y;
            vec2 k=lin(y);
            float viz=(lin(y+.004).x-lin(y-.004).x)/.008, est=1.-clamp(viz,0.,1.);
            float raz=max(R.x,R.y)/C;
            vec4 s[3];
            for(int i=0;i<3;i++) {
              float f=float(i)-1., yy=k.x+f*p_cor*.00012*(.25+est), xx=x+(k.y+f*p_cor*.00008*(.2+est*2.))*raz;
              vec2 q=V?vec2(xx,yy):vec2(yy,xx);
              s[i]=texture(T,espelha(q));
            }
            vec3 c=vec3(s[0].r,s[1].g,s[2].b);
            c=(c-.5)*p_luz+.5;
            float X=x*C/U;
            for(int i=0;i<12;i++) {
              if(float(i)>=p_riscos) break;
              float rx=h11(float(i)*3.7+p_semente*1.9)*C/U;
              float w=.35+h11(float(i)+p_semente)*.7;
              float d=abs(X-rx);
              float z=clamp((w*.5*U-d*U)+.5,0.,1.);
              c=mix(c,h11(float(i)*9.1+p_semente)>.35?c*.55:c+.3,z);
            }
            c+=grao(1.2,p_quadro)*p_grao*.008;
            c*=1.+est*.05*sin(y*L/U*.9);
            o=vec4(clamp(c,0.,1.),s[1].a);
          }
        `,
      { D },
    );
  },
};
