import { faixa, chave, grupo } from '../motor/contexto.js';
const GLSL = `
  uniform sampler2D B;
  void main() {
    vec4 s=texture(T,uv);
    vec3 c=s.rgb;
    if(p_nitidez>0.) c+=(c-texture(B,uv).rgb)*p_nitidez/50.;
    c=clamp(c*exp2(p_expo),0.,1.);
    float l=lum(c);
    // cada faixa de tom pesa mais na sua região
    float k=p_sombras/100.*.45*pow(1.-l,2.)*min(l*6.,1.)+p_altas/100.*.45*pow(l,2.)*min((1.-l)*6.,1.);
    c+=k;
    c=pow(clamp(c,0.,1.),vec3(exp2(-p_meios/60.)));
    c=(c-.5)*(p_contraste>=0.?1.+p_contraste/60.:1.+p_contraste/110.)+.5+p_brilho/200.;
    c.r+=p_temp/100.*.12; c.b-=p_temp/100.*.12; c.g-=p_tinta/100.*.1;
    c=mix(vec3(lum(c)),c,p_sat/100.);
    if(p_matiz!=0.) {
      float a=radians(p_matiz); vec3 e=vec3(.57735);
      c=c*cos(a)+cross(e,c)*sin(a)+e*dot(e,c)*(1.-cos(a));
    }
    c=clamp(c,0.,1.);
    if(p_niveis<32.) c=floor(c*(p_niveis-1.)+.5)/(p_niveis-1.);
    if(p_inverter>.5) c=1.-c;
    if(p_grao>0.) c+=(h21(floor(uv*R/max(U*1.2,1.)))-.5)*p_grao/100.*.6;
    float v=length((uv-.5)*vec2(1.,1.))*1.414;
    c*=1.-p_vinheta/100.*smoothstep(.35,1.05,v);
    o=vec4(clamp(c,0.,1.),s.a);
  }
`;
export default {
  id: 'ajustes',
  nome: 'Ajustes de imagem',
  ref: 'brilho contraste saturação níveis nitidez temperatura',
  cat: 'Luz e cor',
  desc: 'Luz, cor, nitidez e grão. Use antes de um efeito para preparar a imagem, ou por cima para finalizar.',
  params: [
    faixa('expo', 'Exposição', -3, 3, 0.05, 0),
    faixa('brilho', 'Brilho', -100, 100, 1, 0),
    faixa('contraste', 'Contraste', -100, 100, 1, 20),
    faixa('sombras', 'Sombras', -100, 100, 1, 0),
    faixa('meios', 'Tons médios', -100, 100, 1, 0),
    faixa('altas', 'Altas-luzes', -100, 100, 1, 0),
    grupo('Cor'),
    faixa('sat', 'Saturação', 0, 300, 1, 115, '%'),
    faixa('temp', 'Temperatura', -100, 100, 1, 0),
    faixa('tinta', 'Verde e magenta', -100, 100, 1, 0),
    faixa('matiz', 'Matiz', -180, 180, 1, 0, '°'),
    faixa('niveis', 'Tons por canal', 2, 32, 1, 32),
    chave('inverter', 'Inverter', false),
    grupo('Detalhe'),
    faixa('desf', 'Desfoque', 0, 40, 0.5, 0),
    faixa('nitidez', 'Nitidez', 0, 200, 1, 0, '%'),
    faixa('raioN', 'Raio da nitidez', 0.5, 20, 0.5, 2.5, '', p => p.nitidez > 0),
    faixa('grao', 'Grão', 0, 100, 1, 0, '%'),
    faixa('vinheta', 'Vinheta', 0, 100, 1, 0, '%'),
  ],
  modelos: [
    ['Leve', {}],
    ['Preto e branco', { sat: 0, contraste: 35 }],
    ['Dramático', { contraste: 55, sombras: -20, nitidez: 60, sat: 80, vinheta: 45 }],
    ['Lavado', { contraste: -35, sombras: 40, sat: 75, temp: 20, grao: 18 }],
    ['Cartaz', { niveis: 4, sat: 170, contraste: 30 }],
    ['Negativo', { inverter: true, contraste: 0 }],
  ],
  render(ctx) {
    const { p, u } = ctx,
      T = p.desf ? ctx.desfocar(ctx.src, p.desf * u) : ctx.src;
    return ctx.passe(GLSL, { T, B: p.nitidez ? ctx.desfocar(T, p.raioN * u) : T });
  },
};
