// Arara giratória em WebGL: um aro dourado suspenso, com as peças penduradas em
// cabides. Cada foto é um tecido de verdade (simulado), que balança quando a arara
// gira, abre com a força do giro e se mexe quando o mouse passa.

import {
  contexto, programa, buffer, atributo, desligar, carregarImagem, ajustar, m4, projetar,
  cilindro, anel, type GL, type M4, type Forma,
} from './gl';
import { Tecido } from './tecido';

export type PecaArara = { nome: string; link: string; textura: string };

type Opcoes = {
  canvas: HTMLCanvasElement;
  pecas: PecaArara[];
  /** a peça da frente mudou */
  aoMudar: (i: number) => void;
  /** rótulo do cursor (null = sem rótulo) */
  cursor: (texto: string | null) => void;
};

const VS_PANO = `
attribute vec3 p; attribute vec3 n; attribute vec2 uv;
uniform mat4 vp;
varying vec3 vN; varying vec2 vUv; varying vec3 vP;
void main(){ vN=n; vUv=uv; vP=p; gl_Position=vp*vec4(p,1.); }`;

const FS_PANO = `
precision mediump float;
uniform sampler2D tex; uniform vec3 olho; uniform vec2 neblina; uniform float carregado; uniform float realce;
varying vec3 vN; varying vec2 vUv; varying vec3 vP;
const vec3 FUNDO=vec3(.17,.04,.08);
const vec3 L=vec3(-.38,.62,.69);
void main(){
  // cantos levemente arredondados
  vec2 q=(vUv-.5)*vec2(1.,1.3333);
  vec2 b=abs(q)-vec2(.5,.6667)+.035;
  if(length(max(b,0.))>.035) discard;
  vec3 n=normalize(vN);
  vec3 v=normalize(olho-vP);
  if(!gl_FrontFacing) n=-n;
  float dif=max(dot(n,L),0.);
  vec3 h=normalize(L+v);
  float spec=pow(max(dot(n,h),0.),42.);
  float sheen=pow(1.-max(dot(n,v),0.),3.);
  vec3 c=mix(vec3(.36,.1,.16),texture2D(tex,vUv).rgb,carregado);
  c*=.52+.6*dif;
  c+=vec3(1.,.9,.85)*spec*(.16+realce*.1);
  c+=vec3(.95,.6,.62)*sheen*.22;
  if(!gl_FrontFacing) c*=.4;
  float f=smoothstep(neblina.x,neblina.y,length(olho-vP));
  c=mix(c,FUNDO,f*.82);
  gl_FragColor=vec4(c,1.);
}`;

const VS_OURO = `
attribute vec3 p; attribute vec3 n;
uniform mat4 vp; uniform mat4 mo;
varying vec3 vN; varying vec3 vP;
void main(){ vec4 w=mo*vec4(p,1.); vP=w.xyz; vN=mat3(mo)*n; gl_Position=vp*w; }`;

const FS_OURO = `
precision mediump float;
uniform vec3 olho; uniform vec2 neblina;
varying vec3 vN; varying vec3 vP;
const vec3 FUNDO=vec3(.17,.04,.08);
const vec3 L=vec3(-.38,.62,.69);
void main(){
  vec3 n=normalize(vN), v=normalize(olho-vP), r=reflect(-v,n);
  // estúdio de mentira: teto claro, uma faixa de luz e chão escuro, refletidos no metal
  float e=smoothstep(-.4,.8,r.y);
  e+=.8*exp(-pow((r.x+.35)*4.,2.))*smoothstep(-.1,.4,r.y);
  vec3 c=mix(vec3(.28,.16,.06),vec3(1.,.85,.56),clamp(e,0.,1.));
  c+=vec3(1.,.96,.86)*pow(max(dot(r,L),0.),80.)*1.1;
  c*=.72+.28*max(dot(n,L),0.);
  float f=smoothstep(neblina.x,neblina.y,length(olho-vP));
  gl_FragColor=vec4(mix(c,FUNDO,f*.82),1.);
}`;

