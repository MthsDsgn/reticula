// Filtros locais compartilhados pela Grade e pelo Rastreio. Cada um atua em uma região C = (x, y, largura, altura) em uv.
import { faixa, cor } from '../motor/contexto.js';
const cab = `
  uniform vec4 C;
  uniform float forma, forca, a, b, c, d;
  uniform vec3 k1, k2;
  uniform sampler2D A;
  float recorte() {
    vec2 q=(uv-C.xy)/C.zw*2.-1.;
    if(forma>.5) {
      vec2 r=C.zw*R*.5;
      float e=(length(q)-1.)*min(r.x,r.y);
      return cobre(e);
    }
    return 1.;
  }
  void sai(vec3 k) { vec4 g=texture(T,uv); o=vec4(clamp(mix(g.rgb,k,forca/100.),0.,1.),recorte()); }
  vec3 g3(vec2 p) { return S(p).rgb; }
  float gl(vec2 p) { return lum(g3(p)); }
  float sobel(vec2 e) {
    float tl=gl(uv-e),t=gl(uv-vec2(0,e.y)),tr=gl(uv+vec2(e.x,-e.y)),l=gl(uv-vec2(e.x,0)),r=gl(uv+vec2(e.x,0)),bl=gl(uv+vec2(-e.x,e.y)),bb=gl(uv+vec2(0,e.y)),br=gl(uv+e);
    return length(vec2(tr+2.*r+br-tl-2.*l-bl,bl+2.*bb+br-tl-2.*t-tr));
  }
  float bayer(vec2 p) {
    ivec2 i=ivec2(mod(p,4.));
    int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);
    return (float(m[i.y*4+i.x])+.5)/16.;
  }
  vec3 calor(float v) {
    vec3 g=v<.25?mix(vec3(0.,0.,.42),vec3(0.,.2,1.),v*4.):v<.5?mix(vec3(0.,.2,1.),vec3(0.,.85,.25),v*4.-1.):v<.75?mix(vec3(0.,.85,.25),vec3(1.,.95,0.),v*4.-2.):mix(vec3(1.,.95,0.),vec3(1.,.08,.02),v*4.-3.);
    return g;
  }
  vec3 borr(float s) {
    float l=log2(max(s,1.));
    vec2 e=s*.5/R;
    return (SL(uv,l)+SL(uv+e,l)+SL(uv-e,l)+SL(uv+vec2(e.x,-e.y),l)+SL(uv+vec2(-e.x,e.y),l)).rgb/5.;
  }
`;
const F = (n, k, min, max, p, d) => faixa(k, n, min, max, p, d);
const SUB = {
  Nenhum: null,
  Pixelado: {
    p: [F('Tamanho do bloco', 'a', 2, 100, 1, 24)],
    g: `
      void main() {
        vec2 z=vec2(max(1.,a*U));
        vec2 q=(uv-C.xy)*R/z;
        vec3 m=media((floor(q)+.5)*z/R+C.xy,z).rgb;
        vec2 e=min(fract(q),1.-fract(q))*z;
        sai(m*(1.-.14*cobre(min(e.x,e.y)-max(.5,U*.5)+.5)));
      }
    `,
  },
  Glitch: {
    p: [F('Fatias', 'a', 2, 64, 1, 20), F('Intensidade', 'b', 0, 0.2, 0.005, 0.06), F('Semente', 'c', 0, 100, 1, 1)],
    g: `
      void main() {
        float y=(uv.y-C.y)/C.w;
        float l=floor(y*a);
        float r=h11(l*.77+c*3.1);
        float on=step(.45,h11(floor(l/3.)+c*1.7));
        float s=(r-.5)*b*on;
        float k=b*.5*on;
        sai(vec3(g3(uv+vec2(s+k,0.)).r,g3(uv+vec2(s,0.)).g,g3(uv+vec2(s-k,0.)).b));
      }
    `,
  },
  'Linhas de varredura': {
    p: [F('Frequência', 'a', 0.05, 2, 0.05, 1), F('Intensidade', 'b', 0, 1, 0.01, 0.5)],
    g: `void main(){ float y=uv.y*R.y/U; sai(g3(uv)*(1.-b*(.5+.5*sin(y*a*1.35)))); }`,
  },
  Aberração: {
    p: [F('Quantidade', 'a', 0, 0.05, 0.001, 0.012), F('Ângulo', 'b', 0, 6.28, 0.02, 0)],
    g: `
      void main() { vec2 e=vec2(cos(b),sin(b))*a*max(R.x,R.y)/R; sai(vec3(g3(uv+e).r,g3(uv).g,g3(uv-e).b)); }
    `,
  },
  'Meio-tom': {
    p: [F('Frequência', 'a', 5, 160, 1, 50), F('Ângulo', 'b', 0, 3.14, 0.02, 0)],
    cores: ['#ffffff', '#000000'],
    g: `
      void main() {
        float z=min(R.x,R.y)/a;
        vec2 q=rot(b)*((uv-C.xy)*R)/z;
        vec2 id=floor(q)+.5;
        vec2 u=(rot(-b)*(id*z))/R+C.xy;
        float v=lum(media(u,vec2(z)).rgb);
        float r=v*.52;
        sai(mix(k2,k1,cobre((length(q-id)-r)*z)));
      }
    `,
  },
  Onda: {
    p: [F('Amplitude', 'a', 0, 0.1, 0.002, 0.025), F('Frequência', 'b', 1, 40, 1, 12)],
    g: `void main(){ sai(g3(uv+vec2(sin(uv.y*b),cos(uv.x*b*.8)*.6)*a)); }`,
  },
  Pontilhado: {
    p: [F('Tons', 'a', 2, 12, 1, 4), F('Escala', 'b', 1, 12, 1, 3)],
    cores: ['#ffffff', '#000000'],
    g: `
      void main() {
        float z=max(1.,floor(b*U+.5));
        vec2 q=floor(uv*R/z);
        float v=lum(media((q+.5)*z/R,vec2(z)).rgb);
        v=floor(v*(a-1.)+bayer(q))/(a-1.);
        sai(mix(k2,k1,sat1(v)));
      }
    `,
  },
  Contorno: {
    p: [F('Limiar', 'a', 0, 1, 0.01, 0.2), F('Manter cor', 'b', 0, 1, 0.01, 0)],
    g: `
      void main() {
        float e=sobel(vec2(max(1.,U*1.3))/R);
        float k=smoothstep(a*1.4,a*1.4+.12,e);
        sai(mix(vec3(1.),g3(uv)*1.3,b)*k);
      }
    `,
  },
  Hachura: {
    p: [F('Tamanho', 'a', 4, 60, 1, 18), F('Níveis', 'b', 2, 12, 1, 4)],
    g: `
      void main() {
        vec2 p=(uv-C.xy)*R;
        float z=max(3.,a*U);
        vec3 m=media(uv,vec2(z*.5)).rgb;
        float v=lum(m);
        float ink=0.;
        for(int i=0;i<4;i++) {
          if(float(i)>=b) break;
          float an=i==0?PI*.25:i==1?-PI*.25:i==2?0.:PI*.5;
          float x=dot(p,vec2(sin(an),cos(an)))/z+float(i)*.37;
          float th=.86-float(i)*.23;
          float w=.09*smoothstep(th+.03,th-.06,v)+.03*float(v<th);
          ink=max(ink,cobre((abs(fract(x)-.5)-w)*z)*step(v,th));
        }
        sai(mix(vec3(.955,.95,.93),mix(vec3(.08,.06,.05),m*.35,.4),ink));
      }
    `,
  },
  Térmico: {
    p: [F('Suavizar', 'a', 0, 20, 0.5, 4), F('Intensidade', 'b', 0.1, 3, 0.05, 1)],
    g: `void main(){ sai(calor(sat1((lum(borr(max(1.,a*U)))-.5)*b*1.12+.52))); }`,
  },
  ASCII: {
    p: [F('Tamanho', 'a', 6, 60, 1, 24)],
    cores: ['#ffffff', '#000000'],
    g: `
      void main() {
        float z=max(4.,a*U);
        vec2 q=(uv-C.xy)*R/z, id=floor(q), l=fract(q);
        float v=lum(media((id+.5)*z/R+C.xy,vec2(z)).rgb);
        float i=floor(min(v,.999)*10.);
        vec2 at=vec2(10.,1.);
        float e=1./z;
        sai(mix(k2,k1,textureGrad(A,(vec2(i,0.)+l)/at,vec2(e,0.)/at,vec2(0.,e)/at).r));
      }
    `,
  },
  'Raio X': {
    p: [F('Suavizar', 'a', 0, 20, 0.5, 3), F('Intensidade', 'b', 0.1, 3, 0.05, 1)],
    g: `
      void main() {
        float v=lum(g3(uv)), s=lum(borr(max(1.,a*U*2.)));
        float d=(v-s)*b;
        float k=1.-v;
        float x=sat1((k-.28)*.9*b-d*2.4+sobel(vec2(max(1.,U))/R)*.3*b);
        sai(x<.5?mix(vec3(.85,.97,1.),vec3(.35,.72,.93),x*2.):mix(vec3(.35,.72,.93),vec3(.02,.16,.42),x*2.-1.));
      }
    `,
  },
  Inverter: { p: [], g: `void main(){ sai(1.-g3(uv)); }` },
  'Tons de cinza': { p: [], g: `void main(){ sai(vec3(lum(g3(uv)))); }` },
  Desfocar: {
    p: [F('Raio', 'a', 1, 60, 1, 14)],
    g: `
      void main() {
        float s=a*U;
        vec3 k=vec3(0.);
        float W=0.,l=log2(max(s*.35,1.));
        for(int i=0;i<24;i++) {
          float f=(float(i)+.5)/24.;
          float r=sqrt(f)*s, an=float(i)*2.39996;
          float w=1.-f*.7;
          k+=SL(uv+vec2(cos(an),sin(an))*r/R,l).rgb*w;
          W+=w;
        }
        sai(k/W);
      }
    `,
  },
  Ampliar: { p: [F('Aumento', 'a', 1, 5, 0.1, 1.8)], g: `void main(){ vec2 m=C.xy+C.zw*.5; sai(g3((uv-m)/a+m)); }` },
  Água: {
    p: [F('Força', 'a', 0, 60, 1, 22)],
    g: `
      void main() {
        vec2 p=uv*R/U/60.;
        vec2 w=vec2(vnoise(p*1.4)-.5+.5*(vnoise(p*3.1+9.)-.5),(vnoise(p*1.1+40.)-.5))*2.;
        sai(g3(uv+w*a*U/R));
      }
    `,
  },
  Máscara: { p: [], cores: ['#ffffff', '#000000'], g: `void main(){ sai(k1); }` },
  CRT: {
    p: [F('Linhas', 'a', 0, 1, 0.01, 0.5)],
    g: `
      void main() {
        float e=.004;
        vec3 k=vec3(g3(uv+vec2(e,0.)).r,g3(uv).g,g3(uv-vec2(e,0.)).b);
        float y=uv.y*R.y/U;
        vec2 q=(uv-C.xy)/C.zw;
        float v=pow(16.*q.x*q.y*(1.-q.x)*(1.-q.y),.18);
        sai(k*(1.-a*(.5+.5*sin(y*1.1)))*1.18*mix(.8,1.,v));
      }
    `,
  },
};
export const paramsSub = nome => {
  const s = SUB[nome];
  return s
    ? [
        faixa('forca', 'Força do efeito', 0, 100, 1, 100, '%'),
        ...s.p,
        ...(s.cores ? [cor('k1', 'Cor da frente', s.cores[0]), cor('k2', 'Cor do fundo', s.cores[1])] : []),
      ]
    : [];
};
import { hex } from '../motor/motor.js';
/** Aplica o filtro 'nome' na região [x,y,w,h] (uv) de 'src', escrevendo em 'destino'. */
export function aplicarSub(ctx, nome, v, C, destino, src, circulo = false) {
  const s = SUB[nome];
  if (!s) return;
  const val = Object.fromEntries(paramsSub(nome).map(p => [p.k, v?.[p.k] ?? p.d]));
  for (const k of ['k1', 'k2']) if (val[k]) val[k] = hex(val[k]);
  const x0 = Math.max(0, Math.round(C[0] * ctx.w)),
    y0 = Math.max(0, Math.round(C[1] * ctx.h)),
    x1 = Math.min(ctx.w, Math.round((C[0] + C[2]) * ctx.w)),
    y1 = Math.min(ctx.h, Math.round((C[1] + C[3]) * ctx.h));
  if (x1 <= x0 || y1 <= y0) return;
  ctx.mips(src);
  ctx.m.passe(
    cab + s.g,
    { T: src, U: ctx.u, C, forma: circulo ? 1 : 0, A: ctx.m.glifos(' .:-=+*#%@', { q: 64, escala: 0.95, peso: '700' }), ...val },
    destino,
    { regiao: [x0, y0, x1 - x0, y1 - y0], mistura: true },
  );
}
