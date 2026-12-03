// Seda 3D em WebGL puro (sem bibliotecas): um tecido de cetim que ondula
// sozinho e reage ao mouse/toque. Pausa quando sai da tela.

const VERT = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;

const FRAG = `
precision highp float;
uniform vec2 r; uniform float t; uniform vec2 m; uniform float f; uniform float s;
const vec3 AMEIXA=vec3(.231,.059,.118), AMEIXA2=vec3(.353,.102,.18), ROSE=vec3(.71,.404,.435), SEDA=vec3(.984,.953,.945), OURO=vec3(.784,.627,.416);
float h(vec2 q){
  float v=0.;
  v+=sin(q.x*1.15+t*.22+sin(q.y*1.25+t*.17)*1.5)*.55;
  v+=sin(q.y*2.05-t*.16+sin(q.x*1.65-t*.23)*1.2)*.3;
  v+=sin((q.x*.8+q.y)*3.4+t*.3+sin(q.x*2.2+t*.1)*.9)*.11;
  float d=length(q-m);
  v+=f*(.42*exp(-d*d*1.4)+.12*exp(-d*d*.9)*sin(d*7.-t*2.2));
  return v;
}
void main(){
  vec2 uv=(gl_FragCoord.xy-.5*r)/r.y;
  vec2 q=uv*(2.4-s*.6)+vec2(0.,s*1.2);
  float e=.004;
  float hx=h(q+vec2(e,0.))-h(q-vec2(e,0.));
  float hy=h(q+vec2(0.,e))-h(q-vec2(0.,e));
  vec3 n=normalize(vec3(-hx,-hy,2.*e*1.1));
  vec3 L=normalize(vec3(-.45,.65,.7));
  vec3 H=normalize(L+vec3(0.,0.,1.));
  float dif=clamp(dot(n,L),0.,1.);
  float spec=pow(max(dot(n,H),0.),36.);
  float brilho=pow(max(dot(n,H),0.),6.);
  vec3 c=mix(AMEIXA*.75,AMEIXA2,smoothstep(.15,.85,dif));
  c=mix(c,ROSE,pow(dif,4.)*.75);
  c+=mix(OURO,SEDA,.5)*brilho*.12+SEDA*spec*.5;
  float vin=smoothstep(1.35,.2,length(uv*vec2(.85,1.)));
  c*=mix(.55,1.,vin);
  c=mix(c,AMEIXA*.6,s*.55);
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
  const ur = u('r'), ut = u('t'), um = u('m'), uf = u('f'), us = u('s');

  // resolução reduzida: o tecido é macio, não precisa de pixel perfeito
  const escala = Math.min(devicePixelRatio, 1.5) * (innerWidth < 700 ? 0.55 : 0.7);
  const ajustar = () => {
    canvas.width = Math.round(canvas.clientWidth * escala);
    canvas.height = Math.round(canvas.clientHeight * escala);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(ur, canvas.width, canvas.height);
  };
  ajustar();
  new ResizeObserver(ajustar).observe(canvas);

  const alvo = { x: 0.6, y: -0.2, f: 0 };
  const atual = { x: 0.6, y: -0.2, f: 0 };
  let rolagem = 0;
  const mover = (cx: number, cy: number) => {
    const r = canvas.getBoundingClientRect();
    const k = 2.4 / r.height;
    alvo.x = (cx - r.left - r.width / 2) * k;
    alvo.y = -(cy - r.top - r.height / 2) * k;
    alvo.f = 1;
  };
  addEventListener('pointermove', (e) => mover(e.clientX, e.clientY), { passive: true });
  addEventListener('touchmove', (e) => e.touches[0] && mover(e.touches[0].clientX, e.touches[0].clientY), { passive: true });
  document.addEventListener('pointerleave', () => (alvo.f = 0));

  let visivel = true;
  new IntersectionObserver(([en]) => (visivel = en.isIntersecting)).observe(canvas);

  let t0 = performance.now();
  let tempo = 8;
  const quadro = (agora: number) => {
    const dt = Math.min(0.05, (agora - t0) / 1000);
    t0 = agora;
    if (visivel && !document.hidden) {
      if (!opcoes.reduzido) tempo += dt;
      atual.x += (alvo.x - atual.x) * 0.06;
      atual.y += (alvo.y - atual.y) * 0.06;
      atual.f += (alvo.f - atual.f) * 0.04;
      gl.uniform1f(ut, tempo);
      gl.uniform2f(um, atual.x, atual.y);
      gl.uniform1f(uf, atual.f);
      gl.uniform1f(us, rolagem);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    requestAnimationFrame(quadro);
  };
  requestAnimationFrame(quadro);

  return { setRolagem: (v: number) => (rolagem = v) };
}
