// Cetim vinho em WebGL puro (sem bibliotecas): dobras longas que ondulam devagar.
// O mouse empurra o tecido e muda a luz; no celular, a luz segue a inclinação do aparelho.
// Pausa quando sai da tela.

const VERT = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;

const FRAG = `
precision highp float;
uniform vec2 r; uniform float t; uniform vec2 m; uniform float f; uniform float s; uniform vec2 g;
const vec3 V0=vec3(.10,.016,.043), V1=vec3(.27,.045,.10), V2=vec3(.50,.11,.19), ROSA=vec3(.88,.56,.58), LUZ=vec3(1.,.91,.87);
const vec2 D1=vec2(.922,.388), D2=vec2(-.33,.944);
// altura do tecido: dobras numa direção só (é isso que faz parecer cetim, e não manchas)
float h(vec2 q){
  float w=sin(dot(q,D2)*.7+t*.12)*1.4+sin(dot(q,D1)*.4-t*.08)*.8;
  float v=sin(dot(q,D1)*2.4+w+t*.2)*.42;
  v+=sin(dot(q,D1)*5.3+w*1.6-t*.13+1.7)*.12;
  v+=sin(dot(q,D1)*9.1+w*2.+t*.09)*.025;
  float d=length(q-m);
  v+=f*.35*exp(-d*d*1.2);
  return v;
}
void main(){
  vec2 uv=(gl_FragCoord.xy-.5*r)/r.y;
  vec2 q=uv*(3.-s*.5)+vec2(0.,s);
  float e=.01;
  float hx=(h(q+vec2(e,0.))-h(q-vec2(e,0.)))/(2.*e);
  float hy=(h(q+vec2(0.,e))-h(q-vec2(0.,e)))/(2.*e);
  vec3 n=normalize(vec3(-hx*.6,-hy*.6,1.));
  vec3 L=normalize(vec3(-.45+g.x,.55+g.y,.7));
  vec3 H=normalize(L+vec3(0.,0.,1.));
  float dif=max(dot(n,L),0.);
  float nh=max(dot(n,H),0.);
  vec3 c=mix(V0,V1,smoothstep(.05,.6,dif));
  c=mix(c,V2,smoothstep(.6,.97,dif));
  c+=ROSA*pow(nh,9.)*.3;
  c+=LUZ*pow(nh,70.)*.5;
  c+=V2*pow(1.-n.z,1.6)*.3;
  float vin=smoothstep(1.45,.2,length(uv*vec2(.8,1.)));
  c*=mix(.55,1.,vin);
  c=mix(c,V0,s*.5);
  gl_FragColor=vec4(c,1.);
}`;

export function iniciarSeda(canvas: HTMLCanvasElement, opcoes: { reduzido: boolean }) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) {
    canvas.classList.add('sem-webgl');
    return null;
  }
  const sh = (tipo: number, src: string) => {
    const s = gl.createShader(tipo)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    canvas.classList.add('sem-webgl');
    return null;
  }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const u = (n: string) => gl.getUniformLocation(prog, n);
  const ur = u('r'), ut = u('t'), um = u('m'), uf = u('f'), us = u('s'), ug = u('g');

  // resolução reduzida: o tecido é macio, não precisa de pixel perfeito (e poupa bateria)
  const escala = Math.min(devicePixelRatio, 1.5) * (innerWidth < 700 ? 0.5 : 0.7);
  const ajustar = () => {
    canvas.width = Math.round(canvas.clientWidth * escala);
    canvas.height = Math.round(canvas.clientHeight * escala);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(ur, canvas.width, canvas.height);
  };
  ajustar();
  new ResizeObserver(ajustar).observe(canvas);

  const alvo = { x: 0.6, y: -0.2, f: 0, gx: 0, gy: 0 };
  const atual = { ...alvo };
  let rolagem = 0;

  if (!opcoes.reduzido) {
    const mover = (cx: number, cy: number) => {
      const r = canvas.getBoundingClientRect();
      const k = 3 / r.height;
      alvo.x = (cx - r.left - r.width / 2) * k;
      alvo.y = -(cy - r.top - r.height / 2) * k;
      alvo.f = 1;
      // a luz acompanha um pouco o mouse
      alvo.gx = ((cx - r.left) / r.width - 0.5) * 0.5;
      alvo.gy = -((cy - r.top) / r.height - 0.5) * 0.35;
    };
    addEventListener('pointermove', (e) => e.pointerType === 'mouse' && mover(e.clientX, e.clientY), { passive: true });
    document.addEventListener('pointerleave', () => (alvo.f = 0));

    // celular: a luz segue a inclinação do aparelho
    const inclinar = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return;
      alvo.gx = Math.max(-1, Math.min(1, e.gamma / 35)) * 0.55;
      alvo.gy = Math.max(-1, Math.min(1, (e.beta - 45) / 35)) * -0.4;
    };
    const DO = (window as any).DeviceOrientationEvent;
    if (DO && typeof DO.requestPermission === 'function') {
      // iPhone pede permissão: pergunta no primeiro toque na seda
      canvas.parentElement?.addEventListener('touchend', () => {
        DO.requestPermission().then((s: string) => s === 'granted' && addEventListener('deviceorientation', inclinar)).catch(() => {});
      }, { once: true });
    } else if (DO) {
      addEventListener('deviceorientation', inclinar);
    }
  }

  let visivel = true;
  new IntersectionObserver(([en]) => (visivel = en.isIntersecting)).observe(canvas);

  let t0 = performance.now();
  let tempo = 8;
  const quadro = (agora: number) => {
    const dt = Math.min(0.05, (agora - t0) / 1000);
    t0 = agora;
    if (visivel && !document.hidden) {
      if (!opcoes.reduzido) tempo += dt;
      for (const k of ['x', 'y', 'gx', 'gy'] as const) atual[k] += (alvo[k] - atual[k]) * 0.05;
      atual.f += (alvo.f - atual.f) * 0.04;
      gl.uniform1f(ut, tempo);
      gl.uniform2f(um, atual.x, atual.y);
      gl.uniform1f(uf, atual.f);
      gl.uniform1f(us, rolagem);
      gl.uniform2f(ug, atual.gx, atual.gy);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    requestAnimationFrame(quadro);
  };
  requestAnimationFrame(quadro);

  return { setRolagem: (v: number) => (rolagem = v) };
}