const VS_PO = `
attribute vec3 p; attribute float s;
uniform mat4 vp; uniform mediump float t; uniform float giro; uniform float px;
varying float vS;
void main(){
  float a=giro*.5+t*.04*(fract(s*13.)-.5);
  float c=cos(a), si=sin(a);
  vec3 q=vec3(c*p.x+si*p.z, p.y, -si*p.x+c*p.z);
  q+=vec3(sin(t*.3+s*6.)*.12, sin(t*.23+s*9.)*.18, cos(t*.27+s*4.)*.12);
  vS=s;
  gl_Position=vp*vec4(q,1.);
  gl_PointSize=px*(.5+.9*fract(s*7.))/gl_Position.w;
}`;
const FS_PO = `
precision mediump float;
uniform float t;
varying float vS;
void main(){
  float d=length(gl_PointCoord-.5);
  float a=smoothstep(.5,.0,d);
  a*=a*(.35+.65*(.5+.5*sin(t*(1.5+fract(vS*5.)*2.)+vS*40.)));
  gl_FragColor=vec4(vec3(1.,.82,.52)*a*.9,a);
}`;

type V = [number, number, number];
const soma = (a: V, b: V, s = 1): V => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const esc = (a: V, s: number): V => [a[0] * s, a[1] * s, a[2] * s];
const cruz = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V): V => esc(a, 1 / (Math.hypot(a[0], a[1], a[2]) || 1));
const limitar = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Matriz que leva o cilindro padrão (eixo X, raio 1) para o segmento A→B. */
function segmento(A: V, B: V, raio: number): M4 {
  const d: V = [B[0] - A[0], B[1] - A[1], B[2] - A[2]];
  const u = unit(d);
  const ref: V = Math.abs(u[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const p1 = unit(cruz(u, ref)), p2 = cruz(u, p1);
  const o = new Float32Array(16);
  o.set([d[0], d[1], d[2], 0, p1[0] * raio, p1[1] * raio, p1[2] * raio, 0, p2[0] * raio, p2[1] * raio, p2[2] * raio, 0,
    (A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2, 1]);
  return o;
}
/** Matriz com base (x, y, z) e escala uniforme. */
function base(o: V, x: V, y: V, z: V, s: number): M4 {
  const m = new Float32Array(16);
  m.set([x[0] * s, x[1] * s, x[2] * s, 0, y[0] * s, y[1] * s, y[2] * s, 0, z[0] * s, z[1] * s, z[2] * s, 0, o[0], o[1], o[2], 1]);
  return m;
}

export function iniciarArara(o: Opcoes) {
  const { canvas, pecas } = o;
  const gl = contexto(canvas, { antialias: true, alpha: true });
  if (!gl || !pecas.length) return null;
  const glx: GL = gl;

  let pano, ouro, po;
  try {
    pano = programa(gl, VS_PANO, FS_PANO);
    ouro = programa(gl, VS_OURO, FS_OURO);
    po = programa(gl, VS_PO, FS_PO);
  } catch (e) {
    console.warn(e);
    return null;
  }
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');

  // ---------- medidas da cena ----------
  const N = pecas.length;
  const PASSO = (Math.PI * 2) / N;
  const R = Math.max(1.9, (N * 1.32) / (Math.PI * 2)); // raio do aro
  const LW = 1, LH = 4 / 3; // peça: 3 x 4
  const NX = 11, NY = 14;
  const DESCE = 0.13; // do gancho até o meio do cabide
  const OMBRO = 0.085; // o quanto o ombro do cabide desce
  const BRACO = 0.46; // meia largura do cabide
  const TUBO = 0.022; // grossura do aro

  // ---------- formas douradas ----------
  type Malha = { pos: WebGLBuffer; nor: WebGLBuffer; idx: WebGLBuffer; n: number };
  const malha = (f: Forma): Malha => ({
    pos: buffer(glx, f.pos), nor: buffer(glx, f.nor), idx: buffer(glx, f.idx, glx.ELEMENT_ARRAY_BUFFER), n: f.idx.length,
  });
  const mCil = malha(cilindro(10));
  const mAro = malha(anel(R, TUBO, 128, 10));
  const mArgola = malha(anel(1, 0.24, 18, 8));

  // ---------- peças ----------
  const modelo = new Tecido({ colunas: NX, linhas: NY, inicio: () => [0, 0, 0] });
  const uvBuf = buffer(gl, modelo.uv);
  const idxBuf = buffer(gl, modelo.idx, gl.ELEMENT_ARRAY_BUFFER);
  const nIdx = modelo.idx.length;
  const segY = LH / (NY - 1);
  const xDe = (i: number) => (i / (NX - 1) - 0.5) * LW;
  const quedaOmbro = (x: number) => DESCE + OMBRO * Math.min(1, Math.abs(x) / BRACO);

  type Peca = {
    tec: Tecido; a: number; va: number; b: number; vb: number;
    tex: WebGLTexture | null; carregado: number; pos: WebGLBuffer; nor: WebGLBuffer; k: number; fase: number;
    mundo: Float32Array<ArrayBuffer>; nmundo: Float32Array<ArrayBuffer>;
    H: V; T: V; Nn: V; D: V;
  };

  /** Base do cabide (gancho, direção do aro, para fora, para baixo) já com o balanço. */
  function eixos(phi: number, a: number, b: number, y: number) {
    const H: V = [R * Math.sin(phi), y, R * Math.cos(phi)];
    const T: V = [Math.cos(phi), 0, -Math.sin(phi)];
    const Nn: V = [Math.sin(phi), 0, Math.cos(phi)];
    const D0: V = [0, -1, 0];
    const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
    const Da = soma(esc(D0, ca), T, sa);
    const Ta = soma(esc(T, ca), D0, -sa);
    const D = soma(esc(Da, cb), Nn, sb);
    const Nb = soma(esc(Nn, cb), Da, -sb);
    return { H, T: Ta, Nn: Nb, D };
  }

  // antes de aparecer, a arara fica atrasada quase meia volta; ao entrar na tela ela gira até a primeira peça
  const introDe = -Math.PI * 0.85, introDur = 3.4;
  let theta = introDe;
  // o pano é simulado no "mundo" do próprio cabide (x = ao longo do aro, y = para cima, z = para fora);
  // o balanço do cabide e o giro entram como forças suaves, e depois tudo é levado para a cena
  const lista: Peca[] = pecas.map((_, i) => {
    const tec = new Tecido({
      colunas: NX, linhas: NY, diagonais: true, dobraV: true, dobraH: true,
      // o pano já nasce com pregas suaves, que aumentam para a barra (é o que faz parecer tecido)
      inicio: (ii, j) => {
        const x = xDe(ii), v = j / (NY - 1);
        return [x, -(quedaOmbro(x) + j * segY), Math.sin(ii * 1.9 + i * 0.7) * 0.028 * v * v];
      },
    });
    for (let ii = 0; ii < NX; ii++) if (Math.abs(xDe(ii)) <= BRACO + 0.001) tec.preso[ii] = 1;
    const mundo = new Float32Array(tec.n * 3), nmundo = new Float32Array(tec.n * 3);
    return {
      tec, a: 0, va: 0, b: 0, vb: 0, tex: null, carregado: 0, mundo, nmundo,
      pos: buffer(glx, mundo, glx.ARRAY_BUFFER, glx.DYNAMIC_DRAW),
      nor: buffer(glx, nmundo, glx.ARRAY_BUFFER, glx.DYNAMIC_DRAW),
      k: 0.85 + ((i * 37) % 10) / 33, fase: i * 1.7, ...eixos(theta + i * PASSO, 0, 0, 0),
    };
  });

  // ---------- pó dourado em volta da arara ----------
  const NPO = innerWidth < 700 ? 90 : 170;
  const poPos = new Float32Array(NPO * 3), poS = new Float32Array(NPO);
  for (let k = 0; k < NPO; k++) {
    const a = Math.random() * Math.PI * 2, r = R * (0.55 + Math.random() * 0.75);
    poPos.set([Math.sin(a) * r, 0.7 - Math.random() * 2.6, Math.cos(a) * r], k * 3);
    poS[k] = Math.random();
  }
  const poBuf = buffer(gl, poPos), poSBuf = buffer(gl, poS);

  // ---------- fotos (carregam quando a arara chega perto da tela) ----------
  const ALT_TEX = 1024, LARG_TEX = 512;
  let carregou = false, prontas = 0;
  function carregarFotos() {
    if (carregou) return;
    carregou = true;
    // a peça da frente e as vizinhas primeiro
    const ordem = lista.map((_, i) => i).sort((a, b) => Math.min(a, N - a) - Math.min(b, N - b));
    let fila = Promise.resolve();
    ordem.forEach((i, n) => {
      const carregar = () => carregarImagem(pecas[i].textura).then((img) => {
        const c = document.createElement('canvas');
        c.width = LARG_TEX; c.height = ALT_TEX;
        const ctx = c.getContext('2d')!;
        // recorta 3:4 no centro (cover)
        const ar = img.naturalWidth / img.naturalHeight, alvo = 3 / 4;
        let sw = img.naturalWidth, sh = img.naturalHeight, sx = 0, sy = 0;
        if (ar > alvo) { sw = sh * alvo; sx = (img.naturalWidth - sw) / 2; } else { sh = sw / alvo; sy = (img.naturalHeight - sh) * 0.2; }
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, LARG_TEX, ALT_TEX);
        const t = glx.createTexture()!;
        glx.bindTexture(glx.TEXTURE_2D, t);
        glx.texImage2D(glx.TEXTURE_2D, 0, glx.RGBA, glx.RGBA, glx.UNSIGNED_BYTE, c);
        glx.generateMipmap(glx.TEXTURE_2D);
        glx.texParameteri(glx.TEXTURE_2D, glx.TEXTURE_MIN_FILTER, glx.LINEAR_MIPMAP_LINEAR);
        glx.texParameteri(glx.TEXTURE_2D, glx.TEXTURE_MAG_FILTER, glx.LINEAR);
        glx.texParameteri(glx.TEXTURE_2D, glx.TEXTURE_WRAP_S, glx.CLAMP_TO_EDGE);
        glx.texParameteri(glx.TEXTURE_2D, glx.TEXTURE_WRAP_T, glx.CLAMP_TO_EDGE);
        if (aniso) glx.texParameterf(glx.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, glx.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
        lista[i].tex = t;
        prontas++;
      }).catch(() => { prontas++; });
      // as 3 primeiras juntas, o resto em fila (não trava o celular)
      if (n < 3) carregar();
      else fila = fila.then(carregar);
    });
  }

  // ---------- giro ----------
  let omega = 0, alvo = introDe, arrastando = false, intro = -1, jaEntrou = false, querEntrar = false, vistoEm = 0;
  let ativo = -1;
  const indiceDe = (th: number) => ((Math.round(-th / PASSO) % N) + N) % N;
  const irPara = (i: number) => {
    jaEntrou = true; querEntrar = false;
    if (intro >= 0) { alvo = theta; omega = 0; }
    // pelo caminho mais curto
    const atual = indiceDe(alvo);
    let d = i - atual;
    if (d > N / 2) d -= N;
    if (d < -N / 2) d += N;
    alvo -= d * PASSO;
    intro = -1;
  };

  // ---------- câmera ----------
  const FOV = (32 * Math.PI) / 180, TANH = Math.tan(FOV / 2);
  let largura = 1, altura = 1, dist = 8, vp = m4.identidade(), olho: V = [0, 0, 8], ppu = 100;
  const par = { x: 0, y: 0, ax: 0, ay: 0 }; // paralaxe (mouse ou giroscópio)
  function camera(rolagem: number) {
    const asp = largura / altura;
    const estreito = largura < 700;
    const fh = estreito ? 0.58 : 0.55, fw = estreito ? 0.62 : 0.2;
    const D = Math.max((LH + 0.25) / (2 * TANH * fh), LW / (2 * TANH * asp * fw));
    dist = R + D;
    ppu = altura / (2 * D * TANH);
    const yaw = par.x * 0.16, pitch = par.y * 0.12 + rolagem * 0.35;
    // no celular a câmera fica mais alta: o aro aparece mais aberto e preenche a tela em pé
    const y = (estreito ? 2.5 : 1.05) + pitch * dist * 0.35;
    olho = [Math.sin(yaw) * dist, y, Math.cos(yaw) * dist];
    const view = m4.olhar(olho, [0, estreito ? -1.45 : -1.08, 0]);
    vp = m4.mult(m4.perspectiva(FOV, asp, 0.1, 60), view);
  }

  // ---------- ponteiro ----------
  const mouse = { x: -1e4, y: -1e4, vx: 0, vy: 0, vivo: 0, dentro: false };
  let x0 = 0, y0 = 0, xUlt = 0, tUlt = 0, movido = 0, idPonteiro = -1, velArrasto = 0;

  function pegar(px: number, py: number) {
    let melhor = -1, prof = -Infinity;
    lista.forEach((p, i) => {
      const P = p.mundo, c = [0, NX - 1, NX * NY - 1, NX * (NY - 1)].map((k) =>
        projetar(vp, P[k * 3], P[k * 3 + 1], P[k * 3 + 2], largura, altura));
      let dentro = true;
      for (let e = 0; e < 4; e++) {
        const [ax, ay] = c[e], [bx, by] = c[(e + 1) % 4];
        if ((bx - ax) * (py - ay) - (by - ay) * (px - ax) < 0) { dentro = false; break; }
      }
      // (o pano é visto pela frente só quando a sequência dos cantos gira no sentido certo)
      if (!dentro) return;
      const z = p.H[2];
      if (z > prof) { prof = z; melhor = i; }
    });
    return melhor;
  }

  const local = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top] as const;
  };

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    idPonteiro = e.pointerId;
    querEntrar = false;
    [x0, y0] = local(e);
    xUlt = x0; tUlt = performance.now(); movido = 0; velArrasto = 0;
    arrastando = true;
    intro = -1;
  });
  canvas.addEventListener('pointermove', (e) => {
    const [x, y] = local(e);
    if (e.pointerType === 'mouse') {
      mouse.vx = x - mouse.x; mouse.vy = y - mouse.y;
      if (mouse.x < -1e3) mouse.vx = mouse.vy = 0;
      mouse.x = x; mouse.y = y; mouse.vivo = 1; mouse.dentro = true;
    }
    if (arrastando && e.pointerId === idPonteiro) {
      const dx = x - xUlt, agora = performance.now();
      movido = Math.max(movido, Math.abs(x - x0));
      if (movido > 6 && !canvas.hasPointerCapture(e.pointerId)) {
        canvas.setPointerCapture(e.pointerId);
        canvas.classList.add('arrastando');
      }
      if (movido > 6) {
        const d = dx / (ppu * R);
        theta += d;
        alvo = theta;
        const dt = Math.max(1, agora - tUlt) / 1000;
        velArrasto = velArrasto * 0.6 + (d / dt) * 0.4;
      }
      xUlt = x; tUlt = agora;
    } else if (e.pointerType === 'mouse') {
      const i = pegar(x, y);
      o.cursor(i < 0 ? 'Arrastar' : i === ativo ? 'Ver peça' : 'Trazer');
    }
  });
  const soltar = (e: PointerEvent) => {
    if (!arrastando || e.pointerId !== idPonteiro) return;
    arrastando = false;
    canvas.classList.remove('arrastando');
    if (movido > 6) {
      omega = limitar(velArrasto, -3.2, 3.2);
      // para na peça mais próxima de onde o embalo levaria
      alvo = Math.round((theta + omega * 0.32) / PASSO) * PASSO;
    } else if (e.type === 'pointerup') {
      const [x, y] = local(e);
      const i = pegar(x, y);
      if (i === ativo) {
        if (e.ctrlKey || e.metaKey) open(pecas[i].link, '_blank');
        else location.href = pecas[i].link;
      } else if (i >= 0) irPara(i);
    }
  };
  canvas.addEventListener('pointerup', soltar);
  canvas.addEventListener('pointercancel', soltar);
  canvas.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'mouse') { mouse.dentro = false; o.cursor(null); }
  });
  // trackpad: deslizar para o lado gira a arara
  let parada = 0;
  canvas.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    intro = -1; jaEntrou = true; querEntrar = false;
    theta -= e.deltaX / (ppu * R);
    alvo = theta; omega = 0;
    clearTimeout(parada);
    parada = window.setTimeout(() => (alvo = Math.round(theta / PASSO) * PASSO), 140);
  }, { passive: false });
  canvas.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { irPara((ativo + 1) % N); e.preventDefault(); }
    else if (e.key === 'ArrowLeft') { irPara((ativo - 1 + N) % N); e.preventDefault(); }
    else if (e.key === 'Enter') location.href = pecas[ativo].link;
  });

  // paralaxe: mouse no PC, inclinação no celular
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    par.ax = (e.clientX / innerWidth - 0.5) * 2;
    par.ay = (e.clientY / innerHeight - 0.5) * 2;
  }, { passive: true });
  addEventListener('deviceorientation', (e) => {
    if (e.gamma == null || e.beta == null) return;
    par.ax = limitar(e.gamma / 30, -1, 1);
    par.ay = limitar((e.beta - 50) / 35, -1, 1) * 0.6;
  });

  // ---------- visibilidade ----------
  let visivel = false;
  new IntersectionObserver(([en]) => {
    visivel = en.isIntersecting;
    if (visivel) carregarFotos();
  }, { rootMargin: '400px 0px' }).observe(canvas);
  // a entrada girando só começa quando dá para ver a arara de verdade
  new IntersectionObserver(([en]) => {
    if (en.isIntersecting && !jaEntrou) { jaEntrou = true; if (theta === introDe) { querEntrar = true; vistoEm = tempo; carregarFotos(); } }
  }, { threshold: 0.3 }).observe(canvas);

  // ---------- simulação ----------
  let tempo = 0, omegaAnt = 0, eps = 0, bob = 0;
  const G = 9.8, LEF = 0.8;
  const SUB = 2;

  function simular(dt: number) {
    // a entrada girando começa quando as primeiras fotos chegaram (ou depois de um tempinho)
    if (querEntrar && (prontas >= Math.min(5, N) || tempo - vistoEm > 1.4)) { querEntrar = false; intro = 0; alvo = 0; }
    // giro do aro
    const thetaAnt = theta;
    if (intro >= 0) {
      intro += dt;
      const t = Math.min(1, intro / introDur);
      const ease = 1 - Math.pow(1 - t, 2.2);
      theta = introDe + (alvo - introDe) * ease;
      if (t >= 1) { intro = -1; theta = alvo; omega = 0; }
    } else if (!arrastando) {
      // mola: chega na peça escolhida com um leve passa-e-volta
      const k = 16, c = 6.4;
      omega += (k * (alvo - theta) - c * omega) * dt;
      theta += omega * dt;
    }
    // (na física, o giro tem limite: um puxão muito rápido não faz as peças voarem)
    const w = limitar((theta - thetaAnt) / dt, -3.2, 3.2);
    const epsBruto = (w - omegaAnt) / dt;
    omegaAnt = w;
    eps += (limitar(epsBruto, -25, 25) - eps) * 0.2;

    const novo = indiceDe(theta);
    if (novo !== ativo) { ativo = novo; o.aoMudar(ativo); }

    tempo += dt;
    bob = Math.sin(tempo * 0.9) * 0.025; // o aro flutua de leve
    const h = dt / SUB;
    const vt = w * R, at = eps * R, cent = w * w * R;
    const mv = mouse.vivo > 0.01 && mouse.dentro;
    const mvx = (mouse.vx / ppu) * 60, mvy = (-mouse.vy / ppu) * 60;

    lista.forEach((p, i) => {
      const phi = theta + i * PASSO;
      // balanço do cabide: inércia do giro, resistência do ar e força para fora
      for (let s = 0; s < SUB; s++) {
        const aa = -(G / LEF) * Math.sin(p.a) - 1.6 * p.va - ((at * 0.6 + vt * 0.35) / LEF) * Math.cos(p.a) * p.k;
        const ab = -(G / LEF) * Math.sin(p.b) - 1.6 * p.vb + ((cent * 0.7) / LEF) * Math.cos(p.b) * p.k;
        p.va += aa * h; p.vb += ab * h;
        p.a = limitar(p.a + p.va * h, -0.6, 0.6);
        p.b = limitar(p.b + p.vb * h, -0.2, 0.75);
      }
      const e = eixos(phi, p.a, p.b, bob);
      p.H = e.H; p.T = e.T; p.Nn = e.Nn; p.D = e.D;
      const tec = p.tec, L = tec.pos, M = p.mundo;

      // mouse: o pano da frente se mexe quando o cursor passa
      if (mv && Math.cos(phi) > 0.3) {
        const Q = tec.ant;
        let tocou = false;
        const vel = Math.hypot(mvx, mvy);
        // deslocamento do mouse levado para o "mundo" do cabide
        const lx = mvx * e.T[0] + mvy * e.T[1], ly = -(mvx * e.D[0] + mvy * e.D[1]);
        for (let k = NX; k < tec.n; k++) {
          const [sx, sy] = projetar(vp, M[k * 3], M[k * 3 + 1], M[k * 3 + 2], largura, altura);
          const d2 = (sx - mouse.x) ** 2 + (sy - mouse.y) ** 2, raio = 110;
          if (d2 > raio * raio) continue;
          tocou = true;
          const f = (1 - Math.sqrt(d2) / raio) * 0.5 * mouse.vivo * dt;
          Q[k * 3] -= lx * f;
          Q[k * 3 + 1] -= ly * f;
          Q[k * 3 + 2] += vel * f * 0.6; // empurra o pano para dentro
        }
        if (tocou) p.va += (mouse.vx / ppu) * 0.05 * mouse.vivo;
      }

      const fase = p.fase, t = tempo, uv = tec.uv;
      for (let s = 0; s < SUB; s++)
        tec.passo(h, 7, 0.982, 5, (k, out) => {
          const u = uv[k * 2], v = uv[k * 2 + 1];
          // brisa: ondas pequenas atravessando o pano
          const sopro = (Math.sin(t * 1.3 + u * 2.6 + v * 3.4 + fase) * 0.4 + 0.12) * v;
          // a barra fica para trás quando a arara gira e abre um pouco para fora
          out[0] += (Math.sin(t * 0.8 + fase) * 0.25 - at * 0.12 - vt * 0.45) * v;
          out[2] += sopro + cent * 0.12 * v;
        });
      tec.normais();

      // do cabide para a cena
      const T = e.T, D = e.D, Nn = e.Nn, H = e.H, Nl = tec.nor, NM = p.nmundo;
      for (let k = 0; k < tec.n; k++) {
        const o3 = k * 3, x = L[o3], y = L[o3 + 1], z = L[o3 + 2];
        M[o3] = H[0] + T[0] * x - D[0] * y + Nn[0] * z;
        M[o3 + 1] = H[1] + T[1] * x - D[1] * y + Nn[1] * z;
        M[o3 + 2] = H[2] + T[2] * x - D[2] * y + Nn[2] * z;
        const nx = Nl[o3], ny = Nl[o3 + 1], nz = Nl[o3 + 2];
        NM[o3] = T[0] * nx - D[0] * ny + Nn[0] * nz;
        NM[o3 + 1] = T[1] * nx - D[1] * ny + Nn[1] * nz;
        NM[o3 + 2] = T[2] * nx - D[2] * ny + Nn[2] * nz;
      }
    });
    mouse.vx *= 0.5; mouse.vy *= 0.5;
    mouse.vivo *= 0.92;
  }

  // ---------- desenho ----------
  function usarMalha(m: Malha) {
    const l1 = atributo(glx, ouro, 'p', m.pos, 3), l2 = atributo(glx, ouro, 'n', m.nor, 3);
    glx.bindBuffer(glx.ELEMENT_ARRAY_BUFFER, m.idx);
    return [l1, l2];
  }
  function desenharMalha(m: Malha, mo: M4) {
    glx.uniformMatrix4fv(ouro.u('mo'), false, mo);
    glx.drawElements(glx.TRIANGLES, m.n, glx.UNSIGNED_SHORT, 0);
  }

  function desenhar() {
    const { w, h } = ajustar(glx, canvas, 2);
    largura = w; altura = h;
    const r = canvas.getBoundingClientRect();
    const rolagem = limitar((r.top + r.height / 2) / innerHeight - 0.5, -1, 1);
    par.x += (par.ax - par.x) * 0.04;
    par.y += (par.ay - par.y) * 0.04;
    camera(rolagem);
    const neb: [number, number] = [dist - R * 0.2, dist + R * 1.15];

    glx.clearColor(0, 0, 0, 0);
    glx.clear(glx.COLOR_BUFFER_BIT | glx.DEPTH_BUFFER_BIT);
    glx.enable(glx.DEPTH_TEST);
    glx.disable(glx.CULL_FACE);

    // panos
    glx.useProgram(pano.p);
    glx.uniformMatrix4fv(pano.u('vp'), false, vp);
    glx.uniform3fv(pano.u('olho'), olho);
    glx.uniform2fv(pano.u('neblina'), neb);
    glx.uniform1i(pano.u('tex'), 0);
    const lUv = atributo(glx, pano, 'uv', uvBuf, 2);
    glx.bindBuffer(glx.ELEMENT_ARRAY_BUFFER, idxBuf);
    glx.activeTexture(glx.TEXTURE0);
    lista.forEach((p, i) => {
      glx.bindBuffer(glx.ARRAY_BUFFER, p.pos);
      glx.bufferSubData(glx.ARRAY_BUFFER, 0, p.mundo);
      glx.bindBuffer(glx.ARRAY_BUFFER, p.nor);
      glx.bufferSubData(glx.ARRAY_BUFFER, 0, p.nmundo);
      const l1 = atributo(glx, pano, 'p', p.pos, 3), l2 = atributo(glx, pano, 'n', p.nor, 3);
      if (p.tex) p.carregado = Math.min(1, p.carregado + 0.04);
      glx.bindTexture(glx.TEXTURE_2D, p.tex);
      glx.uniform1f(pano.u('carregado'), p.tex ? p.carregado : 0);
      glx.uniform1f(pano.u('realce'), i === ativo ? 1 : 0);
      glx.drawElements(glx.TRIANGLES, nIdx, glx.UNSIGNED_SHORT, 0);
      desligar(glx, [l1, l2]);
    });
    desligar(glx, [lUv]);

    // ouro: aro e cabides
    glx.useProgram(ouro.p);
    glx.uniformMatrix4fv(ouro.u('vp'), false, vp);
    glx.uniform3fv(ouro.u('olho'), olho);
    glx.uniform2fv(ouro.u('neblina'), neb);

    let ls = usarMalha(mAro);
    desenharMalha(mAro, m4.mult(m4.mover(0, bob, 0), m4.girarZ(Math.PI / 2)));
    desligar(glx, ls);

    ls = usarMalha(mCil);
    for (const p of lista) {
      const pescoco = soma(p.H, p.D, DESCE);
      desenharMalha(mCil, segmento(soma(p.H, p.D, 0.03), pescoco, 0.009));
      for (const lado of [-1, 1]) {
        const ponta = soma(soma(p.H, p.T, BRACO * lado), p.D, DESCE + OMBRO - 0.012);
        desenharMalha(mCil, segmento(soma(pescoco, p.D, -0.012), ponta, 0.011));
      }
    }
    desligar(glx, ls);

    ls = usarMalha(mArgola);
    const desenharPo = () => {
      glx.useProgram(po.p);
      glx.uniformMatrix4fv(po.u('vp'), false, vp);
      glx.uniform1f(po.u('t'), tempo);
      glx.uniform1f(po.u('giro'), theta);
      glx.uniform1f(po.u('px'), (altura / 900) * 26 * Math.min(devicePixelRatio || 1, 2));
      const a1 = atributo(glx, po, 'p', poBuf, 3), a2 = atributo(glx, po, 's', poSBuf, 1);
      glx.enable(glx.BLEND);
      glx.blendFunc(glx.ONE, glx.ONE_MINUS_SRC_ALPHA);
      glx.depthMask(false);
      glx.drawArrays(glx.POINTS, 0, NPO);
      glx.depthMask(true);
      glx.disable(glx.BLEND);
      desligar(glx, [a1, a2]);
    };
    for (const p of lista) {
      // argolinha em volta do aro (o eixo dela segue o aro)
      const phi = Math.atan2(p.H[0], p.H[2]);
      const Tf: V = [Math.cos(phi), 0, -Math.sin(phi)];
      desenharMalha(mArgola, base(soma(p.H, [0, -0.004, 0]), Tf, [0, 1, 0], [Math.sin(phi), 0, Math.cos(phi)], 0.042));
    }
    desligar(glx, ls);
    desenharPo();
  }

  const ocioso = () => ('requestIdleCallback' in window ? requestIdleCallback(carregarFotos, { timeout: 4000 }) : setTimeout(carregarFotos, 2500));
  if (document.readyState === 'complete') ocioso();
  else addEventListener('load', ocioso, { once: true });

  let t0 = performance.now(), rodando = true;
  const quadro = (agora: number) => {
    const dt = Math.min(1 / 30, (agora - t0) / 1000);
    t0 = agora;
    if (rodando && visivel && !document.hidden) {
      simular(dt);
      desenhar();
    }
    requestAnimationFrame(quadro);
  };
  requestAnimationFrame(quadro);
  canvas.addEventListener('webglcontextlost', () => (rodando = false));

  return {
    proxima: (d: number) => irPara((ativo + d + N) % N),
    ir: irPara,
    get ativo() { return ativo; },
  };
}
