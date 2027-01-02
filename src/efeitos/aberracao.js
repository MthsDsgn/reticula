import { faixa, opcoes, grupo, fase, oculto } from '../motor/contexto.js';
const GLSL = `
  vec4 pega(vec2 u) { return texture(T,clamp(u,.5/R,1.-.5/R)); }
  void main() {
    vec2 asp=R/max(R.x,R.y), c=vec2(p_cx,p_cy)/100.;
    vec2 d=(uv-c)*asp;
    int f=int(p_forma);
    float r=length(d);
    vec2 v;
    if(f==0) v=d*pow(max(r,1e-4)*1.6,p_queda/50.);
    else if(f==1) v=vec2(cos(radians(p_angulo)),sin(radians(p_angulo)))*.35;
    else v=vec2(-d.y,d.x);
    v*=p_forca/1000.*(1.+p_pulsa/100.*sin(p_volta*TAU));
    v/=asp;
    vec2 ruga=p_irreg>0.?(vec2(vnoise(uv*asp*9.+p_volta),vnoise(uv*asp*9.+40.-p_volta))-.5)*p_irreg/100.*length(v)*2.:vec2(0.);
    v+=ruga;
    int modo=int(p_cores);
    if(modo==0) {
      // espectro contínuo: cada amostra pesa em um trecho das cores
      vec3 s=vec3(0.), W=vec3(0.);
      float al=0.;
      for(int i=0;i<25;i++) {
        float t=float(i)/24.;
        vec3 w=clamp(vec3(1.-abs(t-.0)*2.2,1.-abs(t-.5)*2.6,1.-abs(t-1.)*2.2),0.,1.)+.0001;
        vec4 q=pega(uv+v*(t*2.-1.));
        s+=q.rgb*w; W+=w; al+=q.a;
      }
      o=vec4(s/W,al/25.);
      return;
    }
    vec4 a=pega(uv-v), m=pega(uv), b=pega(uv+v);
    vec3 x=modo==1?vec3(a.r,m.g,b.b):modo==2?vec3(a.r,b.g,b.b):vec3(a.r,b.g,a.b);
    o=vec4(x,max(max(a.a,m.a),b.a));
  }
`;
const C = p => p.forma !== 'Reta';
export default {
  id: 'aberracao',
  nome: 'Aberração cromática',
  ref: 'RGB split lente franja anáglifo',
  cat: 'Luz e cor',
  desc: 'Separa as cores nas bordas, como uma lente barata ou um óculos 3D.',
  params: [
    opcoes('forma', 'Direção', ['Do centro', 'Reta', 'Em giro'], 'Do centro'),
    faixa('forca', 'Força', 0, 200, 1, 45),
    faixa('queda', 'Concentrar nas bordas', 0, 100, 1, 50, '%', p => p.forma === 'Do centro'),
    faixa('angulo', 'Ângulo', 0, 360, 1, 0, '°', p => p.forma === 'Reta'),
    faixa('cx', 'Centro X', 0, 100, 1, 50, '%', C),
    faixa('cy', 'Centro Y', 0, 100, 1, 50, '%', C),
    opcoes('cores', 'Cores', ['Espectro', 'Vermelho e azul', 'Óculos 3D', 'Verde e magenta'], 'Espectro'),
    faixa('irreg', 'Irregular', 0, 100, 1, 0, '%'),
    grupo('Animação'),
    faixa('pulsa', 'Pulsar', 0, 100, 1, 0, '%'),
    faixa('vel', 'Voltas por segundo', 0.1, 6, 0.1, 0.5, '', p => p.pulsa > 0 || p.irreg > 0),
    oculto('volta', 0),
  ],
  modelos: [
    ['Lente', {}],
    ['Forte', { forca: 130, queda: 20 }],
    ['Óculos 3D', { forma: 'Reta', cores: 'Óculos 3D', forca: 40 }],
    ['Instável', { cores: 'Vermelho e azul', forma: 'Reta', forca: 50, irreg: 90, pulsa: 70, vel: 1.5 }],
  ],
  mexe: p => p.pulsa > 0 || p.irreg > 0,
  anima: (p, t, o) => ({ volta: p.pulsa > 0 || p.irreg > 0 ? fase(p.vel, t, o) : 0 }),
  glsl: GLSL,
};
