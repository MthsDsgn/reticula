import { faixa, cor, chave, semente, grupo, oculto } from '../motor/contexto.js';
import { GRAO } from './pecas.js';
// A foto vira preto e branco por limiar com ruído. Falha de toner, faixas, sujeira e riscos entram depois, como em uma copiadora.
export default {
  id: 'fotocopia',
  nome: 'Fotocópia',
  ref: 'Xerox',
  cat: 'Impressão',
  desc: 'Cópia de máquina cansada: preto falhado, sujeira do vidro, riscos e faixas de toner.',
  params: [
    faixa('limiar', 'Quantidade de preto', 0, 100, 1, 50, '%'),
    faixa('duro', 'Dureza', 0, 100, 1, 72, '%'),
    faixa('realce', 'Realçar contornos', 0, 100, 1, 55, '%'),
    faixa('geracoes', 'Cópia da cópia', 1, 8, 1, 2),
    faixa('falha', 'Toner falhando', 0, 100, 1, 42, '%'),
    faixa('faixas', 'Faixas do cilindro', 0, 100, 1, 40, '%'),
    faixa('sujeira', 'Sujeira do vidro', 0, 100, 1, 35, '%'),
    faixa('riscos', 'Riscos', 0, 10, 1, 3),
    faixa('sombra', 'Sombra na borda', 0, 100, 1, 25, '%'),
    faixa('gira', 'Papel torto', -8, 8, 0.1, 0, '°'),
    cor('tinta', 'Toner', '#121113'),
    cor('papel', 'Papel', '#ece9e2'),
    chave('meio', 'Cinza pontilhado', false),
    semente('semente', 'Semente', 5),
    oculto('copia'),
    grupo('Animação'),
    faixa('vel', 'Cópias por segundo', 0, 12, 1, 6),
  ],
  anima: (v, t) => ({ copia: v.vel ? Math.floor(t * v.vel) % 991 : 0 }),
  mexe: v => v.vel > 0,
  modelos: [
    ['Fanzine', {}],
    ['Quinta cópia', { geracoes: 6, falha: 65, sujeira: 60 }],
    ['Limpa', { falha: 10, faixas: 8, sujeira: 6, riscos: 0, sombra: 0 }],
    ['Papel rosa', { papel: '#f6a8bd', tinta: '#231016' }],
    ['Cinza pontilhado', { meio: true, duro: 40, limiar: 46 }],
    ['Torta', { gira: -3.5, sombra: 70, riscos: 6 }],
  ],
  render(ctx) {
    const { p, u } = ctx,
      B = ctx.desfocar(ctx.src, 9 * u),
      C = ctx.desfocar(ctx.src, (0.35 + (p.geracoes - 1) * 0.42) * u);
    return ctx.passe(
      GRAO +
        `
          uniform sampler2D B,C;
          void main() {
            float s=p_semente+p_copia*1.7;
            vec2 q=(uv-.5)*R;
            vec2 tr=p_copia>0.?(vec2(h11(s),h11(s+9.))-.5)*U*2.2:vec2(0.);
            q=rot(-radians(p_gira))*(q+tr);
            vec2 w=q/R+.5;
            vec2 e=abs(w-.5)-.5;
            float fora=step(0.,max(e.x,e.y));
            vec2 P=uv*R/U, Z=R/U;
            vec4 t=texture(T,clamp(w,0.,1.));
            float l=lum(texture(C,clamp(w,0.,1.)).rgb), m=lum(texture(B,clamp(w,0.,1.)).rgb);
            l+=(l-m)*p_realce*.028;
            l=mix(1.,l,t.a);
            float ge=p_geracoes-1.;
            float n=grao(1.15+ge*.12,s)*1.9+grao(3.6,s+2.)*.7*min(ge*.3,1.);
            float lim=p_limiar*.0076+.02;
            if(p_meio>.5) {
              vec2 g=mod(floor(P/2.4),4.);
              float by=mod(g.x*2.+g.y*3.+mod(g.y,2.)*g.x*4.,16.)/16.;
              l+=(by-.47)*.5;
            }
            float dz=mix(.42,.035,p_duro*.01);
            float k=smoothstep(lim-dz,lim+dz,l+n*(.1+ge*.035));
            float tinta=1.-k;
            float fx=(vnoise(vec2(P.x/34.+s*.13,p_semente))*.6+vnoise(vec2(P.x/9.+4.,p_semente+3.))*.4);
            float fb=smoothstep(.5,.85,fx)*p_faixas*.011;
            float ff=smoothstep(.56,.3,vnoise(P/70.+p_semente*2.)*.65+vnoise(P/16.+p_semente)*.35+grao(1.4,s+5.)*.9)*p_falha*.012;
            tinta*=1.-clamp(fb+ff,0.,.93);
            float su=0.;
            for(int i=0;i<2;i++) {
              float z=11.+float(i)*26.;
              vec2 G=P/z+float(i)*7.;
              vec2 id=floor(G);
              vec3 h=h32(id+p_semente*3.+float(i)*19.+(i==0?p_copia*5.:0.));
              float on=step(1.-p_sujeira*.0009*(1.+float(i)),h.z);
              su=max(su,on*smoothstep(.13*h.x+.035,.0,length(fract(G)-.25-h.xy*.5)-.02));
            }
            tinta=max(tinta,su*.92);
            for(int i=0;i<10;i++) {
              if(float(i)>=p_riscos) break;
              float rx=h11(float(i)*5.3+p_semente)*Z.x+sin(P.y/170.+float(i))*.7;
              float lw=.35+.9*h11(float(i)+p_semente*2.);
              float a=clamp((lw*.5-abs(P.x-rx))*U+.5,0.,1.)*smoothstep(.2,.6,vnoise(vec2(P.y/60.,float(i)*3.+p_semente))+.15);
              tinta=h11(float(i)*7.7+p_semente)>.4?max(tinta,a*.8):tinta*(1.-a);
            }
            float bd=min(min(P.x,Z.x-P.x),min(P.y,Z.y-P.y));
            float so=exp(-bd/(6.+p_sombra*.32))*p_sombra*.013*(.6+.8*vnoise(P/45.+p_semente));
            tinta=max(tinta,clamp(so+n*.35*so,0.,1.));
            if(fora>.5) tinta=max(clamp(p_sombra*.006+n*.3*p_sombra*.01,0.,1.),tinta*0.);
            vec3 pa=p_papel*(1.+grao(2.5,p_semente)*.05);
            o=vec4(clamp(mix(pa,p_tinta,clamp(tinta,0.,1.)),0.,1.),1.);
          }
        `,
      { B, C },
    );
  },
};
