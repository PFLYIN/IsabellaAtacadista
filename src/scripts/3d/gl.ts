// Ferramentas mínimas de WebGL (sem bibliotecas): contexto, shaders, buffers,
// texturas, matrizes 4x4 e algumas formas (cilindro, esfera, anel).

export type GL = WebGLRenderingContext;

export function contexto(canvas: HTMLCanvasElement, opcoes: WebGLContextAttributes = {}): GL | null {
  try {
    return canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true, ...opcoes }) as GL | null;
  } catch {
    return null;
  }
}

export function programa(gl: GL, vs: string, fs: string) {
  const shader = (tipo: number, src: string) => {
    const s = gl.createShader(tipo)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader');
    return s;
  };
  const p = gl.createProgram()!;
  gl.attachShader(p, shader(gl.VERTEX_SHADER, vs));
  gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link');
  const us = new Map<string, WebGLUniformLocation | null>();
  const as = new Map<string, number>();
  return {
    p,
    a(n: string) {
      if (!as.has(n)) as.set(n, gl.getAttribLocation(p, n));
      return as.get(n)!;
    },
    u(n: string) {
      if (!us.has(n)) us.set(n, gl.getUniformLocation(p, n));
      return us.get(n)!;
    },
  };
}
export type Programa = ReturnType<typeof programa>;

export function buffer(gl: GL, dados: BufferSource, alvo: number = gl.ARRAY_BUFFER, uso: number = gl.STATIC_DRAW) {
  const b = gl.createBuffer()!;
  gl.bindBuffer(alvo, b);
  gl.bufferData(alvo, dados, uso);
  return b;
}

/** Liga um atributo e devolve a posição (para desligar depois do desenho). */
export function atributo(gl: GL, prog: Programa, nome: string, b: WebGLBuffer, tamanho: number) {
  const l = prog.a(nome);
  if (l < 0) return -1;
  gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.enableVertexAttribArray(l);
  gl.vertexAttribPointer(l, tamanho, gl.FLOAT, false, 0, 0);
  return l;
}
export function desligar(gl: GL, locs: number[]) {
  for (const l of locs) if (l >= 0) gl.disableVertexAttribArray(l);
}

export function textura(gl: GL, img: TexImageSource) {
  const t = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}

export function carregarImagem(url: string) {
  const img = new Image();
  img.decoding = 'async';
  img.src = url;
  return img.decode().then(() => img);
}

/** Ajusta o tamanho real do canvas ao tamanho na tela. Devolve [largura, altura] em px CSS. */
export function ajustar(gl: GL, canvas: HTMLCanvasElement, dprMax = 2) {
  const dpr = Math.min(devicePixelRatio || 1, dprMax);
  const w = canvas.clientWidth, h = canvas.clientHeight;
  const W = Math.max(1, Math.round(w * dpr)), H = Math.max(1, Math.round(h * dpr));
  if (canvas.width !== W || canvas.height !== H) {
    canvas.width = W;
    canvas.height = H;
  }
  gl.viewport(0, 0, W, H);
  return { w, h, dpr };
}

// ---------- matrizes 4x4 (coluna por coluna, como o WebGL espera) ----------
export type M4 = Float32Array<ArrayBuffer>;
type V3 = [number, number, number];

export const m4 = {
  identidade(): M4 {
    const o = new Float32Array(16);
    o[0] = o[5] = o[10] = o[15] = 1;
    return o;
  },
  perspectiva(fovy: number, asp: number, perto: number, longe: number): M4 {
    const t = 1 / Math.tan(fovy / 2), o = new Float32Array(16);
    o[0] = t / asp; o[5] = t; o[10] = (longe + perto) / (perto - longe); o[11] = -1;
    o[14] = (2 * longe * perto) / (perto - longe);
    return o;
  },
  olhar(olho: V3, alvo: V3, cima: V3 = [0, 1, 0]): M4 {
    const z = norm(sub(olho, alvo)), x = norm(cruz(cima, z)), y = cruz(z, x), o = new Float32Array(16);
    o[0] = x[0]; o[4] = x[1]; o[8] = x[2]; o[12] = -dot(x, olho);
    o[1] = y[0]; o[5] = y[1]; o[9] = y[2]; o[13] = -dot(y, olho);
    o[2] = z[0]; o[6] = z[1]; o[10] = z[2]; o[14] = -dot(z, olho);
    o[15] = 1;
    return o;
  },
  mult(a: M4, b: M4): M4 {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++)
      for (let r = 0; r < 4; r++)
        o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  },
  mover(x: number, y: number, z: number): M4 {
    const o = m4.identidade();
    o[12] = x; o[13] = y; o[14] = z;
    return o;
  },
  escala(x: number, y: number, z: number): M4 {
    const o = m4.identidade();
    o[0] = x; o[5] = y; o[10] = z;
    return o;
  },
  girarZ(a: number): M4 {
    const o = m4.identidade(), c = Math.cos(a), s = Math.sin(a);
    o[0] = c; o[1] = s; o[4] = -s; o[5] = c;
    return o;
  },
  girarY(a: number): M4 {
    const o = m4.identidade(), c = Math.cos(a), s = Math.sin(a);
    o[0] = c; o[2] = -s; o[8] = s; o[10] = c;
    return o;
  },
  /** a × b × c × ... */
  cadeia(...ms: M4[]): M4 {
    return ms.reduce((acc, m) => m4.mult(acc, m));
  },
};

/** Ponto do mundo para pixel na tela (px CSS). */
export function projetar(vp: M4, x: number, y: number, z: number, w: number, h: number) {
  const cx = vp[0] * x + vp[4] * y + vp[8] * z + vp[12];
  const cy = vp[1] * x + vp[5] * y + vp[9] * z + vp[13];
  const cw = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
  return [((cx / cw) * 0.5 + 0.5) * w, (1 - ((cy / cw) * 0.5 + 0.5)) * h] as const;
}

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cruz = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

// ---------- formas ----------
export type Forma = { pos: Float32Array<ArrayBuffer>; nor: Float32Array<ArrayBuffer>; idx: Uint16Array<ArrayBuffer> };

function malha(nu: number, nv: number, f: (u: number, v: number) => { p: V3; n: V3 }): Forma {
  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      const { p, n } = f(i / nu, j / nv);
      pos.push(...p);
      nor.push(...n);
    }
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i, b = a + nu + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), idx: new Uint16Array(idx) };
}

/** Cilindro deitado no eixo X, de -0.5 a 0.5, raio 1. */
export const cilindro = (lados = 18) =>
  malha(lados, 1, (u, v) => {
    const a = u * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    return { p: [v - 0.5, c, s], n: [0, c, s] };
  });

export const esfera = (lados = 18) =>
  malha(lados, lados, (u, v) => {
    const a = u * Math.PI * 2, b = v * Math.PI, n: V3 = [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)];
    return { p: n, n };
  });

/** Anel em volta do eixo X (como uma argola num varão). */
export const anel = (raio = 1, tubo = 0.25, lados = 20, ladosTubo = 8) =>
  malha(lados, ladosTubo, (u, v) => {
    const a = u * Math.PI * 2, b = v * Math.PI * 2;
    const cy = Math.cos(a), cz = Math.sin(a);
    const n: V3 = [Math.sin(b), Math.cos(b) * cy, Math.cos(b) * cz];
    return { p: [tubo * n[0], raio * cy + tubo * n[1], raio * cz + tubo * n[2]], n };
  });
