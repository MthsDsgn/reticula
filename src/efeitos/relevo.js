import { faixa, opcoes, cor, grupo } from '../motor/contexto.js';
export default {
  id: 'relevo',
  nome: 'Relevo',
  ref: 'ReliefKit',
  cat: 'Textura',
  desc: 'Esculpe a imagem em pedra, gesso ou metal cromado.',
  params: [
    opcoes('estilo', 'Material', ['Pedra', 'Gesso', 'Cromo'], 'Pedra'),
    faixa('prof', 'Profundidade', 0, 3, 0.05, 1.55, '×'),
    faixa('raio', 'Raio de amostragem', 0.5, 12, 0.1, 2.5, ' px'),
    faixa('ang', 'Ângulo da luz', 0, 360, 1, 135, '°'),
    faixa('alt', 'Altura da luz', 10, 100, 1, 68, '%'),
    grupo('Superfície'),
    faixa('contraste', 'Contraste', 0.5, 2, 0.05, 1.25, '×'),
    faixa('rug', 'Rugosidade', 0, 100, 1, 25, '%'),
    faixa('brilho', 'Intensidade do brilho', 0, 100, 1, 58, '%'),
    faixa('tom', 'Peso dos tons da imagem', 0, 100, 1, 100, '%', p => p.estilo === 'Cromo'),
    faixa('mistura', 'Mistura', 0, 100, 1, 100, '%'),
    cor('mat', 'Material', '#bea989'),
    cor('som', 'Sombras', '#283039'),
    cor('luzC', 'Realces', '#f5f1e7'),
  ],
  modelos: [
    ['Pedra', {}],
    ['Relevo seco', { estilo: 'Gesso', mat: '#f2efe9', som: '#8f8c88', luzC: '#ffffff', rug: 12 }],
    ['Cromo líquido', { estilo: 'Cromo', rug: 0, raio: 6, brilho: 80, mat: '#aeb6bf', som: '#0c1016', luzC: '#ffffff' }],
    [
      'Letras cromadas',
      { estilo: 'Cromo', rug: 0, raio: 2.5, prof: 1, brilho: 60, tom: 20, mat: '#aeb6bf', som: '#0c1016', luzC: '#ffffff' },
    ],
    ['Bronze', { mat: '#a8672f', som: '#1e0f07', luzC: '#ffdca0', brilho: 85 }],
  ],
  render(ctx) {
    const { p, u } = ctx,
      B = ctx.desfocar(ctx.src, Math.max(0.4, p.raio * u * (p.estilo === 'Cromo' ? 1.1 : 0.9))),
      B2 = p.estilo === 'Cromo' ? ctx.desfocar(ctx.src, Math.max(0.6, p.raio * u * 3.2)) : B;
    return ctx.passe(
      `
        uniform sampler2D B, B2;
        vec2 grande(vec2 u) {
          vec2 e=max(p_raio*U*2.6,2.)/R;
          float q=p_contraste;
          return q*vec2(lum(texture(B2,clamp(u+vec2(e.x,0.),0.,1.)).rgb)-lum(texture(B2,clamp(u-vec2(e.x,0.),0.,1.)).rgb),lum(texture(B2,clamp(u+vec2(0.,e.y),0.,1.)).rgb)-lum(texture(B2,clamp(u-vec2(0.,e.y),0.,1.)).rgb))*2.;
        }
        float gr(vec2 p) { return (fbm(p*.35)-.5)*1.4+(vnoise(p*1.7)-.5)*.5; }
        float H(vec2 u) { return lum(texture(B,clamp(u,0.,1.)).rgb)*p_contraste; }
        void main() {
          vec4 org=texture(T,uv);
          vec2 e=max(p_raio*U*.6,1.)/R;
          float tl=H(uv-e),t=H(uv-vec2(0.,e.y)),tr=H(uv+vec2(e.x,-e.y)),l=H(uv-vec2(e.x,0.)),r=H(uv+vec2(e.x,0.)),bl=H(uv+vec2(-e.x,e.y)),b=H(uv+vec2(0.,e.y)),br=H(uv+e);
          vec2 g=vec2(tr+2.*r+br-tl-2.*l-bl,bl+2.*b+br-tl-2.*t-tr);
          vec2 px=uv*R/U;
          float ru=p_rug/100.;
          vec2 gn=vec2(gr(px*.55),gr(px*.55+50.))*ru*.34;
          vec3 N=normalize(vec3(-g*p_prof*2.6-gn,1.));
          float a=radians(p_ang), el=p_alt/100.*PI*.5;
          vec3 L=vec3(cos(a)*cos(el),-sin(a)*cos(el),sin(el));
          float dif=dot(N,L);
          vec3 V=vec3(0.,0.,1.);
          float sp=max(dot(reflect(-L,N),V),0.);
          vec3 c;
          int s=int(p_estilo);
          float h=H(uv)/p_contraste;
          float bri=p_brilho/100.;
          if(s==0) {
            float d=dif/max(L.z,.25);
            float k=(d-1.)*1.15*p_contraste;
            c=mix(p_mat*p_mat*.78,p_mat*mix(p_mat,vec3(1.),.35),sat1(h*1.15));
            c=k<0.?mix(c,mix(p_mat*p_mat*.22,p_som*.4,.35),sat1(-k*1.05)):mix(c,p_luzC,sat1(k*4.2)*.85);
            c*=1.+gr(px*1.3)*ru*.35;
            c+=p_luzC*pow(sp,18.)*bri*.12*step(.02,length(g));
          } else if(s==1) {
            float d=dif/max(L.z,.25);
            float k=(d-1.)*.85*p_contraste;
            c=mix(p_mat,p_luzC,.16+.62*(1.-h));
            c=k<0.?mix(c,mix(p_som,p_mat,.35),sat1(-k*1.1)):mix(c,p_luzC,sat1(k*4.));
            c*=1.+gr(px*1.1)*ru*.14;
            c+=p_luzC*pow(sp,8.)*bri*.05;
          } else {
            vec2 G=grande(uv);
            vec3 n2=normalize(vec3(-(g*.8+G*1.15)*p_prof-gn*.12,1.));
            float lado=dot(n2.xy,vec2(cos(a),-sin(a))), am=(h-.5)*1.05*p_contraste*p_tom/100.+lado*1.75+.5+ru*gr(px*.7)*.12;
            // ambiente refletido: chão escuro, faixa de aço, céu claro; áreas planas recebem o degradê do horizonte
            float plano=1.-smoothstep(.02,.45,length(g)+length(G));
            am+=plano*(.2*sin((uv.y*1.15+uv.x*.35)*TAU+h*3.4));
            float f=am+.14*sin(am*7.+lado*5.);
            vec3 aco=mix(p_som,p_mat,.28)+vec3(.02,.05,.08);
            c=mix(p_som*.06,p_som*1.15,smoothstep(.1,.3,f));
            c=mix(c,aco*1.25,smoothstep(.32,.5,f));
            c=mix(c,mix(p_mat,p_luzC,.72),smoothstep(.52,.68,f));
            c=mix(c,p_luzC,smoothstep(.8,1.15,f));
            float z=f*1.6, w=clamp(fwidth(z),0.,1.);
            float bd=smoothstep(.12,.7,length(g)*p_prof)*(1.-smoothstep(.2,.6,w));
            c=mix(c,p_som*.08,bd*smoothstep(.12+w,w*.5,abs(fract(z)-.5))*.8);
            c+=p_luzC*pow(sp,40.)*bri;
          }
          o=vec4(clamp(mix(org.rgb,c,p_mistura/100.),0.,1.),org.a);
        }
      `,
      { B, B2 },
    );
  },
};
