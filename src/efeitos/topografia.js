import { faixa, opcoes, chave, cor, grupo } from '../motor/contexto.js';
const ALT = `
  uniform sampler2D B;
  float alt(vec2 u) {
    vec4 c=texture(B,clamp(u,0.,1.));
    int k=int(p_canal);
    float h=k==0?lum(c.rgb):c[k-1];
    if(p_grao>0.) { vec2 g=u*R/max(p_graoTam*U,1.); h+=(vnoise(g)-.5)*p_grao/100.*2.; }
    h=(h-.5)*p_contraste+.5+p_desl;
    h=pow(sat1(h),p_gama);
    return p_inverter>.5?1.-h:h;
  }
`;
export default {
  id: 'topografia',
  nome: 'Curvas de nível',
  ref: 'TopoKit',
  cat: 'Textura',
  desc: 'Converte luz em altitude e desenha um mapa topográfico.',
  params: [
    faixa('niveis', 'Níveis', 4, 48, 1, 12),
    faixa('linha', 'Largura da linha', 0.25, 5, 0.05, 0.9, ' px'),
    faixa('suave', 'Suavidade da linha', 0, 100, 1, 40, '%'),
    faixa('mestra', 'Curva mestra a cada', 2, 12, 1, 4),
    faixa('mestraL', 'Espessura da mestra', 1, 4, 0.05, 1.9, '×'),
    grupo('Altura'),
    opcoes('canal', 'Fonte', ['Luminosidade', 'Vermelho', 'Verde', 'Azul'], 'Luminosidade'),
    faixa('contraste', 'Contraste', 0.25, 3, 0.05, 1.15, '×'),
    faixa('desl', 'Deslocamento', -0.5, 0.5, 0.01, 0),
    faixa('gama', 'Gama', 0.25, 3, 0.05, 1),
    chave('inverter', 'Inverter altura', false),
    grupo('Cor'),
    opcoes('trat', 'Tratamento', ['Cor sólida', 'Gradiente de elevação', 'Original'], 'Gradiente de elevação'),
    faixa('mistura', 'Mistura com original', 0, 100, 1, 0, '%', p => p.trat !== 'Original'),
    cor('corL', 'Curvas', '#e7dfc2'),
    cor('corM', 'Curvas mestras', '#f6eac9'),
    cor('baixa', 'Baixa elevação', '#20332d', p => p.trat === 'Gradiente de elevação'),
    cor('altaC', 'Alta elevação', '#bf9e62', p => p.trat === 'Gradiente de elevação'),
    cor('base', 'Base', '#23332d', p => p.trat === 'Cor sólida'),
    chave('degraus', 'Cor por degrau', false, p => p.trat === 'Gradiente de elevação'),
    grupo('Superfície'),
    faixa('detalhe', 'Suavizar detalhes', 0, 24, 0.5, 5, ' px'),
    faixa('grao', 'Grão do papel', 0, 8, 0.1, 0, '%'),
    faixa('graoTam', 'Tamanho do grão', 1, 24, 0.5, 6, ' px', p => p.grao > 0),
    faixa('relevo', 'Sombreamento do relevo', 0, 100, 1, 25, '%'),
  ],
  modelos: [
    ['Mapa antigo', {}],
    [
      'Papel recortado',
      {
        degraus: true,
        relevo: 60,
        grao: 1.2,
        niveis: 8,
        linha: 0.25,
        corL: '#3b2f22',
        corM: '#3b2f22',
        baixa: '#7a3b2e',
        altaC: '#f3d9a4',
      },
    ],
    ['Sobre a foto', { trat: 'Original', niveis: 16 }],
    ['Linhas', { trat: 'Cor sólida', base: '#0c1210', corL: '#9fe3c4', corM: '#e9fff4', relevo: 0, niveis: 20 }],
  ],
  render(ctx) {
    const B = ctx.desfocar(ctx.src, Math.max(0.4, ctx.p.detalhe * ctx.u * 0.8));
    return ctx.passe(
      ALT +
        `
          void main() {
            vec4 c=texture(T,uv);
            vec2 e=max(1.,U*.75)/R;
            float h=alt(uv), hx=alt(uv+vec2(e.x,0.))-alt(uv-vec2(e.x,0.)), hy=alt(uv+vec2(0.,e.y))-alt(uv-vec2(0.,e.y));
            vec2 g=vec2(hx,hy)/(2.*max(1.,U*.75));
            float f=h*p_niveis, gl=length(g)*p_niveis;
            float dp=abs(fract(f-.5)-.5)/max(gl,1e-5);
            float nl=floor(f+.5);
            bool me=mod(nl,p_mestra)<.5;
            float w=p_linha*U*(me?p_mestraL:1.)*.5;
            float su=.25+p_suave/100.*w;
            float ln=1.-smoothstep(max(w-su,0.),w+su+.2,dp);
            ln*=smoothstep(.0006,.004,gl*U)*step(.5,nl);
            ln*=min(1.,p_linha*U*(me?p_mestraL:1.)*1.15);
            vec3 b;
            int t=int(p_trat);
            float hh=p_degraus>.5?(floor(f)+.5)/p_niveis:h;
            b=t==0?p_base:t==1?mix(p_baixa,p_altaC,sat1(hh)):c.rgb;
            if(t<2) b=mix(b,c.rgb,p_mistura/100.);
            vec2 gn=g/U*1000.*.05;
            float sh=dot(gn,vec2(.707,.707));
            b*=1.+clamp(sh*.9,-.75,.75)*p_relevo/100.;
            o=vec4(clamp(mix(b,me?p_corM:p_corL,ln),0.,1.),c.a);
          }
        `,
      { B },
    );
  },
};
