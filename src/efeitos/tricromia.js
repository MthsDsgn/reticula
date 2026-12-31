import { faixa, opcoes, chave, semente, grupo, oculto, fase } from '../motor/contexto.js';
import { instantes } from '../motor/historico.js';
import { GRAO, quadro24 } from './pecas.js';
const foto = p => ({ ...p, soFoto: true });
// Em vídeo, cada filtro de cor lê um instante diferente (ver motor/historico.js). Em foto não há instantes:
// o movimento entre as três exposições é simulado deslocando cada canal.
export default {
  id: 'tricromia',
  nome: 'Tricromia',
  ref: 'Harris Shutter',
  cat: 'Fotografia',
  desc: 'Três exposições, uma por filtro de cor. O que se move ganha franjas coloridas. Em vídeo usa três instantes de verdade.',
  params: [
    opcoes('filtros', 'Filtros', ['Vermelho, verde e azul', 'Ciano, magenta e amarelo'], 'Vermelho, verde e azul'),
    { ...faixa('intervalo', 'Tempo entre as exposições', 20, 500, 10, 120, ' ms'), soVideo: true },
    foto(faixa('sep', 'Movimento entre as exposições', 0, 100, 1, 48, '%')),
    foto(faixa('dir', 'Direção', 0, 360, 1, 8, '°')),
    foto(faixa('onda', 'Movimento ondulado', 0, 100, 1, 35, '%')),
    foto(faixa('zoom', 'Aproximação', -100, 100, 1, 18, '%')),
    foto(faixa('parado', 'Partes paradas da cena', 0, 100, 1, 0, '%')),
    foto(semente('semente', 'Semente', 3)),
    chave('trocar', 'Inverter a ordem', false),
    faixa('sat', 'Saturação', 0, 200, 1, 110, '%'),
    faixa('grao', 'Grão', 0, 100, 1, 18, '%'),
    oculto('gira'),
    oculto('quadro'),
    { ...grupo('Animação'), soFoto: true },
    foto(faixa('vel', 'Velocidade do movimento', 0, 2, 0.05, 0.3)),
  ],
  anima: (v, t, o) => ({ gira: fase(v.vel, t, o), quadro: quadro24(t) }),
  mexe: v => v.vel > 0 && (v.sep > 0 || v.zoom !== 0),
  antes: v => [v.intervalo / 500, v.intervalo / 1000],
  modelos: [
    ['Passo lento', {}],
    ['Vendaval', { sep: 75, onda: 80, zoom: 0 }],
    ['Aproximação', { sep: 0, zoom: 80 }],
    ['Só o que se mexe', { sep: 80, parado: 65, onda: 20, zoom: 0 }],
    ['Gráfica', { filtros: 'Ciano, magenta e amarelo', sep: 45, dir: 30 }],
  ],
  render(ctx) {
    const d = ctx.p.intervalo / 1000,
      [A, C] = ctx.video ? instantes(ctx, [d * 2, d]) : [ctx.src, ctx.src],
      q = { A: ctx.video ? C : ctx.src, C: ctx.video ? A : ctx.src, vid: ctx.video };
    return ctx.passe(
      GRAO +
        `
          uniform sampler2D A, C;
          uniform float vid;
          vec2 anda(vec2 u,float s) {
            if(vid>.5) return u;
            vec2 P=u*R/U;
            float a=radians(p_dir), g=p_gira*TAU;
            vec2 e=vec2(cos(a),sin(a));
            float m=1.;
            if(p_parado>0.) m=smoothstep(p_parado*.01-.12,p_parado*.01+.12,vnoise(P/230.+p_semente*5.3)*.75+vnoise(P/90.+p_semente*2.1)*.25+.02);
            float w=p_onda*.01, z=dot(P,vec2(-e.y,e.x))/1000.;
            vec2 of=e*p_sep*.45*(1.-w+w*1.6*sin(z*9.+s*1.3+p_semente+g))*(.86+.14*cos(g))+vec2(-e.y,e.x)*p_sep*.08*sin(g+s);
            return (u-.5)/(1.+s*p_zoom*.0011*(.8+.2*cos(g))*m)+.5-s*of*m*U/R;
          }
          vec3 le(sampler2D X,vec2 u) { return texture(X,espelha(u)).rgb; }
          void main() {
            vec4 c=texture(T,uv);
            float s=p_trocar>.5?-1.:1.;
            vec3 a=vid>.5?(s>0.?texture(C,uv).rgb:c.rgb):le(T,anda(uv,-s)), b=vid>.5?texture(A,uv).rgb:c.rgb, d=vid>.5?(s>0.?c.rgb:texture(C,uv).rgb):le(T,anda(uv,s));
            vec3 r=p_filtros<.5?vec3(a.r,b.g,d.b):vec3(b.r+d.r,a.g+d.g,a.b+b.b)*.5;
            r=mix(vec3(lum(r)),r,p_sat*.01);
            r+=grao(1.2,p_quadro)*p_grao*.008;
            o=vec4(clamp(r,0.,1.),c.a);
          }
        `,
      q,
    );
  },
};
