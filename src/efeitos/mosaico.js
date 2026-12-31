import { faixa, opcoes, cor, semente, grupo, fase, oculto } from '../motor/contexto.js';
export default {
  id: 'mosaico',
  nome: 'Mosaico de células',
  ref: 'CellMesh',
  cat: 'Mosaico',
  desc: 'Vitral, facetas de cristal ou células orgânicas com relevo.',
  mips: true,
  params: [
    opcoes('estilo', 'Estilo', ['Voronoi', 'Facetado', 'Orgânico'], 'Voronoi'),
    faixa('dens', 'Densidade', 8, 160, 1, 42),
    faixa('irreg', 'Irregularidade', 0, 100, 1, 70, '%'),
    faixa('borda', 'Largura da borda', 0, 8, 0.1, 1.6, ' px'),
    faixa('prof', 'Profundidade', 0, 100, 1, 38, '%'),
    faixa('chanfro', 'Chanfro', 0, 100, 1, 52, '%'),
    faixa('varc', 'Variação de cor', 0, 100, 1, 12, '%'),
    faixa('mistura', 'Mistura', 0, 100, 1, 100, '%'),
    cor('corB', 'Cor da borda', '#161310'),
    semente(),
    oculto('fase'),
    grupo('Animação'),
    faixa('vel', 'Velocidade da animação', 0, 2, 0.01, 0.25, '×'),
  ],
  anima: (v, t, o) => ({ fase: fase(v.vel, t, o) }),
  mexe: v => v.vel > 0,
  modelos: [
    ['Vitral', { borda: 3.4, corB: '#0b0908', dens: 36 }],
    ['Low poly', { estilo: 'Facetado', borda: 0, dens: 34, prof: 20, irreg: 100 }],
    ['Escamas', { estilo: 'Orgânico', dens: 60, chanfro: 90 }],
    ['Ladrilhos', { irreg: 12, dens: 50, corB: '#e9e2d3', borda: 2 }],
  ],
  glsl: `
    float cel;
    vec2 vai(vec2 i) { vec2 h=h22(i+77.+p_semente)*TAU; return (sin(h+p_fase*TAU)-sin(h))*.17; }
    vec2 pt(vec2 i) { return i+.5+(h22(i+p_semente*3.7)-.5+vai(i))*p_irreg/100.*.95; }
    vec2 vt(vec2 i) { return i+(h22(i+p_semente*3.7)-.5+vai(i))*p_irreg/100.*.85; }
    float cruz(vec2 a, vec2 b) { return a.x*b.y-a.y*b.x; }
    float seg(vec2 p,vec2 a,vec2 b) { vec2 n=b-a; return abs(cruz(n,p-a))/max(length(n),1e-4); }
    void main() {
      vec4 org=texture(T,uv);
      cel=R.x/p_dens;
      vec2 q=uv*R/cel, i0=floor(q);
      int e=int(p_estilo);
      float db=1e3;
      vec2 cen=vec2(0.), id=vec2(0.);
      vec3 N=vec3(0.,0.,1.);
      if(e==1) {
        float bd=1e3;
        bool ok=false;
        for(int y=-1;y<=1&&!ok;y++)for(int x=-1;x<=1&&!ok;x++) {
          vec2 i=i0+vec2(x,y);
          vec2 a=vt(i),b=vt(i+vec2(1,0)),c=vt(i+vec2(1,1)),d=vt(i+vec2(0,1));
          bool al=mod(i.x+i.y,2.)<.5;
          for(int t=0;t<2;t++) {
            vec2 A,B,C;
            if(al) {
              if(t==0) {
                A=a;
                B=b;
                C=c;
              } else {
                A=a;
                B=c;
                C=d;
              }
            } else {
              if(t==0) {
                A=a;
                B=b;
                C=d;
              } else {
                A=b;
                B=c;
                C=d;
              }
            }
            float s1=cruz(B-A,q-A), s2=cruz(C-B,q-B), s3=cruz(A-C,q-C);
            if((s1>=0.&&s2>=0.&&s3>=0.)||(s1<=0.&&s2<=0.&&s3<=0.)) {
              ok=true;
              cen=(A+B+C)/3.;
              id=i*2.+float(t)*vec2(17.,5.);
              db=min(seg(q,A,B),min(seg(q,B,C),seg(q,C,A)));
              break;
            }
          }
        }
        vec2 h=h22(id+4.)-.5;
        N=normalize(vec3(h*2.2,1.));
        if(!ok) {
          cen=q;
          id=i0;
          db=0.;
        }
      } else {
        float d1=1e3;
        vec2 mg=vec2(0.), mr=vec2(0.);
        for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++) {
          vec2 g=i0+vec2(x,y);
          vec2 r=pt(g)-q;
          float d=dot(r,r);
          if(d<d1) {
            d1=d;
            mr=r;
            mg=g;
          }
        }
        if(e==0) {
          for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++) {
            vec2 g=mg+vec2(x,y);
            vec2 r=pt(g)-q;
            if(dot(mr-r,mr-r)>1e-5) db=min(db,dot(.5*(mr+r),normalize(r-mr)));
          }
        } else {
          float s=0.;
          for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++) {
            vec2 g=mg+vec2(x,y);
            vec2 r=pt(g)-q;
            if(dot(mr-r,mr-r)>1e-5) s+=exp(-14.*dot(.5*(mr+r),normalize(r-mr)));
          }
          db=max(0.,-log(max(s,1e-6))/14.+.02);
        }
        cen=mg;
        cen=q+mr;
        id=mg;
        vec2 v=-mr;
        float k=e==0?.8:.9;
        N=normalize(vec3(v*k*(.35+p_chanfro/100.),1.));
        if(p_chanfro>0.) {
          float bw=.03+.2*p_chanfro/100.;
          N=normalize(N+vec3(normalize(v+1e-4)*smoothstep(bw,0.,db)*1.05*p_chanfro/100.,0.));
        }
      }
      vec3 c=media(clamp(cen*cel/R,vec2(0.),vec2(1.)),vec2(cel*.32)).rgb;
      float P=p_prof/100.;
      vec3 L=normalize(vec3(-.55,-.65,.62));
      float dif=dot(N,L)/L.z;
      c*=1.+(dif-1.)*P*(e==1?1.:.85);
      float sp=pow(max(dot(reflect(-L,N),vec3(0,0,1)),0.),22.);
      c+=sp*P*.18*(e==1?.3:1.);
      vec3 hv=h32(id+p_semente)-.5;
      c*=1.+hv.x*p_varc/100.*.9;
      c+=(hv-hv.x)*p_varc/100.*.12;
      float w=p_borda*U*.85;
      float dpx=db*cel;
      float ln=p_borda>0.?(e==2?1.-smoothstep(w*.4,w*2.2+cel*.05,dpx):cobre(dpx-w)):0.;
      if(e==2) ln*=.8;
      c=mix(c,p_corB,ln);
      o=vec4(clamp(mix(org.rgb,c,p_mistura/100.),0.,1.),org.a);
    }
  `,
};
