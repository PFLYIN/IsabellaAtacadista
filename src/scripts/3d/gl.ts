// Ferramentas mínimas de WebGL (sem bibliotecas): contexto, shaders, buffers e imagens.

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

export function carregarImagem(url: string) {
  const img = new Image();
  img.decoding = 'async';
  img.src = url;
  return img.decode().then(() => img);
}
