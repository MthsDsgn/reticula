import { VERTICE, COMUM, declarar } from './glsl.js';

const hex = h => {
  const n = parseInt(h.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
export { hex };

/**
 * Motor de processamento em GPU (WebGL2; no Windows roda sobre Direct3D 11).
 * Tudo é calculado em RGBA de 16 bits por canal em ponto flutuante quando a placa permite.
 */
export class Motor {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = (this.gl = canvas.getContext('webgl2', {
      antialias: false,
      premultipliedAlpha: false,
      alpha: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    }));
    if (!gl) throw new Error('Esta placa de vídeo não oferece WebGL2.');
    this.flutuante = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    gl.getExtension('OES_texture_float_linear');
    this.maximo = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));
    this.programas = new Map();
    this.livres = [];
    this.glifosCache = new Map();
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.disable(gl.DITHER);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.pixelStorei(gl.PACK_ALIGNMENT, 1);
    canvas.addEventListener('webglcontextlost', e => {
      e.preventDefault();
      this.perdido = true;
      this.aoPerder?.();
    });
  }
  /** Com a placa caída, o WebGL devolve pixels vazios sem reclamar. Aqui isso vira erro. */
  conferir() {
    if (this.perdido || this.gl.isContextLost()) throw new Error('a placa de vídeo reiniciou');
  }
  get placa() {
    const gl = this.gl,
      e = gl.getExtension('WEBGL_debug_renderer_info');
    return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'GPU';
  }

  programa(fs, params) {
    const chave = fs;
    let p = this.programas.get(chave);
    if (p) return p;
    this.conferir();
    const gl = this.gl,
      src = COMUM + declarar(params) + '\n' + fs;
    const c = (t, s) => {
      const h = gl.createShader(t);
      gl.shaderSource(h, s);
      gl.compileShader(h);
      if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) {
        this.conferir();
        const log = gl.getShaderInfoLog(h);
        const n = +(/ERROR: \d+:(\d+)/.exec(log)?.[1] || 0);
        throw new Error(
          'Shader: ' +
            log +
            '\n' +
            s
              .split('\n')
              .slice(Math.max(0, n - 3), n + 2)
              .join('\n'),
        );
      }
      return h;
    };
    const pr = gl.createProgram();
    gl.attachShader(pr, c(gl.VERTEX_SHADER, VERTICE));
    gl.attachShader(pr, c(gl.FRAGMENT_SHADER, src));
    gl.bindAttribLocation(pr, 0, 'pos');
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) {
      this.conferir();
      throw new Error('Link: ' + gl.getProgramInfoLog(pr));
    }
    const us = [];
    for (let i = 0; i < gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS); i++) {
      const a = gl.getActiveUniform(pr, i);
      const n = a.name.replace('[0]', '');
      us.push({ n, t: a.type, s: a.size, l: gl.getUniformLocation(pr, a.name) });
    }
    p = { pr, us };
    this.programas.set(chave, p);
    return p;
  }

  /** Textura de trabalho reutilizável. tipo: cor (com mipmaps) | exato (sem interpolar) | leve (8 bits, para guardar quadros). */
  alvo(w, h, tipo = 'cor') {
    const i = this.livres.findIndex(a => a.w === w && a.h === h && a.tipo === tipo);
    if (i >= 0) {
      const a = this.livres.splice(i, 1)[0];
      a.mips = false;
      return a;
    }
    const gl = this.gl,
      tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    const niveis = tipo === 'cor' ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1;
    gl.texStorage2D(gl.TEXTURE_2D, niveis, this.flutuante && tipo !== 'leve' ? gl.RGBA16F : gl.RGBA8, w, h);
    this.amostragem(tipo === 'exato' ? gl.NEAREST : gl.LINEAR);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fb, w, h, tipo, mips: false };
  }
  amostragem(f, min = f) {
    const gl = this.gl;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  soltar(a) {
    if (a?.fb && !this.livres.includes(a)) {
      this.livres.push(a);
      if (this.livres.length > 14) this.apagar(this.livres.shift());
    }
  }
  apagar(a) {
    if (!a) return;
    this.gl.deleteTexture(a.tex);
    if (a.fb) this.gl.deleteFramebuffer(a.fb);
  }
  esvaziar() {
    this.livres.splice(0).forEach(a => this.apagar(a));
  }

  /** Imagem, canvas ou bitmap -> textura (mantém 16 bits quando o arquivo tem). */
  textura(fonte, { suave = true } = {}) {
    const gl = this.gl,
      tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.BROWSER_DEFAULT_WEBGL);
    const canvas = fonte instanceof HTMLCanvasElement || (typeof OffscreenCanvas !== 'undefined' && fonte instanceof OffscreenCanvas);
    if (this.flutuante && !canvas) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, fonte);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, fonte);
    const w = fonte.videoWidth || fonte.naturalWidth || fonte.width,
      h = fonte.videoHeight || fonte.naturalHeight || fonte.height;
    this.amostragem(suave ? gl.LINEAR : gl.NEAREST);
    return { tex, w, h, mips: false, ...(fonte.videoWidth ? { video: true, url: fonte.src, duracao: fonte.duration } : {}) };
  }
  /** Troca o conteúdo de uma textura pelo quadro atual do vídeo. */
  quadro(t, video) {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, t.tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      this.flutuante ? gl.RGBA16F : gl.RGBA8,
      gl.RGBA,
      this.flutuante ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE,
      video,
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    t.mips = false;
  }
  /** Dados numéricos -> textura. fmt: r8 | rgba8 | r16i | rg32f */
  dados(arr, w, h, fmt, suave = false) {
    const gl = this.gl,
      F = {
        r8: [gl.R8, gl.RED, gl.UNSIGNED_BYTE],
        rgba8: [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE],
        r16i: [gl.R16I, gl.RED_INTEGER, gl.SHORT],
        rg32f: [gl.RG32F, gl.RG, gl.FLOAT],
      }[fmt];
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, F[0], w, h, 0, F[1], F[2], arr);
    this.amostragem(suave ? gl.LINEAR : gl.NEAREST);
    return { tex, w, h, mips: false };
  }
  mipmaps(t) {
    if (t.mips) return t;
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, t.tex);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    t.mips = true;
    return t;
  }

  /** Executa um shader de tela cheia. regiao = [x,y,w,h] em pixels limita a escrita. */
  passe(fs, uniforms, destino, { params, regiao, mistura } = {}) {
    const gl = this.gl,
      p = this.programa(fs, params);
    gl.useProgram(p.pr);
    const w = destino ? destino.w : gl.drawingBufferWidth,
      h = destino ? destino.h : gl.drawingBufferHeight;
    gl.bindFramebuffer(gl.FRAMEBUFFER, destino ? destino.fb : null);
    gl.viewport(0, 0, w, h);
    const U = { R: [w, h], ...uniforms };
    let un = 0;
    for (const u of p.us) {
      let v = U[u.n];
      if (v === undefined) {
        if (/^p_.*_n$/.test(u.n)) v = 2;
        else continue;
      }
      switch (u.t) {
        case gl.SAMPLER_2D:
        case gl.INT_SAMPLER_2D:
          gl.activeTexture(gl.TEXTURE0 + un);
          gl.bindTexture(gl.TEXTURE_2D, v.tex);
          gl.uniform1i(u.l, un++);
          break;
        case gl.FLOAT:
          u.s > 1 ? gl.uniform1fv(u.l, v) : gl.uniform1f(u.l, +v);
          break;
        case gl.INT:
        case gl.BOOL:
          gl.uniform1i(u.l, +v);
          break;
        case gl.FLOAT_VEC2:
          gl.uniform2fv(u.l, v);
          break;
        case gl.FLOAT_VEC3:
          gl.uniform3fv(u.l, v);
          break;
        case gl.FLOAT_MAT3:
          gl.uniformMatrix3fv(u.l, false, v);
          break;
        case gl.FLOAT_VEC4:
          gl.uniform4fv(u.l, v);
          break;
      }
    }
    gl.activeTexture(gl.TEXTURE0);
    if (regiao) {
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(...regiao.map(Math.round));
    }
    if (mistura) {
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (regiao) gl.disable(gl.SCISSOR_TEST);
    if (mistura) gl.disable(gl.BLEND);
    if (destino) {
      destino.mips = false;
      if (destino.tipo === 'cor') {
        gl.bindTexture(gl.TEXTURE_2D, destino.tex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      }
    }
    return destino;
  }

  /** Espera a GPU terminar (para medir tempo real). */
  sincronizar() {
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, null);
    this.gl.readPixels(0, 0, 1, 1, this.gl.RGBA, this.gl.UNSIGNED_BYTE, new Uint8Array(4));
  }
  /** Lê uma textura do motor como bytes RGBA (linha 0 = topo). */
  ler(a) {
    const gl = this.gl,
      t = a.fb && !this.flutuante ? a : this.passe(COPIA8, { T: a }, this.alvo8(a.w, a.h));
    const b = new Uint8Array(a.w * a.h * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
    gl.readPixels(0, 0, a.w, a.h, gl.RGBA, gl.UNSIGNED_BYTE, b);
    this.conferir();
    return b;
  }
  alvo8(w, h) {
    const gl = this.gl;
    if (this._a8 && this._a8.w === w && this._a8.h === h) return this._a8;
    this.apagar(this._a8);
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
    this.amostragem(gl.NEAREST);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return (this._a8 = { tex, fb, w, h, tipo: 'a8' });
  }
  /** Lê em ponto flutuante, por faixas, para exportação de 16 bits. */
  ler16(a) {
    const gl = this.gl,
      saida = new Uint16Array(a.w * a.h * 4);
    if (!this.flutuante) {
      const b = this.ler(a);
      for (let i = 0; i < b.length; i++) saida[i] = b[i] * 257;
      return saida;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, a.fb);
    const passo = 256,
      f = new Float32Array(a.w * passo * 4);
    for (let y = 0; y < a.h; y += passo) {
      const n = Math.min(passo, a.h - y);
      gl.readPixels(0, y, a.w, n, gl.RGBA, gl.FLOAT, f);
      const k = y * a.w * 4;
      for (let i = 0; i < a.w * n * 4; i++) {
        const v = f[i];
        saida[k + i] = v <= 0 ? 0 : v >= 1 ? 65535 : (v * 65535 + 0.5) | 0;
      }
    }
    this.conferir();
    return saida;
  }

  /** Redimensiona com Lanczos-3 separável (com suavização correta ao reduzir). */
  redimensionar(t, w, h) {
    const m = this.alvo(w, t.h),
      d = this.alvo(w, h);
    this.passe(LANCZOS, { T: t, tam: [t.w, t.h], eixo: [1, 0], raz: t.w / w }, m);
    this.passe(LANCZOS, { T: m, tam: [w, t.h], eixo: [0, 1], raz: t.h / h }, d);
    this.soltar(m);
    return d;
  }

  /** Atlas de glifos: cada caractere em um quadro de 'q' px. Canal vermelho = cobertura. */
  glifos(chars, { fonte = 'monospace', peso = '600', q = 96, escala = 0.78, prop = 1 } = {}) {
    const chave = [chars, fonte, peso, q, escala, prop].join('|');
    let g = this.glifosCache.get(chave);
    if (g) return g;
    const l = [...chars],
      qh = Math.round(q * prop),
      col = Math.min(l.length, 16),
      lin = Math.ceil(l.length / 16),
      c = document.createElement('canvas');
    c.width = col * q;
    c.height = lin * qh;
    const x = c.getContext('2d');
    x.fillStyle = '#000';
    x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = '#fff';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.font = `${peso} ${q * escala}px ${fonte}`;
    l.forEach((ch, i) => {
      const cx = (i % 16) * q,
        cy = ((i / 16) | 0) * qh;
      x.save();
      x.beginPath();
      x.rect(cx, cy, q, qh);
      x.clip();
      if ('░▒▓█'.includes(ch)) blocoTonal(x, cx, cy, q, qh, '░▒▓█'.indexOf(ch));
      else x.fillText(ch, cx + q / 2, cy + qh / 2 + q * 0.04);
      x.restore();
    });
    const t = this.textura(c);
    this.mipmaps(t);
    g = { ...t, n: l.length, col, lin };
    this.glifosCache.set(chave, g);
    return g;
  }
}
function blocoTonal(x, cx, cy, q, qh, n) {
  if (n === 3) return x.fillRect(cx, cy, q, qh);
  const k = q / 12;
  for (let j = 0; j * k < qh; j++)
    for (let i = 0; i < 12; i++) {
      const on =
        n === 0
          ? (i % 2 === 0 && j % 2 === ((i / 2) | 0) % 2 && j % 2 === 0) || (i % 4 === 1 && j % 2 === 1)
          : n === 1
            ? (i + j) % 2 === 0
            : !((i % 4 === 1 && j % 2 === 1) || (i % 4 === 3 && j % 2 === 0));
      if (on) x.fillRect(cx + i * k, cy + j * k, k, k);
    }
}

const COPIA8 = `void main(){ o=clamp(texture(T,uv),0.,1.); }`;
const LANCZOS = `
  uniform vec2 tam, eixo;
  uniform float raz;
  float k(float x) {
    x=abs(x);
    if(x<1e-4) return 1.;
    if(x>=3.) return 0.;
    float p=PI*x;
    return 3.*sin(p)*sin(p/3.)/(p*p);
  }
  void main() {
    float L=dot(tam,eixo), c=dot(uv,eixo)*L-.5, s=max(raz,1.);
    int n=int(ceil(3.*s));
    float b=floor(c);
    vec4 a=vec4(0.);
    float W=0.;
    ivec2 q=ivec2(uv*tam);
    float am=0.;
    for(int i=-n+1;i<=n;i++) {
      float p=b+float(i);
      float w=k((p-c)/s);
      int ip=clamp(int(p),0,int(L)-1);
      vec4 t=texelFetch(T, eixo.x>.5?ivec2(ip,q.y):ivec2(q.x,ip),0);
      a+=vec4(t.rgb*t.a,t.a)*w;
      W+=w;
    }
    a/=W;
    o=vec4(a.a>1e-4?clamp(a.rgb/a.a,0.,1.):vec3(0.),clamp(a.a,0.,1.));
  }
`;
