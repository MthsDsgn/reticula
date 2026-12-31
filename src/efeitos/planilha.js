import { faixa, opcoes, gradiente, chave, semente } from '../motor/contexto.js';
const PALETAS = [
  ['Planilha', ['#f4f9f3', '#cdebd6', '#84cda6', '#38946f', '#186b51', '#133e33']],
  ['Couro', ['#fff8ea', '#e9dbc1', '#caad81', '#aa7750', '#705641', '#343830']],
  ['Maré', ['#e5f3f6', '#9cced4', '#5e9eb4', '#397898', '#28526f', '#1b3048']],
  ['Fim de tarde', ['#fff4e8', '#ffcfcc', '#ee8ca6', '#ab79b6', '#6675a8', '#353d69']],
  ['Grafite', ['#ffffff', '#e6e8e6', '#b9c1ba', '#849189', '#4f5e56', '#25352d']],
  ['Brasa', ['#fff8dc', '#ffd89a', '#f6a160', '#dd655d', '#973f66', '#3a2c57']],
];
const C = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const GLSL = `
  uniform sampler2D A;
  uniform vec2 cel;
  void main() {
    vec2 q=uv*R/cel, id=floor(q), l=fract(q);
    vec4 m=media((id+.5)*cel/R,cel);
    float v=sat1((dot(m.rgb,vec3(.2126,.7152,.0722))-.555)*p_contraste/100.+.5);
    int n=p_paleta_n;
    int i=clamp(int((1.-v)*float(n-1)+.5),0,n-1);
    vec3 c=p_original>.5?clamp((m.rgb-.5)*p_contraste/100.+.5,0.,1.):p_paleta[i];
    float L=lum(c);
    vec3 t=L>.5?c*.42:mix(c,vec3(1.),.86);
    int mo=int(p_chars);
    if(mo>0 && h21(id+p_semente*7.3)<p_cobertura/100.) {
      float r=h21(id*1.7+p_semente+31.);
      int g=mo==1?int(r*10.):mo==2?10+int(r*26.):int(r*36.);
      vec2 k=vec2(float(g%16),float(g/16));
      float asp=cel.x/cel.y;
      vec2 z=(l-.5)*vec2(max(asp,1.),max(1./asp,1.))+.5;
      vec2 at=vec2(16.,3.);
      if(all(greaterThan(z,vec2(0.)))&&all(lessThan(z,vec2(1.)))) {
        float e=1./min(cel.x,cel.y);
        float a=textureGrad(A,(k+z)/at,vec2(e,0.)/at,vec2(0.,e)/at).r;
        c=mix(c,t,a);
      }
    }
    vec2 e=min(l,1.-l)*cel;
    float g=cobre(min(e.x,e.y)-.5*max(1.,U*.6)+.5);
    c=mix(c,L>.45?c*.45:mix(c,vec3(1.),.35),g*p_grade/100.);
    o=vec4(c,m.a>.02?1.:0.);
  }
`;
export default {
  id: 'planilha',
  nome: 'Planilha',
  ref: 'Excel Art',
  cat: 'Impressão',
  desc: 'Pixel art feita de células coloridas, com números e letras.',
  params: [
    faixa('colunas', 'Colunas', 12, 240, 1, 64),
    faixa('largura', 'Largura da célula', 10, 28, 1, 16),
    faixa('altura', 'Altura da linha', 10, 28, 1, 14),
    faixa('contraste', 'Contraste da imagem', 60, 170, 1, 112, '%'),
    faixa('grade', 'Intensidade da grade', 0, 100, 1, 28, '%'),
    opcoes('chars', 'Caracteres', ['Nenhum', 'Números', 'Letras', 'Misto'], 'Misto'),
    faixa('cobertura', 'Cobertura de caracteres', 0, 100, 1, 22, '%', p => p.chars !== 'Nenhum'),
    semente('semente', 'Sorteio', 1, p => p.chars !== 'Nenhum'),
    chave('original', 'Usar cores originais', false),
    gradiente('paleta', 'Paleta (clara → escura)', PALETAS[0][1], PALETAS, p => !p.original),
  ],
  modelos: [
    ['Planilha real', { largura: 28, altura: 12, colunas: 48, chars: 'Números', cobertura: 40, grade: 45 }],
    ['Pixel art', { largura: 16, altura: 16, chars: 'Nenhum', original: true, grade: 0, colunas: 80 }],
    ['Brasa', { paleta: PALETAS[5][1] }],
  ],
  render(ctx) {
    const cw = ctx.w / ctx.p.colunas,
      cel = [cw, (cw * ctx.p.altura) / ctx.p.largura];
    ctx.mips();
    return ctx.passe(GLSL, {
      cel,
      A: ctx.m.glifos(C, { fonte: 'Arial, "Liberation Sans", sans-serif', peso: '700', q: 64, escala: 0.72 }),
    });
  },
};
