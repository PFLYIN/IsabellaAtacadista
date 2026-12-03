// Cortinas de veludo dos provadores, em WebGL: cada lado é um tecido simulado preso
// em argolas num varão dourado. Para abrir, a argola da ponta corre pelo varão e vai
// empurrando as outras; o veludo se junta em pregas de verdade e balança até parar.

import { contexto, programa, buffer, atributo, desligar, ajustar, m4, cilindro, anel, esfera, type GL, type M4, type Forma } from './gl';
import { Tecido } from './tecido';

const VS_PANO = `
attribute vec3 p; attribute vec3 n; attribute vec2 uv;
uniform mat4 pr;
varying vec3 vN; varying vec2 vUv; varying float vZ;
void main(){ vN=n; vUv=uv; vZ=p.z; gl_Position=pr*vec4(p,1.); }`;

const FS_PANO = `
precision mediump float;
varying vec3 vN; varying vec2 vUv; varying float vZ;
uniform float fundo; uniform float zb; uniform float colunas;
const vec3 L=vec3(-.3,.68,.67);
void main(){
  vec3 n=normalize(vN);
  if(!gl_FrontFacing) n=-n;
  // reforça as pregas entre as argolas (o desenho acompanha o pano quando ele se junta)
  n=normalize(n+vec3(-sin(vUv.x*(colunas-1.)*3.14159)*.32,0.,0.));
  float dif=max(dot(n,L),0.);
  float nz=max(n.z,0.);
  vec3 c=vec3(.36,.06,.12)*(.3+.85*dif);
  // veludo: as fibras brilham onde o pano vira de lado (bordas das pregas)
  c+=vec3(.82,.34,.44)*pow(1.-nz,2.)*.8;
  c+=vec3(1.,.82,.82)*pow(max(dot(reflect(-L,n),vec3(0.,0.,1.)),0.),10.)*.07;
  // o fundo das pregas fica na sombra
  c*=.62+.38*smoothstep(-fundo,fundo*.6,vZ-zb);
  // barra dourada
  float barra=smoothstep(.972,.977,vUv.y)*(1.-smoothstep(.99,.994,vUv.y));
  c=mix(c,vec3(.86,.66,.38)*(.55+.6*dif),barra);
  // sombra do varão no alto
  c*=mix(.5,1.,smoothstep(0.,.07,vUv.y));
  // textura de fibra, bem leve
  float g=fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.9898,78.233)))*43758.5453);
  c*=.955+.09*g;
  gl_FragColor=vec4(c,1.);
}`;

const VS_OURO = `
attribute vec3 p; attribute vec3 n;
uniform mat4 pr; uniform mat4 mo;
varying vec3 vN;
void main(){ vN=mat3(mo)*n; gl_Position=pr*(mo*vec4(p,1.)); }`;

const FS_OURO = `
precision mediump float;
varying vec3 vN;
const vec3 L=vec3(-.3,.68,.67);
void main(){
  vec3 n=normalize(vN), r=reflect(vec3(0.,0.,-1.),n);
  float e=smoothstep(-.4,.8,r.y)+.7*exp(-pow((r.x+.3)*4.,2.))*step(0.,r.y);
  vec3 c=mix(vec3(.3,.17,.06),vec3(1.,.86,.57),clamp(e,0.,1.));
  c+=vec3(1.,.96,.86)*pow(max(dot(r,L),0.),60.);
  c*=.7+.3*max(dot(n,L),0.);
  gl_FragColor=vec4(c,1.);
}`;

const NC = 22; // argolas (colunas) de cada lado
const NR = 26; // linhas
const SOBRA = 0.025; // um lado passa um pouco por cima do outro
const ABERTA = 0.11; // largura que cada lado ocupa aberto
const PREGA = 0.013; // profundidade das pregas fechada

type Lado = {
  tec: Tecido;
  xs: Float32Array; // posição das argolas no varão
  esquerda: boolean;
  zBase: number;
  pos: WebGLBuffer; nor: WebGLBuffer;
};

