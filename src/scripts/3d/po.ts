// Entrada: pó dourado que gira, forma o símbolo da loja, brilha e é soprado para cima.
// Tudo acontece na placa de vídeo (cada grão calcula a própria posição pelo tempo).

import { contexto, programa, buffer, atributo, type GL } from './gl';

const VS = `
attribute vec2 alvo; attribute vec4 rnd;
uniform vec2 res; uniform float t; uniform float saida; uniform float px;
varying float vA; varying float vBrilho; varying float vCor;
const float PI=3.14159;
void main(){
  // chegada: cada grão sai de um lugar do redemoinho, com um atraso
  float d=rnd.x*.5;
  float p=clamp((t-d)/1.05,0.,1.);
  float e=1.-pow(1.-p,4.);
  float a0=rnd.y*PI*2., r0=(.55+rnd.z*.7)*max(res.x,res.y);
  vec2 ini=vec2(cos(a0),sin(a0))*r0;
  vec2 q=mix(ini,alvo,e);
  float giro=(1.-e)*2.6;
  q=mat2(cos(giro),sin(giro),-sin(giro),cos(giro))*q;
  // parado, respira um pouquinho
  q+=vec2(sin(t*2.+rnd.w*30.),cos(t*1.7+rnd.x*30.))*1.2*e;
  // saída: o vento sopra para cima e para os lados
  float s=saida*saida;
  q+=vec2((rnd.z-.5)*500.+sin(rnd.y*20.+saida*4.)*80., 260.+rnd.w*900.)*s;
  vA=e*(1.-smoothstep(.35,1.,saida));
  // um brilho passa pelo símbolo na diagonal
  float faixa=(alvo.x+alvo.y)/(res.y*.5);
  vBrilho=exp(-pow((faixa-(t-1.45)*2.4)*2.2,2.));
  vCor=rnd.w;
  gl_Position=vec4(q/(res*.5),0.,1.);
  gl_PointSize=px*(1.2+rnd.z*1.6)*(1.+vBrilho*.8)*(1.+(1.-e)*1.5);
}`;

const FS = `
precision mediump float;
varying float vA; varying float vBrilho; varying float vCor;
void main(){
  float d=length(gl_PointCoord-.5);
  float a=smoothstep(.5,.1,d)*vA;
  vec3 c=mix(vec3(.78,.58,.33),vec3(1.,.9,.68),vCor);
  c=mix(c,vec3(1.,.97,.9),vBrilho*.8);
  a*=.5+vBrilho*.7;
  gl_FragColor=vec4(c*a,a);
}`;

/** Prepara o pó a partir da imagem do símbolo. Resolve null se não der (sem WebGL, imagem não veio...). */
export async function prepararPo(canvas: HTMLCanvasElement, src: string, alturaSimbolo: number) {
  const gl = contexto(canvas, { antialias: false, alpha: true });
  if (!gl) return null;
  const glx: GL = gl;
  let prog;
  try {
    prog = programa(gl, VS, FS);
  } catch (e) {
    console.warn(e);
    return null;
  }
  const img = new Image();
  img.src = src;
  try {
    await Promise.race([img.decode(), new Promise((_, n) => setTimeout(n, 900))]);
  } catch {
    return null;
  }

  // lê a imagem pequena e guarda onde tem tinta
  const celular = innerWidth < 700;
  const L = celular ? 110 : 160;
  const A = Math.round((L * img.naturalHeight) / img.naturalWidth);
  const c2 = document.createElement('canvas');
  c2.width = L; c2.height = A;
  const ctx = c2.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, L, A);
  const dados = ctx.getImageData(0, 0, L, A).data;
  const escala = alturaSimbolo / A;
  const alvos: number[] = [];
  for (let y = 0; y < A; y++)
    for (let x = 0; x < L; x++) {
      if (dados[(y * L + x) * 4 + 3] < 110) continue;
      alvos.push((x - L / 2 + Math.random() - 0.5) * escala, (A / 2 - y + Math.random() - 0.5) * escala);
    }
  const n = alvos.length / 2;
  const rnd = new Float32Array(n * 4);
  for (let i = 0; i < rnd.length; i++) rnd[i] = Math.random();
  const bAlvo = buffer(gl, new Float32Array(alvos)), bRnd = buffer(gl, rnd);

  const dpr = Math.min(devicePixelRatio || 1, 2);
  let t = 0, saida = 0, rodando = true, t0 = 0;
  const desenhar = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    glx.viewport(0, 0, canvas.width, canvas.height);
    glx.clearColor(0, 0, 0, 0);
    glx.clear(glx.COLOR_BUFFER_BIT);
    glx.useProgram(prog.p);
    glx.uniform2f(prog.u('res'), w, h);
    glx.uniform1f(prog.u('t'), t);
    glx.uniform1f(prog.u('saida'), saida);
    glx.uniform1f(prog.u('px'), dpr * (escala * 0.9 + 0.4));
    atributo(glx, prog, 'alvo', bAlvo, 2);
    atributo(glx, prog, 'rnd', bRnd, 4);
    glx.enable(glx.BLEND);
    glx.blendFunc(glx.ONE, glx.ONE);
    glx.drawArrays(glx.POINTS, 0, n);
  };
  const quadro = (agora: number) => {
    if (!rodando) return;
    if (!t0) t0 = agora;
    t = (agora - t0) / 1000;
    desenhar();
    requestAnimationFrame(quadro);
  };

  return {
    comecar() { requestAnimationFrame(quadro); },
    /** 0 = parado no símbolo, 1 = tudo soprado */
    set saida(v: number) { saida = v; },
    get saida() { return saida; },
    parar() {
      rodando = false;
      glx.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
