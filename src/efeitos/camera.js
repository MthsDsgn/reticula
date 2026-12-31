import { faixa, opcoes, cor, grupo, oculto } from '../motor/contexto.js';
const L = l => p => p.lente === l,
  OP = L('Olho de peixe'),
  NV = L('Visão noturna'),
  PD = L('Máscara');
const GLSL = `
  uniform sampler2D B;
  float inv(float r, float m) {
    int p=int(p_proj);
    if(p==0) return 2.*asin(sat1(r*sin(m*.5)));
    if(p==1) return r*m;
    if(p==2) return 2.*atan(r*tan(m*.5));
    return asin(sat1(r*sin(min(m,PI*.5))));
  }
  vec4 fonte(vec2 c) {
    vec2 u=c/min(R.x,R.y)+.5*R/min(R.x,R.y);
    u=u*min(R.x,R.y)/R;
    vec4 k=texture(B,clamp(u,0.,1.));
    vec2 e=abs(u-.5)-.5;
    k.a*=1.-smoothstep(0.,2./min(R.x,R.y),max(e.x,e.y));
    return k;
  }
  vec3 vinh(vec3 c,float r) { return c*(1.-p_vinheta*smoothstep(p_vinTam*.45,p_vinTam*.45+.65,r)); }
  float hud(vec2 c,float mi) {
    float s=p_hudTam/100.*.32*mi, t=max(1.,mi*.0022), l=mi*.045;
    vec2 a=abs(c);
    float d=1e4;
    vec2 b=vec2(s*1.02,s*.66);
    d=min(d,sdCaixa(a-vec2(b.x-l*.5,b.y),vec2(l*.5,t*.5)));
    d=min(d,sdCaixa(a-vec2(b.x,b.y-l*.5),vec2(t*.5,l*.5)));
    if(int(p_hud)==2) {
      vec2 q=c-vec2(0.,b.y*.93);
      float w=b.x*1.5;
      float n=24.;
      float x=(q.x/w+.5)*n;
      float i=floor(x);
      float on=step(0.,i)*step(i,n-1.);
      float al=(mod(i,6.)<.5?1.:.55)*mi*.009;
      if(i<n*.42) d=min(d,mix(1e4,sdCaixa(vec2((fract(x)-.5)*w/n,q.y),vec2(w/n*.3,al)),on));
      else d=min(d,mix(1e4,sdCaixa(vec2((fract(x)-.5)*w/n,q.y),vec2(t*.5,al)),on));
    }
    return cobre(d);
  }
  vec3 termico(int m,float v) {
    if(m==5) return v<.35?mix(vec3(.05,0.,.1),vec3(.6,.13,.17),v/.35):v<.62?mix(vec3(.6,.13,.17),vec3(1.,.62,.3),(v-.35)/.27):mix(vec3(1.,.62,.3),vec3(1.,.98,.9),(v-.62)/.38);
    return v<.35?mix(vec3(0.,.02,.1),vec3(.03,.22,.45),v/.35):v<.62?mix(vec3(.03,.22,.45),vec3(.2,.84,.95),(v-.35)/.27):mix(vec3(.2,.84,.95),vec3(.93,1.,1.),(v-.62)/.38);
  }
  void main() {
    vec2 c=(uv-.5)*R;
    float mi=min(R.x,R.y);
    int L=int(p_lente);
    vec4 k;
    float tr=p_transp;
    if(L==0) {
      bool ret=int(p_forma)==1;
      float RR=ret?length(R)*.5:mi*.5;
      float r=length(c)/RR;
      vec2 d=c/max(length(c),1e-3);
      float m=radians(p_fov)*.5;
      float esc=mix(1.,.32,p_zoom);
      vec3 col;
      float al=0.;
      float mt=min(m,1.45);
      for(int i=0;i<3;i++) {
        float f=1.+(float(i)-1.)*p_ca/100.*.055*r;
        float th=min(inv(min(r,1.)*f,m),1.52);
        float s=tan(th*mt/m)/tan(mt)*esc*(ret?min(1.,mi/length(R)*1.35):.98);
        vec4 a=fonte(d*s*(ret?length(R)*.5:mi*.5));
        col[i]=mix(p_fundo[i],a[i],a.a);
        al=max(al,a.a);
      }
      float br=p_borda*.5+.001;
      float mk=ret?1.:1.-smoothstep(1.-br-1./RR,1.+.5/RR,r);
      col=vinh(col,r);
      o=vec4(mix(p_fundo,col,mk),mix(1.-tr,1.,mk));
      return;
    }
    if(L==1) {
      k=texture(B,uv);
      int m=int(p_modo);
      float v=lum(k.rgb);
      v=m<=2?1.-exp(-v*p_ganho/100.*3.):sat1((v-.42)*1.35+.5)*p_ganho/100.;
      v=pow(sat1(v),m<=2?.85:1.);
      if(m<=2) v=mix(.02,.97,v);
      vec2 g=floor(uv*R/max(1.,U*1.2));
      float n=(h21(g+p_quadro*3.1+3.)+h21(g+p_quadro*3.1+91.)-1.);
      v+=n*p_grao/100.*.2*(.4+.6*(1.-v));
      vec3 col;
      if(m==0) col=mix(vec3(0.,.05,.012),vec3(.13,.93,.31),v)+vec3(.35,.1,.3)*max(v-.82,0.);
      else if(m==1) col=vec3(v);
      else if(m==2) col=mix(vec3(.05,.025,.03),vec3(1.,.83,.77),v);
      else if(m==3) col=vec3(v);
      else if(m==4) col=vec3(1.-v);
      else col=termico(m,sat1(v));
      float ln=sin(uv.y*R.y/max(U*7.5,3.)*TAU)*.5+.5;
      col*=1.-min(.95,p_linhas/100.*1.25)*ln;
      int oc=int(p_ocular);
      float mk=1.;
      if(oc==1) mk=1.-smoothstep(-mi*.012,mi*.004,length(c)-mi*.478);
      if(oc==2) {
        float rr=min(mi*.32,R.x*.27);
        float dx=rr*.76;
        float d=min(length(c-vec2(dx,0.)),length(c+vec2(dx,0.)))-rr;
        mk=1.-smoothstep(-mi*.012,mi*.004,d);
      }
      if(int(p_hud)>0) col=mix(col,vec3(1.),hud(c,mi)*p_hudOp/100.*.9);
      o=vec4(mix(vec3(0.),col,mk),max(k.a,1.-mk));
      return;
    }
    k=texture(B,uv);
    vec2 q=(uv-.5-vec2(p_px,p_py))*R/mi;
    q=rot(-radians(p_giro))*q/max(p_tam,.01);
    int s=int(p_mascara);
    float d=-1.;
    if(s==0) d=length(q)-.47;
    if(s==1) { vec2 e=q/vec2(.48,.3); d=(length(e)-1.)*.3; }
    if(s==2) { d=sdCaixa(q,vec2(.44,.2)-.12)-.12; }
    if(s==3) {
      float c1=length(q-vec2(0.,-.14))-.2;
      float hw=mix(.06,.15,sat1((q.y+.1)/.5));
      d=min(c1,max(abs(q.x)-hw,max(-q.y-.14,q.y-.42)));
    }
    float bl=p_borda*.35+.0015/max(p_tam,.01);
    float mk=s==4?1.:1.-smoothstep(-bl,.0008,d);
    vec3 col=vinh(k.rgb,length((uv-.5)*R)/mi*1.6);
    o=vec4(mix(p_fundo,col,mk),mix(1.-tr,k.a,mk));
  }
`;
export default {
  id: 'camera',
  nome: 'Câmera',
  ref: 'Camera',
  cat: 'Distorção',
  desc: 'Olho de peixe, visão noturna, câmera térmica e máscaras de visor.',
  params: [
    opcoes('lente', 'Lente', ['Olho de peixe', 'Visão noturna', 'Máscara'], 'Olho de peixe'),
    opcoes('proj', 'Projeção', ['Equissólida', 'Equidistante', 'Estereográfica', 'Ortográfica'], 'Equissólida', OP),
    opcoes('forma', 'Moldura', ['Circular', 'Retangular'], 'Circular', OP),
    faixa('fov', 'Campo de visão', 45, 160, 1, 132, '°', OP),
    faixa('zoom', 'Zoom', 0, 1, 0.01, 0, '', OP),
    faixa('ca', 'Aberração cromática', 0, 100, 1, 0, '%', OP),
    faixa('desf', 'Desfoque da lente', 0, 6, 0.1, 0, ' px', OP),
    opcoes(
      'modo',
      'Modo de imagem',
      ['Fósforo verde', 'Monocromático', 'Infravermelho próximo', 'Quente em branco', 'Quente em preto', 'Térmico ferro', 'Térmico ártico'],
      'Fósforo verde',
      NV,
    ),
    opcoes('ocular', 'Ocular', ['Tela cheia', 'Monóculo', 'Binóculo'], 'Tela cheia', NV),
    faixa('ganho', 'Ganho do sensor', 10, 200, 1, 100, '%', NV),
    faixa('grao', 'Grão do sensor', 0, 100, 1, 45, '%', NV),
    faixa('linhas', 'Linhas de varredura', 0, 100, 1, 15, '%', NV),
    opcoes('hud', 'Marcação na tela', ['Desligada', 'Cantos', 'Fotômetro'], 'Cantos', NV),
    faixa('hudOp', 'Opacidade da marcação', 0, 100, 1, 70, '%', NV),
    faixa('hudTam', 'Tamanho da marcação', 50, 100, 1, 85, '%', NV),
    opcoes('mascara', 'Formato', ['Círculo', 'Oval', 'Visor', 'Fechadura', 'Nenhum'], 'Círculo', PD),
    faixa('px', 'Posição X', -0.5, 0.5, 0.01, 0, '', PD),
    faixa('py', 'Posição Y', -0.5, 0.5, 0.01, 0, '', PD),
    faixa('tam', 'Tamanho', 0.3, 2, 0.01, 1, '', PD),
    faixa('giro', 'Rotação', -180, 180, 1, 0, '°', PD),
    grupo('Bordas'),
    faixa('vinheta', 'Vinheta', 0, 1, 0.01, 0, '', p => !NV(p)),
    faixa('vinTam', 'Tamanho da vinheta', 0.3, 1, 0.01, 0.8, '', p => !NV(p)),
    faixa('borda', 'Suavizar borda', 0, 1, 0.01, 0, '', p => !NV(p)),
    cor('fundo', 'Fundo', '#000000', p => !NV(p)),
    { t: 'chave', k: 'transp', n: 'Fundo transparente', d: false, q: p => !NV(p) },
    oculto('quadro'),
  ],
  anima: (v, t) => ({ quadro: Math.floor(t * 24) }),
  mexe: v => v.grao > 0 && v.lente === 'Visão noturna',
  alca: { x: 'px', y: 'py', de: v => v + 0.5, para: v => v - 0.5, q: PD },
  modelos: [
    ['Skate anos 90', { fov: 150, vinheta: 0.5, ca: 25 }],
    ['Tela toda', { forma: 'Retangular', fov: 140 }],
    ['Fósforo verde', { lente: 'Visão noturna', ocular: 'Monóculo' }],
    ['Térmica', { lente: 'Visão noturna', modo: 'Térmico ferro', hud: 'Fotômetro' }],
    ['Fechadura', { lente: 'Máscara', mascara: 'Fechadura', tam: 1.3 }],
  ],
  render(ctx) {
    const d = ctx.p.lente === 'Olho de peixe' ? ctx.p.desf : 0;
    return ctx.passe(GLSL, { B: d > 0 ? ctx.desfocar(ctx.src, d * ctx.u) : ctx.src });
  },
};
