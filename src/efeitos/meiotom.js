import { faixa, opcoes, chave, cor, semente, grupo } from '../motor/contexto.js';
const FORMAS = ['Quadrado', 'Círculo', 'Cruz', 'Triângulo', 'Linha', 'Espiral', 'Hexágono', 'Anel', 'Traço', 'Polar', 'Cápsula', 'Coração'];

/** Distribuição em girassol: grade auxiliar que guarda, por quadro de 0,6 célula, o ponto que cai nele. */
function girassol(ctx, larg, alt) {
  const b = 0.6,
    gw = Math.ceil(larg / b) + 2,
    gh = Math.ceil(alt / b) + 2,
    d = new Float32Array(gw * gh * 2).fill(-99),
    cx = larg / 2,
    cy = alt / 2,
    rmax = Math.hypot(cx, cy) + 1,
    n = Math.ceil(Math.PI * rmax * rmax),
    au = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const r = Math.sqrt((i + 0.5) / Math.PI),
      x = cx + r * Math.cos(i * au),
      y = cy + r * Math.sin(i * au),
      gx = Math.floor(x / b) + 1,
      gy = Math.floor(y / b) + 1;
    if (gx >= 0 && gy >= 0 && gx < gw && gy < gh) {
      const k = (gy * gw + gx) * 2;
      d[k] = x;
      d[k + 1] = y;
    }
  }
  return ctx.dados(d, gw, gh, 'rg32f');
}
const GLSL = `
  uniform sampler2D F, G;
  uniform float cel;
  float valor(vec2 c, out vec4 m) {
    m=media(c*cel/R, vec2(cel));
    float v=lum(m.rgb)*m.a;
    if(p_inverter>.5) v=1.-v;
    if(p_limiarOn>.5) v=step(p_limiar,v);
    return v;
  }
  float ponto2(vec2 v) { return dot(v,v); }
  float coracao(vec2 p) {
    p.y=-p.y;
    p.x=abs(p.x);
    p=p*1.05+vec2(0.,.55);
    if(p.y+p.x>1.) return length(p-vec2(.25,.75))-.35355;
    return sqrt(min(ponto2(p-vec2(0.,1.)),ponto2(p-.5*max(p.x+p.y,0.))))*sign(p.x-p.y);
  }
  float tri(vec2 p) {
    const float k=1.7320508;
    p.x=abs(p.x)-1.;
    p.y=-p.y+1./k;
    if(p.x+k*p.y>0.) p=vec2(p.x-k*p.y,-k*p.x-p.y)*.5;
    p.x-=clamp(p.x,-2.,0.);
    return -length(p)*sign(p.y);
  }
  float hexa(vec2 p) { p=abs(p.yx); return max(dot(p,vec2(.5,.8660254)),p.x)-.8660254; }
  float forma(int f, vec2 l, float s, vec2 id) { // l e s em células; devolve SDF em células
    vec2 q=rot(-radians(p_rotacao))*l;
    if(f==0) return sdCaixa(q,vec2(s));
    if(f==2) return min(sdCaixa(q,vec2(s*.56,s*.19)),sdCaixa(q,vec2(s*.19,s*.56)));
    if(f==3) return tri(q/max(s,1e-3)-vec2(0.,.12))*s;
    if(f==4) return abs(q.y)-s*.5;
    if(f==7) return abs(length(q)-s*.72)-s*.28;
    if(f==8) {
      float a=floor(h21(id+3.7)*8.)*PI/8.;
      vec2 t=rot(a)*q;
      return abs(t.y)-s*.5;
    }
    if(f==10) return sdCaixa(q,vec2(s*.55,0.))-s*.42;
    if(f==11) return coracao(q/max(s*1.35,1e-3))*s*1.35;
    if(f==6) return hexa(q/max(s*1.05,1e-3))*s*1.05;
    return length(q)-s;
  }
  void main() {
    int f=int(p_forma);
    vec2 q=uv*R/cel;
    float v=0., cob=0.;
    vec4 m=vec4(0.);
    vec2 id=floor(q);
    if(f==5) {
      vec2 b=floor(q/.6)+1.;
      float best=-1e3;
      for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++) {
        ivec2 k=ivec2(b)+ivec2(x,y);
        ivec2 z=textureSize(G,0);
        if(k.x<0||k.y<0||k.x>=z.x||k.y>=z.y) continue;
        vec2 c=texelFetch(G,k,0).xy;
        if(c.x<-9.) continue;
        float dl=length(q-c);
        if(dl>1.2) continue;
        vec4 mm;
        float vv=valor(c,mm);
        float e=vv*p_escala-dl;
        if(e>best) {
          best=e;
          v=vv;
          m=mm;
          id=floor(c*7.);
        }
      }
      cob=v>0.?cobre(-best*cel):0.;
    } else if(f==9) {
      vec2 c=q-R/cel*.5;
      float r=length(c)/1.5;
      float fr=abs(fract(r)-.5);
      m=media(uv,vec2(cel*.6));
      v=lum(m.rgb)*m.a;
      if(p_inverter>.5)v=1.-v;
      if(p_limiarOn>.5) v=step(p_limiar,v);
      id=vec2(floor(r));
      cob=cobre((fr-v*p_escala)*cel*1.5);
    } else if(f==6) {
      float h=.8660254, best=1e3, l0=floor(q.y/h);
      for(int j=-1;j<=1;j++) {
        float ln=l0+float(j), off=mod(ln,2.)*.5;
        vec2 c=vec2(floor(q.x-off)+.5+off,(ln+.5)*h);
        for(int i=-1;i<=1;i++) {
          vec2 cc=c+vec2(i,0);
          vec4 mm;
          float vv=valor(cc,mm);
          float e=forma(6,q-cc,vv*p_escala,cc);
          if(e<best) {
            best=e;
            v=vv;
            m=mm;
            id=cc*2.;
          }
        }
      }
      cob=v>0.?cobre(best*cel):0.;
    } else {
      vec2 c=id+.5;
      v=valor(c,m);
      cob=v>0.?cobre(forma(f,q-c,v*p_escala,id)*cel):0.;
    }
    vec3 tinta=p_cor;
    int mc=int(p_modoCor);
    if(mc==1) tinta=m.rgb;
    if(mc==2) tinta=hsv2rgb(vec3(h21(id+p_semente*13.),mix(.5,1.,h21(id+5.)),mix(.55,1.,h21(id+9.))));
    if(mc==3) { float t=p_inverterTons>.5?1.-v:v; tinta=mix(p_sombras,p_altas,t); }
    vec4 fundo=vec4(p_fundo,p_transparente>.5?0.:1.);
    if(p_quadriculado>.5) {
      vec2 g=abs(fract(q)-.5);
      float k=cobre((.5-max(g.x,g.y))*cel-.1)*.22;
      fundo=vec4(mix(fundo.rgb,p_cor,k),max(fundo.a,k));
    }
    if(p_sobrepor>.5) {
      vec4 org=texture(F,uv);
      float a=org.a*p_opOriginal/100.;
      fundo=vec4(mix(fundo.rgb,org.rgb,a),max(fundo.a,a));
    }
    float a=cob+fundo.a*(1.-cob);
    o=vec4(a>0.?(tinta*cob+fundo.rgb*fundo.a*(1.-cob))/a:p_fundo,a);
  }
`;
export default {
  id: 'meiotom',
  nome: 'Meio-tom',
  ref: 'ToneKit',
  cat: 'Impressão',
  desc: 'Retícula de pontos, linhas e formas cujo tamanho segue a luz da imagem.',
  params: [
    opcoes('forma', 'Forma', FORMAS, 'Círculo'),
    faixa('amostra', 'Amostras no menor lado', 6, 260, 1, 60),
    faixa('escala', 'Escala', 0, 1.2, 0.01, 0.56),
    faixa('rotacao', 'Rotação da forma', 0, 360, 1, 0, '°'),
    chave('inverter', 'Inverter luz', false),
    chave('limiarOn', 'Modo de limiar', false),
    faixa('limiar', 'Limiar', 0, 1, 0.01, 0.5, '', p => p.limiarOn),
    grupo('Cor'),
    opcoes('modoCor', 'Cor dos pontos', ['Sólida', 'Original', 'Aleatória', 'Mapa de tons'], 'Sólida'),
    cor('cor', 'Tinta', '#ffffff', p => p.modoCor === 'Sólida' || p.quadriculado),
    semente('semente', 'Semente', 1, p => p.modoCor === 'Aleatória'),
    cor('sombras', 'Sombras', '#2b1a6b', p => p.modoCor === 'Mapa de tons'),
    cor('altas', 'Altas luzes', '#ffb199', p => p.modoCor === 'Mapa de tons'),
    chave('inverterTons', 'Inverter tons', false, p => p.modoCor === 'Mapa de tons'),
    grupo('Fundo'),
    chave('transparente', 'Fundo transparente', false),
    cor('fundo', 'Cor de fundo', '#000000', p => !p.transparente),
    chave('quadriculado', 'Quadriculado de apoio', false),
    chave('sobrepor', 'Sobrepor original', false),
    faixa('opOriginal', 'Opacidade do original', 0, 100, 1, 100, '%', p => p.sobrepor),
    faixa('desfoque', 'Desfoque do original', 0, 40, 0.5, 0, '', p => p.sobrepor),
  ],
  modelos: [
    ['Jornal', { forma: 'Círculo', amostra: 120, escala: 0.62, cor: '#141210', fundo: '#efe8d8', inverter: true }],
    ['Pop art', { amostra: 46, escala: 0.7, modoCor: 'Mapa de tons', fundo: '#101033' }],
    ['Linhas', { forma: 'Linha', amostra: 80, escala: 0.9 }],
    ['Girassol', { forma: 'Espiral', amostra: 80, escala: 0.62 }],
    ['Cores reais', { modoCor: 'Original', amostra: 90, escala: 0.62 }],
  ],
  render(ctx) {
    const cel = Math.min(ctx.w, ctx.h) / ctx.p.amostra;
    ctx.mips();
    const F = ctx.p.sobrepor ? ctx.desfocar(ctx.src, ctx.p.desfoque * ctx.u) : ctx.src;
    const G = ctx.p.forma === 'Espiral' ? girassol(ctx, ctx.w / cel, ctx.h / cel) : ctx.src;
    return ctx.passe(GLSL, { F, G, cel });
  },
};
