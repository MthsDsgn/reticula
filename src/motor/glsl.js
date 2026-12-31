// Biblioteca GLSL comum a todos os efeitos.
// Convenção: uv (0,0) = canto superior esquerdo da imagem; y cresce para baixo.
export const VERTICE = `#version 300 es
in vec2 pos; out vec2 uv;
void main(){ uv = pos*.5+.5; gl_Position = vec4(pos,0.,1.); }`;

export const COMUM = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
in vec2 uv; out vec4 o;
uniform sampler2D T;   // entrada do efeito
uniform vec2 R;        // resolução de saída em pixels
uniform float U;       // unidade: 1.0 = 1/1000 do maior lado (mantém prévia = exportação)
#define PI 3.14159265359
#define TAU 6.28318530718
float lum(vec3 c){ return dot(c, vec3(.299,.587,.114)); }
float sat1(float x){ return clamp(x,0.,1.); }
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,s,-s,c); }
float h11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
vec3 h32(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vnoise(p); p=rot(.5)*p*2.03+17.1; a*=.5; } return s; }
vec3 rgb2hsv(vec3 c){ vec4 K=vec4(0.,-1./3.,2./3.,-1.); vec4 p=mix(vec4(c.bg,K.wz),vec4(c.gb,K.xy),step(c.b,c.g));
  vec4 q=mix(vec4(p.xyw,c.r),vec4(c.r,p.yzx),step(p.x,c.r)); float d=q.x-min(q.w,q.y); float e=1e-6;
  return vec3(abs(q.z+(q.w-q.y)/(6.*d+e)), d/(q.x+e), q.x); }
vec3 hsv2rgb(vec3 c){ vec3 p=abs(fract(c.xxx+vec3(1.,2./3.,1./3.))*6.-3.); return c.z*mix(vec3(1.),clamp(p-1.,0.,1.),c.y); }
vec3 lin2srgb(vec3 c){ c=max(c,0.); return mix(12.92*c, 1.055*pow(c,vec3(1./2.4))-.055, step(.0031308,c)); }
vec3 srgb2lin(vec3 c){ return mix(c/12.92, pow((c+.055)/1.055,vec3(2.4)), step(.04045,c)); }
vec3 oklch(float L,float C,float h){ float a=C*cos(h), b=C*sin(h);
  float l=L+.3963377774*a+.2158037573*b, m=L-.1055613458*a-.0638541728*b, s=L-.0894841775*a-1.2914855480*b;
  l=l*l*l; m=m*m*m; s=s*s*s;
  return vec3(4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.7076147010*s); }
vec3 oklchS(float L,float C,float h){ for(int i=0;i<10;i++){ vec3 c=oklch(L,C,h); if(all(greaterThanEqual(c,vec3(-.002)))&&all(lessThanEqual(c,vec3(1.002)))) break; C*=.88; } return lin2srgb(clamp(oklch(L,C,h),0.,1.)); }
vec2 espelha(vec2 u){ return 1.-abs(1.-mod(u,2.)); }
vec4 S(vec2 u){ return texture(T, clamp(u, .5/R, 1.-.5/R)); }
vec4 SL(vec2 u,float l){ return textureLod(T, clamp(u,0.,1.), max(l,0.)); }
// média da célula de 'c' pixels centrada em u (exige mipmaps)
vec4 media(vec2 u, vec2 c){ vec4 s=vec4(0.); float l=log2(max(max(c.x,c.y)/3.,1.));
  for(int y=0;y<3;y++)for(int x=0;x<3;x++) s+=SL(u+(vec2(x,y)-1.)/3.*c/R,l); return s/9.; }
float cobre(float d){ return clamp(.5-d,0.,1.); }           // SDF em pixels -> cobertura com antisserrilhado
float sdCaixa(vec2 p, vec2 b){ vec2 d=abs(p)-b; return length(max(d,0.))+min(max(d.x,d.y),0.); }
vec3 rampa(vec3 g[8], int n, float t){ t=sat1(t)*float(n-1); int i=min(int(t),n-2); return mix(g[i],g[i+1],t-float(i)); }
`;

/** Declara automaticamente um uniform p_<chave> para cada parâmetro do efeito. */
export function declarar(params) {
  return (params || [])
    .map(p => {
      if (p.t === 'grad') return `uniform vec3 p_${p.k}[8]; uniform int p_${p.k}_n;`;
      if (p.t === 'cor') return `uniform vec3 p_${p.k};`;
      if (p.t === 'texto' || p.t === 'dado' || p.t === 'imagem' || p.t === 'grupo') return '';
      return `uniform float p_${p.k};`;
    })
    .join('\n');
}
