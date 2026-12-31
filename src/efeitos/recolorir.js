import { faixa, opcoes, gradiente, chave, grupo, fase, resto } from '../motor/contexto.js';
export const MAPAS = [
  ['Inferno', ['#000004', '#420a68', '#932667', '#dd513a', '#fca50a', '#f0f921']],
  ['Magma', ['#000004', '#3b0f70', '#8c2981', '#de4968', '#fe9f6d', '#fcfdbf']],
  ['Plasma', ['#0d0887', '#7201a8', '#bd3786', '#ed7953', '#fdca26', '#f0f921']],
  ['Viridis', ['#440154', '#3b528b', '#21908c', '#5dc863', '#fde725']],
  ['Fogo', ['#000000', '#7f0000', '#ff4500', '#ffa500', '#ffff00', '#ffffff']],
  ['Oceano', ['#000033', '#003399', '#0099ff', '#66ccff', '#ffffff']],
  ['Âmbar', ['#000000', '#9a5500', '#ce7b00', '#ffa000', '#ffd87a']],
  ['Gelo', ['#000000', '#000080', '#0000ff', '#00bfff', '#00ffff', '#ffffff']],
  ['Osso', ['#000000', '#545474', '#a8a8c8', '#ffffff']],
  ['Outono', ['#ff0000', '#ff8800', '#ffff00']],
  ['Primavera', ['#ff00ff', '#ff88aa', '#ffbbdd', '#ffffff']],
  ['Neon', ['#000000', '#7b00ff', '#ff00ff', '#00ffff', '#ffff00']],
];
const H = p => p.modo === 'Matiz',
  G = p => p.modo === 'Mapa de gradiente';
export default {
  id: 'recolorir',
  nome: 'Recolorir',
  ref: 'ReColor',
  cat: 'Luz e cor',
  desc: 'Remapeia as cores por matiz ou por um gradiente de luminosidade.',
  params: [
    opcoes('modo', 'Modo', ['Matiz', 'Mapa de gradiente'], 'Mapa de gradiente'),
    faixa('matiz', 'Matiz inicial', 0, 360, 1, 0, '°', H),
    faixa('intervalo', 'Intervalo', -360, 360, 1, 298, '°', H),
    faixa('sat', 'Saturação', 0, 100, 1, 100, '%', H),
    faixa('ciclo', 'Giro do ciclo', 0, 100, 1, 0, '%', H),
    gradiente('mapa', 'Gradiente (sombra → luz)', MAPAS[0][1], MAPAS, G),
    chave('inverter', 'Inverter', false),
    faixa('contraste', 'Contraste', 0.5, 2, 0.01, 1, '×'),
    faixa('preservar', 'Manter luz original', 0, 100, 1, 0, '%'),
    grupo('Animação'),
    faixa('vel', 'Velocidade do fluxo', -1, 1, 0.01, 0.2, '', H),
  ],
  anima: (v, t, o) => ({ ciclo: resto(v.ciclo + 100 * fase(v.vel, t, o), 100) }),
  mexe: v => H(v) && v.vel !== 0,
  modelos: [
    ['Inferno', {}],
    ['Espectro', { modo: 'Matiz' }],
    ['Neon', { mapa: MAPAS[11][1] }],
    ['Duotone', { mapa: ['#1b1464', '#ff6b6b', '#fff3b0'] }],
  ],
  glsl: `
    void main() {
      vec4 c=texture(T,uv);
      float v=sat1((lum(c.rgb)-.5)*p_contraste+.5);
      if(p_inverter>.5) v=1.-v;
      vec3 r;
      if(p_modo<.5) {
        float h=(p_matiz+v*p_intervalo)/360.+p_ciclo*.01, l=.29+.51*v, s=(.5+.46*v)*p_sat/100.;
        vec3 z=clamp(abs(mod(h*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.);
        r=l+s*(z-.5)*(1.-abs(2.*l-1.));
      } else r=rampa(p_mapa,p_mapa_n,v);
      float d=lum(c.rgb)-lum(r);
      r=mix(r,clamp(r+d,0.,1.),p_preservar/100.);
      o=vec4(r,c.a);
    }
  `,
};