export function iniciarCortina(caixa: HTMLElement, canvas: HTMLCanvasElement) {
  const gl = contexto(canvas, { antialias: true, alpha: true });
  if (!gl) return null;
  const glx: GL = gl;
  let pano, ouro;
  try {
    pano = programa(gl, VS_PANO, FS_PANO);
    ouro = programa(gl, VS_OURO, FS_OURO);
  } catch (e) {
    console.warn(e);
    return null;
  }

  // medidas: largura = 1, altura = proporção da cabine; y = 0 no alto
  let largura = canvas.clientWidth || 300, altura = canvas.clientHeight || 400;
  let alt = altura / largura;
  const raioVarao = () => 5.5 / largura;
  const yVarao = () => -(6 / largura);
  const raioArgola = () => raioVarao() * 1.55;
  const topo = () => yVarao() - raioArgola() * 0.85;

  const sc = (0.5 + SOBRA) / (NC - 1); // espaço entre argolas, fechada
  const so = ABERTA / (NC - 1); // espaço entre argolas, aberta
  const fio = Math.hypot(sc, PREGA * 2); // pano entre duas argolas

  const pontaFechada = (esq: boolean) => (esq ? -0.5 + (NC - 1) * sc : 0.5 - (NC - 1) * sc);
  const pontaAberta = (esq: boolean) => (esq ? -0.5 + (NC - 1) * so : 0.5 - (NC - 1) * so);

  const zDe = (xs: Float32Array, i: number) => {
    const a = i > 0 ? Math.abs(xs[i] - xs[i - 1]) : Math.abs(xs[1] - xs[0]);
    const b = i < NC - 1 ? Math.abs(xs[i + 1] - xs[i]) : a;
    const s = Math.min(fio, (a + b) / 2);
    return (i % 2 ? 1 : -1) * Math.sqrt(fio * fio - s * s) * 0.5;
  };

  function criarLado(esq: boolean): Lado {
    const xs = new Float32Array(NC);
    for (let i = 0; i < NC; i++) xs[i] = esq ? -0.5 + i * sc : 0.5 - (NC - 1 - i) * sc;
    const zBase = esq ? 0 : 0.03; // o lado direito fica na frente onde se cruzam
    const segY = (alt - topo() * -1 + 0.01) / (NR - 1);
    const tec = new Tecido({
      colunas: NC, linhas: NR, dobraV: true,
      inicio: (i, j) => [xs[i], topo() - j * segY, zBase + (i % 2 ? PREGA : -PREGA)],
    });
    for (let i = 0; i < NC; i++) tec.preso[i] = 1;
    return {
      tec, xs, esquerda: esq, zBase,
      pos: buffer(glx, tec.pos, glx.ARRAY_BUFFER, glx.DYNAMIC_DRAW),
      nor: buffer(glx, tec.nor, glx.ARRAY_BUFFER, glx.DYNAMIC_DRAW),
    };
  }
  let lados = [criarLado(true), criarLado(false)];

  const uvBuf = buffer(gl, lados[0].tec.uv);
  const idxBuf = buffer(gl, lados[0].tec.idx, gl.ELEMENT_ARRAY_BUFFER);
  const nIdx = lados[0].tec.idx.length;

  type Malha = { pos: WebGLBuffer; nor: WebGLBuffer; idx: WebGLBuffer; n: number };
  const malha = (f: Forma): Malha => ({
    pos: buffer(glx, f.pos), nor: buffer(glx, f.nor), idx: buffer(glx, f.idx, glx.ELEMENT_ARRAY_BUFFER), n: f.idx.length,
  });
  const mCil = malha(cilindro(16));
  const mArgola = malha(anel(1, 0.2, 18, 8));
  const mBola = malha(esfera(14));

  // ---------- estado ----------
  let alvo = 0, prog = 0, vel = 0;
  let acordado = 90; // quadros que ainda vale a pena simular
  const mouse = { x: 0, y: 0, vx: 0, vy: 0, vivo: 0 };

  caixa.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5, y = -(e.clientY - r.top) / r.width;
    mouse.vx = x - mouse.x; mouse.vy = y - mouse.y;
    mouse.x = x; mouse.y = y; mouse.vivo = 1;
    acordado = 90;
  });

  let pr: M4 = m4.identidade();
  function projecao() {
    const o = new Float32Array(16);
    // ortográfica: x de -0.5 a 0.5, y de 0 a -alt
    o[0] = 2; o[5] = 2 / alt; o[10] = -0.5; o[13] = 1; o[15] = 1;
    pr = o;
  }

  function redimensionar() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h || (Math.abs(w - largura) < 1 && Math.abs(h - altura) < 1)) return;
    largura = w; altura = h; alt = h / w;
    // refaz o pano parado, no estado atual
    const novo = [criarLado(true), criarLado(false)];
    lados.forEach((l) => { glx.deleteBuffer(l.pos); glx.deleteBuffer(l.nor); });
    lados = novo;
    acordado = 120;
  }
  new ResizeObserver(redimensionar).observe(canvas);

  function argolas(l: Lado, ponta: number) {
    const xs = l.xs;
    if (l.esquerda) {
      xs[NC - 1] = ponta;
      for (let i = NC - 2; i >= 1; i--) xs[i] = Math.min(Math.max(xs[i], xs[i + 1] - sc), xs[i + 1] - so);
      xs[0] = -0.5;
    } else {
      xs[0] = ponta;
      for (let i = 1; i <= NC - 2; i++) xs[i] = Math.max(Math.min(xs[i], xs[i - 1] + sc), xs[i - 1] + so);
      xs[NC - 1] = 0.5;
    }
  }

  function simular(dt: number) {
    // a argola da ponta corre pelo varão (mola sem quicar)
    const k = 34, c = 2 * Math.sqrt(k);
    vel += (k * (alvo - prog) - c * vel) * dt;
    prog += vel * dt;
    const y0 = topo();
    const sub = 2, h = dt / sub;
    for (const l of lados) {
      const e = l.esquerda;
      argolas(l, pontaFechada(e) + (pontaAberta(e) - pontaFechada(e)) * prog);
      for (let i = 0; i < NC; i++) l.tec.prender(i, l.xs[i], y0, l.zBase + zDe(l.xs, i));
      // mouse: passar a mão na cortina
      if (mouse.vivo > 0.02) {
        const P = l.tec.pos, Q = l.tec.ant;
        for (let k2 = NC; k2 < l.tec.n; k2++) {
          const dx = P[k2 * 3] - mouse.x, dy = P[k2 * 3 + 1] - mouse.y, d2 = dx * dx + dy * dy, r = 0.16;
          if (d2 > r * r) continue;
          const f = (1 - Math.sqrt(d2) / r) * mouse.vivo * 0.35;
          Q[k2 * 3] -= mouse.vx * f;
          Q[k2 * 3 + 2] += Math.hypot(mouse.vx, mouse.vy) * f * 0.8;
        }
      }
      for (let s = 0; s < sub; s++) l.tec.passo(h, 6, 0.975, 6);
      l.tec.normais();
    }
    mouse.vivo *= 0.85;
    mouse.vx *= 0.5; mouse.vy *= 0.5;
  }

  function desenharMalha(m: Malha, mo: M4) {
    glx.uniformMatrix4fv(ouro.u('mo'), false, mo);
    glx.drawElements(glx.TRIANGLES, m.n, glx.UNSIGNED_SHORT, 0);
  }

  function desenhar() {
    ajustar(glx, canvas, 2);
    projecao();
    glx.clearColor(0, 0, 0, 0);
    glx.clear(glx.COLOR_BUFFER_BIT | glx.DEPTH_BUFFER_BIT);
    glx.enable(glx.DEPTH_TEST);

    glx.useProgram(pano.p);
    glx.uniformMatrix4fv(pano.u('pr'), false, pr);
    glx.uniform1f(pano.u('fundo'), 0.014);
    glx.uniform1f(pano.u('colunas'), NC);
    const lUv = atributo(glx, pano, 'uv', uvBuf, 2);
    glx.bindBuffer(glx.ELEMENT_ARRAY_BUFFER, idxBuf);
    for (const l of lados) {
      glx.bindBuffer(glx.ARRAY_BUFFER, l.pos);
      glx.bufferSubData(glx.ARRAY_BUFFER, 0, l.tec.pos);
      glx.bindBuffer(glx.ARRAY_BUFFER, l.nor);
      glx.bufferSubData(glx.ARRAY_BUFFER, 0, l.tec.nor);
      const a1 = atributo(glx, pano, 'p', l.pos, 3), a2 = atributo(glx, pano, 'n', l.nor, 3);
      glx.uniform1f(pano.u('zb'), l.zBase);
      glx.drawElements(glx.TRIANGLES, nIdx, glx.UNSIGNED_SHORT, 0);
      desligar(glx, [a1, a2]);
    }
    desligar(glx, [lUv]);

    // varão, ponteiras e argolas
    glx.useProgram(ouro.p);
    glx.uniformMatrix4fv(ouro.u('pr'), false, pr);
    const rv = raioVarao(), yv = yVarao(), ra = raioArgola();
    let a1 = atributo(glx, ouro, 'p', mCil.pos, 3), a2 = atributo(glx, ouro, 'n', mCil.nor, 3);
    glx.bindBuffer(glx.ELEMENT_ARRAY_BUFFER, mCil.idx);
    desenharMalha(mCil, m4.cadeia(m4.mover(0, yv, 0.06), m4.escala(1.2, rv, rv)));
    desligar(glx, [a1, a2]);
    a1 = atributo(glx, ouro, 'p', mBola.pos, 3); a2 = atributo(glx, ouro, 'n', mBola.nor, 3);
    glx.bindBuffer(glx.ELEMENT_ARRAY_BUFFER, mBola.idx);
    for (const x of [-0.5, 0.5]) desenharMalha(mBola, m4.cadeia(m4.mover(x, yv, 0.06), m4.escala(rv * 1.9, rv * 1.9, rv * 1.9)));
    desligar(glx, [a1, a2]);
    a1 = atributo(glx, ouro, 'p', mArgola.pos, 3); a2 = atributo(glx, ouro, 'n', mArgola.nor, 3);
    glx.bindBuffer(glx.ELEMENT_ARRAY_BUFFER, mArgola.idx);
    for (const l of lados)
      for (let i = 0; i < NC; i += 3)
        desenharMalha(mArgola, m4.cadeia(m4.mover(l.xs[i], yv, 0.06), m4.girarY(0.55), m4.escala(ra, ra, ra)));
    desligar(glx, [a1, a2]);
  }

  let visivel = false, t0 = performance.now();
  new IntersectionObserver(([en]) => {
    visivel = en.isIntersecting;
    if (visivel) acordado = Math.max(acordado, 30);
  }, { rootMargin: '100px 0px' }).observe(canvas);

  const quadro = (agora: number) => {
    const dt = Math.min(1 / 30, (agora - t0) / 1000);
    t0 = agora;
    if (visivel && acordado > 0 && !document.hidden) {
      simular(dt);
      desenhar();
      // dorme quando a cortina parou de vez (poupa bateria)
      if (Math.abs(vel) < 0.002 && Math.abs(alvo - prog) < 0.002 && mouse.vivo < 0.02) acordado--;
      else acordado = 90;
    }
    requestAnimationFrame(quadro);
  };
  requestAnimationFrame(quadro);

  return {
    abrir(sim: boolean) {
      alvo = sim ? 1 : 0;
      acordado = 120;
    },
  };
}
