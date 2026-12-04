// Luz de fim de tarde entrando pela janela da loja: o desenho da janela (com as
// travessas) e a sombra das folhas balançando caem por cima da seção. O canvas fica
// por cima de tudo com "multiply", então só escurece onde é sombra. Ao rolar, o sol anda.

import { contexto, programa, buffer, atributo, type GL } from './gl';

const VS = `attribute vec2 p; void main(){ gl_Position=vec4(p,0.,1.); }`;

const FS = `
precision mediump float;
uniform vec2 res; uniform float esc; uniform float tempo; uniform float sol; uniform vec2 tam;
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float ruido(vec2 p){
  vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
}
float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<4;i++){ v+=a*ruido(p); p=p*2.03+17.1; a*=.5; } return v; }
void main(){
  vec2 P=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y)/esc;
  // a luz entra inclinada, de cima e da esquerda
  vec2 q=P; q.x-=q.y*.48; q.x-=(sol-.5)*tam.x*.5;
  vec2 jan=vec2(max(tam.x*.55,420.),tam.y*1.05);
  vec2 o=vec2(tam.x*.18,-tam.y*.05);
  vec2 u=(q-o)/jan;
  float pen=.035; // penumbra: borda macia, como luz de verdade
  float dentro=smoothstep(0.,pen,u.x)*(1.-smoothstep(1.-pen,1.,u.x))*smoothstep(0.,pen,u.y)*(1.-smoothstep(1.-pen,1.,u.y));
  // travessas da janela: 2 colunas e 3 linhas
  vec2 g=fract(u*vec2(2.,3.));
  vec2 gd=min(g,1.-g)*jan/vec2(2.,3.);
  float vidro=smoothstep(4.,18.,min(gd.x,gd.y));
  // folhas lá fora, balançando com o vento
  vec2 vento=vec2(sin(tempo*.37)*.35+sin(tempo*.83)*.12,tempo*.025);
  float f=fbm(q*.0042+vento);
  float folhas=smoothstep(.48,.66,f);
  float luz=dentro*vidro*(1.-folhas*.7);
  vec3 sombra=vec3(.935,.885,.89), claro=vec3(1.,.995,.975);
  gl_FragColor=vec4(mix(sombra,claro,luz),1.);
}`;

export function iniciarJanela(secao: HTMLElement, canvas: HTMLCanvasElement) {
  const gl = contexto(canvas, { antialias: false, alpha: false });
  if (!gl) return null;
  const glx: GL = gl;
  let prog;
  try {
    prog = programa(gl, VS, FS);
  } catch (e) {
    console.warn(e);
    return null;
  }
  const quad = buffer(gl, new Float32Array([-1, -1, 3, -1, -1, 3]));
  let visivel = false, tempo = Math.random() * 50, t0 = performance.now();
  new IntersectionObserver(([en]) => (visivel = en.isIntersecting), { rootMargin: '100px 0px' }).observe(secao);

  const quadro = (agora: number) => {
    const dt = Math.min(0.05, (agora - t0) / 1000);
    t0 = agora;
    tempo += dt;
    if (visivel && !document.hidden) {
      const W = canvas.clientWidth, H = canvas.clientHeight;
      // a luz é macia: meia resolução basta (e poupa bateria)
      const esc = 0.5;
      const PW = Math.max(1, Math.round(W * esc)), PH = Math.max(1, Math.round(H * esc));
      if (canvas.width !== PW || canvas.height !== PH) { canvas.width = PW; canvas.height = PH; }
      glx.viewport(0, 0, PW, PH);
      const R = secao.getBoundingClientRect();
      const sol = Math.max(0, Math.min(1, (innerHeight - R.top) / (innerHeight + R.height)));
      glx.useProgram(prog.p);
      glx.uniform2f(prog.u('res'), PW, PH);
      glx.uniform1f(prog.u('esc'), esc);
      glx.uniform1f(prog.u('tempo'), tempo);
      glx.uniform1f(prog.u('sol'), sol);
      glx.uniform2f(prog.u('tam'), W, H);
      const l = atributo(glx, prog, 'p', quad, 2);
      glx.drawArrays(glx.TRIANGLES, 0, 3);
      if (l >= 0) glx.disableVertexAttribArray(l);
    }
    requestAnimationFrame(quadro);
  };
  requestAnimationFrame(quadro);
  secao.classList.add('com-janela');
  return {};
}
