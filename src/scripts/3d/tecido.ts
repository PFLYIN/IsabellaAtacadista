// Tecido de verdade (integração de Verlet): uma grade de pontos ligados por "fios"
// de comprimento fixo. Os pontos presos seguem o cabide/varão; o resto cai, balança
// e se dobra sozinho. Leve o bastante para rodar no celular.

export type OpcoesTecido = {
  colunas: number; // pontos na horizontal
  linhas: number; // pontos na vertical
  /** posição inicial do ponto (i = coluna, j = linha, de cima para baixo) */
  inicio: (i: number, j: number) => [number, number, number];
  /** fios diagonais (deixam o pano mais firme, como cetim) */
  diagonais?: boolean;
  /** fios pulando um ponto na horizontal (resistem a dobrar para os lados) */
  dobraH?: boolean;
  /** fios pulando um ponto na vertical */
  dobraV?: boolean;
};

export class Tecido {
  readonly nx: number;
  readonly ny: number;
  readonly n: number;
  pos: Float32Array<ArrayBuffer>;
  ant: Float32Array<ArrayBuffer>;
  nor: Float32Array<ArrayBuffer>;
  uv: Float32Array<ArrayBuffer>;
  idx: Uint16Array<ArrayBuffer>;
  preso: Uint8Array;
  private a: Uint16Array;
  private b: Uint16Array;
  private r: Float32Array;

  constructor(o: OpcoesTecido) {
    const nx = (this.nx = o.colunas), ny = (this.ny = o.linhas), n = (this.n = nx * ny);
    this.pos = new Float32Array(n * 3);
    this.nor = new Float32Array(n * 3);
    this.uv = new Float32Array(n * 2);
    this.preso = new Uint8Array(n);
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const k = j * nx + i, p = o.inicio(i, j);
        this.pos.set(p, k * 3);
        this.uv[k * 2] = i / (nx - 1);
        this.uv[k * 2 + 1] = j / (ny - 1);
      }
    this.ant = this.pos.slice();

    const pares: number[] = [];
    const ligar = (i0: number, j0: number, i1: number, j1: number) => {
      if (i1 < 0 || i1 >= nx || j1 >= ny) return;
      pares.push(j0 * nx + i0, j1 * nx + i1);
    };
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        ligar(i, j, i + 1, j);
        ligar(i, j, i, j + 1);
        if (o.diagonais) { ligar(i, j, i + 1, j + 1); ligar(i, j, i - 1, j + 1); }
        if (o.dobraH) ligar(i, j, i + 2, j);
        if (o.dobraV) ligar(i, j, i, j + 2);
      }
    const m = pares.length / 2;
    this.a = new Uint16Array(m);
    this.b = new Uint16Array(m);
    this.r = new Float32Array(m);
    const P = this.pos;
    for (let c = 0; c < m; c++) {
      const a = pares[c * 2], b = pares[c * 2 + 1];
      this.a[c] = a;
      this.b[c] = b;
      this.r[c] = Math.hypot(P[b * 3] - P[a * 3], P[b * 3 + 1] - P[a * 3 + 1], P[b * 3 + 2] - P[a * 3 + 2]);
    }

    const idx: number[] = [];
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const k = j * nx + i;
        idx.push(k, k + nx, k + 1, k + 1, k + nx, k + nx + 1);
      }
    this.idx = new Uint16Array(idx);
    this.normais();
  }

  /** Move um ponto preso (sem dar "tranco": a velocidade vem do movimento). */
  prender(k: number, x: number, y: number, z: number) {
    this.preso[k] = 1;
    const p = this.pos;
    p[k * 3] = x; p[k * 3 + 1] = y; p[k * 3 + 2] = z;
  }

  /** Coloca o tecido inteiro numa posição, parado (usado ao redimensionar/reiniciar). */
  teleportar(f: (i: number, j: number) => [number, number, number]) {
    for (let j = 0; j < this.ny; j++)
      for (let i = 0; i < this.nx; i++) {
        const k = j * this.nx + i, p = f(i, j);
        this.pos.set(p, k * 3);
        this.ant.set(p, k * 3);
      }
  }

  /**
   * Um passo da simulação.
   * forca(k, out) escreve a aceleração extra do ponto k em out (vento, mouse...).
   */
  passo(dt: number, gravidade: number, atrito: number, iteracoes: number, forca?: (k: number, out: Float32Array) => void) {
    const p = this.pos, q = this.ant, preso = this.preso, dt2 = dt * dt, f = TMP;
    for (let k = 0; k < this.n; k++) {
      const o = k * 3;
      if (preso[k]) { q[o] = p[o]; q[o + 1] = p[o + 1]; q[o + 2] = p[o + 2]; continue; }
      f[0] = 0; f[1] = -gravidade; f[2] = 0;
      if (forca) forca(k, f);
      for (let e = 0; e < 3; e++) {
        const atual = p[o + e];
        p[o + e] = atual + (atual - q[o + e]) * atrito + f[e] * dt2;
        q[o + e] = atual;
      }
    }
    const A = this.a, B = this.b, R = this.r, m = R.length;
    for (let it = 0; it < iteracoes; it++)
      for (let c = 0; c < m; c++) {
        const a = A[c] * 3, b = B[c] * 3;
        const pa = preso[A[c]], pb = preso[B[c]];
        if (pa && pb) continue;
        const dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2];
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
        const s = (d - R[c]) / d;
        const wa = pa ? 0 : pb ? 1 : 0.5, wb = pb ? 0 : pa ? 1 : 0.5;
        p[a] += dx * s * wa; p[a + 1] += dy * s * wa; p[a + 2] += dz * s * wa;
        p[b] -= dx * s * wb; p[b + 1] -= dy * s * wb; p[b + 2] -= dz * s * wb;
      }
  }

  /** Normais pela vizinhança (para a luz marcar as dobras). */
  normais() {
    const p = this.pos, n = this.nor, nx = this.nx, ny = this.ny;
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const k = j * nx + i;
        const l = (j * nx + Math.max(0, i - 1)) * 3, r = (j * nx + Math.min(nx - 1, i + 1)) * 3;
        const u = (Math.max(0, j - 1) * nx + i) * 3, d = (Math.min(ny - 1, j + 1) * nx + i) * 3;
        const ax = p[r] - p[l], ay = p[r + 1] - p[l + 1], az = p[r + 2] - p[l + 2];
        const bx = p[d] - p[u], by = p[d + 1] - p[u + 1], bz = p[d + 2] - p[u + 2];
        // (para baixo) × (para a direita) = para fora, na frente do pano
        let cx = by * az - bz * ay, cy = bz * ax - bx * az, cz = bx * ay - by * ax;
        const len = Math.hypot(cx, cy, cz) || 1;
        n[k * 3] = cx / len; n[k * 3 + 1] = cy / len; n[k * 3 + 2] = cz / len;
      }
  }
}

const TMP = new Float32Array(3);
