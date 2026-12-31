import { faixa, cor, oculto } from '../motor/contexto.js';
import { GRAO, quadro24 } from './pecas.js';
// Trabalha em luz linear. O halo é a luz desfocada menos a própria luz, para tingir só o entorno dos pontos claros.
export default {
  id: 'halacao',
  nome: 'Halação',
  ref: 'CineStill',
  cat: 'Fotografia',
  desc: 'Halo avermelhado em volta das luzes fortes, como em filme de cinema sem a camada que barra o reflexo.',
  params: [
    faixa('limiar', 'Luz mínima', 0, 100, 1, 62, '%'),
    faixa('forca', 'Força do halo', 0, 100, 1, 48, '%'),
    faixa('raio', 'Tamanho do halo', 1, 60, 0.5, 9),
    cor('tom', 'Cor do halo', '#ff3a10'),
    faixa('nevoa', 'Névoa ampla', 0, 100, 1, 8, '%'),
    faixa('expo', 'Exposição', -1.5, 1.5, 0.05, -0.1),
    faixa('contraste', 'Contraste', 0.5, 2, 0.01, 1.08, '×'),
    faixa('quente', 'Temperatura', -100, 100, 1, 12, '%'),
    faixa('grao', 'Grão', 0, 100, 1, 34, '%'),
    oculto('quadro'),
  ],
  anima: (v, t) => ({ quadro: quadro24(t) }),
  mexe: () => false,
  modelos: [
    ['Cinema à noite', { expo: -0.3, quente: -18, forca: 75 }],
    ['Vela', { quente: 55, nevoa: 45, raio: 16 }],
    ['Discreta', { forca: 32, raio: 6, nevoa: 8, grao: 18 }],
    ['Azul elétrico', { tom: '#2a6bff', quente: -40, forca: 80 }],
    ['Sonho', { limiar: 35, nevoa: 75, raio: 26, contraste: 0.9 }],
  ],
  render(ctx) {
    const { p, u } = ctx,
      L = ctx.passe(
        `
          void main() {
            vec4 c=texture(T,uv);
            vec3 l=srgb2lin(clamp(c.rgb,0.,1.))*exp2(p_expo);
            float v=max(lum(l),max(l.r,max(l.g,l.b))*.75), t=pow(p_limiar*.01,2.2);
            o=vec4(l*smoothstep(t*.75,t*1.25+.06,v)*c.a,1.);
          }
        `,
      ),
      A = ctx.desfocar(L, p.raio * u),
      B = ctx.desfocar(L, p.raio * 3.2 * u),
      C = p.nevoa > 0 ? ctx.desfocar(L, 70 * u) : L;
    return ctx.passe(
      GRAO +
        `
          uniform sampler2D A,B,C,L;
          void main() {
            vec4 c=texture(T,uv);
            vec3 l=srgb2lin(clamp(c.rgb,0.,1.))*exp2(p_expo);
            vec3 cr=srgb2lin(p_tom);
            float a=lum(texture(A,uv).rgb), b=lum(texture(B,uv).rgb), pr=lum(texture(L,uv).rgb);
            float borda=max(a-pr*.94,0.);
            vec3 h=cr*(borda*3.4+max(b-pr*.94,0.)*2.6+a*.03)*p_forca*.0135;
            if(p_nevoa>0.) h+=texture(C,uv).rgb*mix(vec3(1.),cr*2.+.25,.45)*p_nevoa*.012;
            l+=h;
            l*=vec3(1.+p_quente*.0022,1.,1.-p_quente*.0028);
            l=l*(1.+l*.3)/(1.+l*.38);
            vec3 r=lin2srgb(l*1.04);
            r=(r-.5)*p_contraste+.5;
            r+=grao(1.35,p_quadro)*p_grao*.0088*(1.2-.6*lum(r));
            o=vec4(clamp(r,0.,1.),c.a);
          }
        `,
      { A, B, C, L },
    );
  },
};
