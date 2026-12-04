// "A luz": um anúncio que acontece enquanto a pessoa rola a página.
// Tudo começa no escuro; uma luz pisca e acende, passa pelo tecido (luz rasante,
// que levanta a textura da trama), desce pelo caimento, brilha nos botões e,
// no fim, explode num clarão que troca a página inteira do escuro para o claro.
// Um único shader desenha fundo, fotos, feixe de luz, poeira e clarão.

import { contexto, programa, buffer, atributo, carregarImagem, type GL } from './gl';

export type FotoLuz = { src: string };

const VS = `attribute vec2 p; void main(){ gl_Position=vec4(p,0.,1.); }`;

const FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 res; uniform float dpr; uniform float tempo;
uniform sampler2D t0; uniform sampler2D t1; uniform sampler2D t2;
uniform vec4 r0; uniform vec4 r1; uniform vec4 r2;   // retângulo da foto (px): x, y, largura, altura
uniform vec4 c0; uniform vec4 c1; uniform vec4 c2;   // recorte: centro x, centro y, zoom, opacidade
uniform vec3 luz;      // alvo da luz (px) e raio
uniform vec4 lp;       // intensidade, altura da luz, relevo, estrela
uniform vec3 fx;       // origem do feixe (px) e força
uniform float clarao;  // 0 = escuro, 1 = tudo claro
uniform float amb;
uniform vec2 mouse;
const vec3 ESCURO=vec3(.032,.006,.015), FUNDO=vec3(.17,.035,.075), SEDA=vec3(.984,.953,.945);
const vec3 QUENTE=vec3(1.,.87,.72), BRANCO=vec3(1.,.96,.9);

float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float ruido(vec2 p){
  vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
}
float lum(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
float caixa(vec2 P, vec4 r, float k){
  vec2 q=abs(P-(r.xy+r.zw*.5))-r.zw*.5+k;
  return length(max(q,0.))+min(max(q.x,q.y),0.)-k;
}

vec3 iluminar(vec3 col, vec3 n, vec2 P){
  vec3 l=normalize(vec3(luz.xy-P,lp.y));
  float dif=max(dot(n,l),0.);
  float queda=pow(1.-smoothstep(luz.z*.08,luz.z,length(P-luz.xy)),1.3);
  vec3 h=normalize(l+vec3(0.,0.,1.));
  float sp=pow(max(dot(n,h),0.),36.);
  return col*(amb+dif*queda*lp.x*QUENTE)+BRANCO*sp*queda*lp.x*.18;
}

vec4 foto(sampler2D t, vec4 r, vec4 c, vec2 P, float dia){
  if(c.w<.002||r.z<1.) return vec4(0.);
  float m=(1.-smoothstep(-.8,.8,caixa(P,r,6.)))*c.w;
  if(m<=0.) return vec4(0.);
  vec2 uv=(P-r.xy)/r.zw;
  float ra=r.z/r.w;
  vec2 s=ra>.75?vec2(1.,.75/ra):vec2(ra/.75,1.);
  vec2 tuv=clamp(c.xy+(uv-.5)*s/c.z,.001,.999);
  vec3 col=texture2D(t,tuv).rgb;
  // relevo a partir do brilho da foto: é o que faz a trama "saltar" com a luz rasante
  // lido num mip mais macio: relevo de tecido, sem virar plástico amassado
  float e=3./1024.;
  float hx=lum(texture2D(t,tuv+vec2(e,0.),1.5).rgb)-lum(texture2D(t,tuv-vec2(e,0.),1.5).rgb);
  float hy=lum(texture2D(t,tuv+vec2(0.,e),1.5).rgb)-lum(texture2D(t,tuv-vec2(0.,e),1.5).rgb);
  vec3 n=normalize(vec3(-hx*lp.z,-hy*lp.z,1.));
  vec3 escuro=iluminar(col,n,P);
  // luz do dia: a foto como ela é, com um brilho leve que acompanha o mouse
  float br=exp(-pow(length(P-mouse)/(r.z*.7),2.))*.1;
  vec3 claro=col*(1.+br)+BRANCO*br*.25;
  return vec4(mix(escuro,claro,dia),m);
}

void main(){
  vec2 P=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y)/dpr;
  vec2 tela=res/dpr;
  float I=lp.x;
  // clarão: um círculo de luz que cresce a partir do alvo
  float R=clarao*length(tela)*1.1;
  float dc=length(P-luz.xy);
  float dia=clarao>.998?1.:(1.-smoothstep(R-140.,R,dc))*step(.001,clarao);
  // fundo escuro, com a luz batendo na parede atrás
  vec2 hq=(P-luz.xy)/vec2(luz.z*1.7,luz.z*1.25);
  float halo=exp(-dot(hq,hq)*1.5)*min(I,1.4);
  vec3 cor=mix(ESCURO,FUNDO,halo*.85);
  vec2 v=P/tela-.5;
  cor*=1.-.9*dot(v,v);
  // fundo claro com sombra macia embaixo das fotos
  float sombra=(1.-smoothstep(-12.,50.,caixa(P-vec2(0.,18.),r0,6.)))*c0.w;
  sombra+=(1.-smoothstep(-12.,50.,caixa(P-vec2(0.,18.),r1,6.)))*c1.w;
  sombra+=(1.-smoothstep(-12.,50.,caixa(P-vec2(0.,18.),r2,6.)))*c2.w;
  cor=mix(cor,SEDA*(1.-min(sombra,1.)*.13),dia);
  // fotos
  vec4 f=foto(t0,r0,c0,P,dia); cor=mix(cor,f.rgb,f.a);
  f=foto(t1,r1,c1,P,dia); cor=mix(cor,f.rgb,f.a);
  f=foto(t2,r2,c2,P,dia); cor=mix(cor,f.rgb,f.a);
  // feixe de luz com poeira flutuando
  if(fx.z>.001&&I>.001){
    vec2 S=fx.xy, dir=luz.xy-S; float L=max(length(dir),1.); dir/=L;
    vec2 d=P-S; float al=dot(d,dir); float pe=length(d-dir*al);
    float w=mix(luz.z*.04,luz.z*.72,clamp(al/L,0.,1.2));
    float b=(1.-smoothstep(w*.1,w,pe))*smoothstep(0.,L*.35,al)*(1.-smoothstep(L*.9,L*1.3,al));
    b*=.5+.5*ruido(vec2(pe*.012,al*.003-tempo*.12));
    float po=0.;
    for(int k=0;k<3;k++){
      float esc=55.+float(k)*40.;
      vec2 g=P/esc+vec2(float(k)*3.7,tempo*(.06+float(k)*.035));
      vec2 id=floor(g), fr=fract(g)-.5;
      vec2 o=vec2(hash(id),hash(id+7.3))-.5;
      float hh=hash(id+13.1);
      po+=(1.-smoothstep(0.,.07,length(fr-o*.7)))*step(.6,hh)*(.45+.55*sin(tempo*(1.5+hh*2.)+hh*40.));
    }
    cor+=QUENTE*(b*.3+po*b*1.7)*min(I,1.6)*fx.z*(1.-dia);
  }
  // brilho em estrela (no acabamento)
  if(lp.w>.001){
    vec2 q=P-luz.xy;
    float st=exp(-abs(q.y)/1.6)*exp(-abs(q.x)/95.)+exp(-abs(q.x)/1.6)*exp(-abs(q.y)/75.);
    st+=exp(-length(q)/11.)*1.4;
    cor+=BRANCO*st*lp.w;
  }
  // anel dourado na frente do clarão
  if(clarao>.001&&clarao<.998) cor+=QUENTE*exp(-pow((dc-R)/80.,2.))*.7;
  // no escuro, o brilho estoura macio (como numa câmera), em vez de virar branco chapado
  cor=mix(1.-exp(-cor*1.5),cor,dia);
  // grão de filme no escuro
  cor+=(hash(floor(P*dpr)+fract(tempo*7.)*113.)-.5)*.04*(1.-dia);
  gl_FragColor=vec4(cor,1.);
}`;

type Ret = { x: number; y: number; w: number; h: number; tex: number; cx: number; cy: number; zoom: number; a: number };
const VAZIO: Ret = { x: 0, y: 0, w: 0, h: 0, tex: 0, cx: 0.5, cy: 0.5, zoom: 1, a: 0 };

const lim = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const suave = (t: number) => t * t * (3 - 2 * t);
const seg = (p: number, a: number, b: number) => suave(lim((p - a) / (b - a)));
const env = (p: number, a: number, b: number, c: number, d: number) => seg(p, a, b) * (1 - seg(p, c, d));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function iniciarLuz(o: {
  secao: HTMLElement;
  canvas: HTMLCanvasElement;
  fotos: FotoLuz[];
  textos: HTMLElement[];
  links: HTMLAnchorElement[];
  cta: HTMLElement | null;
}) {
  const { secao, canvas } = o;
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

  // ---------- fotos (texturas quadradas de 1024, com mipmap) ----------
  const texturas: (WebGLTexture | null)[] = o.fotos.map(() => null);
  const vazia = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, vazia);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([40, 10, 20, 255]));
  let carregou = false;
  const carregar = () => {
    if (carregou) return;
    carregou = true;
    o.fotos.forEach((f, i) =>
      carregarImagem(f.src).then((img) => {
        const c = document.createElement('canvas');
        c.width = c.height = 1024;
        const ctx = c.getContext('2d')!;
        // recorte 3:4 no centro
        const ar = img.naturalWidth / img.naturalHeight;
        let sw = img.naturalWidth, sh = img.naturalHeight, sx = 0, sy = 0;
        if (ar > 0.75) { sw = sh * 0.75; sx = (img.naturalWidth - sw) / 2; } else { sh = sw / 0.75; sy = (img.naturalHeight - sh) * 0.3; }
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, 1024, 1024);
        const t = glx.createTexture()!;
        glx.bindTexture(glx.TEXTURE_2D, t);
        glx.texImage2D(glx.TEXTURE_2D, 0, glx.RGBA, glx.RGBA, glx.UNSIGNED_BYTE, c);
        glx.generateMipmap(glx.TEXTURE_2D);
        glx.texParameteri(glx.TEXTURE_2D, glx.TEXTURE_MIN_FILTER, glx.LINEAR_MIPMAP_LINEAR);
        glx.texParameteri(glx.TEXTURE_2D, glx.TEXTURE_MAG_FILTER, glx.LINEAR);
        glx.texParameteri(glx.TEXTURE_2D, glx.TEXTURE_WRAP_S, glx.CLAMP_TO_EDGE);
        glx.texParameteri(glx.TEXTURE_2D, glx.TEXTURE_WRAP_T, glx.CLAMP_TO_EDGE);
        texturas[i] = t;
      }).catch(() => {}),
    );
  };
  const ocioso = () => ('requestIdleCallback' in window ? requestIdleCallback(carregar, { timeout: 3000 }) : setTimeout(carregar, 2000));
  if (document.readyState === 'complete') ocioso();
  else addEventListener('load', ocioso, { once: true });

  // ---------- entrada do usuário ----------
  const m = { x: 0, y: 0, ax: 0, ay: 0, px: -999, py: -999 };
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    m.ax = (e.clientX / innerWidth - 0.5) * 2;
    m.ay = (e.clientY / innerHeight - 0.5) * 2;
    m.px = e.clientX; m.py = e.clientY;
  }, { passive: true });
  addEventListener('deviceorientation', (e) => {
    if (e.gamma == null || e.beta == null) return;
    m.ax = lim(e.gamma / 30, -1, 1);
    m.ay = lim((e.beta - 50) / 35, -1, 1);
  });

  // a luz "liga" com umas piscadas, no tempo dela (não depende da rolagem)
  let ligadaEm = -1;
  const piscar = (t: number) => {
    if (t < 0) return 0;
    const passos: [number, number][] = [[0.06, 0.85], [0.13, 0.05], [0.19, 0.7], [0.3, 0.08], [0.36, 1], [0.42, 0.45], [9, 1]];
    for (const [ate, v] of passos) if (t < ate) return v;
    return 1;
  };

  // ---------- a cena em cada ponto da rolagem ----------
  function cena(p: number, W: number, H: number, tempo: number) {
    const cel = W < 760;
    const r: Ret[] = [{ ...VAZIO }, { ...VAZIO }, { ...VAZIO }];
    const s = {
      luz: [W / 2, H / 2, H * 0.5], int: 0, alt: 400, relevo: 1, estrela: 0, fonte: [W / 2, -H * 0.4], feixe: 0,
      clarao: 0, amb: 0.03, textos: [0, 0, 0, 0, 0, 0], cta: 0,
    };
    const mx = m.x * W * 0.035, my = m.y * H * 0.03;

    if (p < 0.27) {
      // 1. escuro → a luz acende em cima da peça
      const h = cel ? Math.min(H * 0.58, (W * 0.8) / 0.75) : H * 0.8, w = h * 0.75;
      const x = (W - w) / 2, y = cel ? H * 0.3 : H * 0.11;
      r[0] = { x, y, w, h, tex: 0, cx: 0.5, cy: 0.42, zoom: 1 + 0.08 * seg(p, 0, 0.27), a: 1 };
      if (p >= 0.055 && ligadaEm < 0) ligadaEm = tempo;
      if (p < 0.045) ligadaEm = -1;
      const desce = seg(p, 0.06, 0.2);
      s.luz = [W / 2 + mx, y + h * mix(0.1, 0.45, desce) + my, mix(h * 0.35, h * 0.9, desce)];
      s.int = piscar(ligadaEm < 0 ? -1 : tempo - ligadaEm) * (1 - seg(p, 0.22, 0.27)) * 1.05;
      s.alt = 520; s.fonte = [W / 2, -H * 0.45]; s.feixe = 1; s.amb = 0.035;
      s.textos[0] = 1 - seg(p, 0.025, 0.055);
      s.textos[1] = env(p, 0.09, 0.13, 0.2, 0.24);
    } else if (p < 0.46) {
      // 2. o tecido: luz rasante, de lado, varrendo a trama
      const q = cel ? { x: W * 0.05, y: H * 0.1, w: W * 0.9, h: H * 0.5 } : { x: W * 0.4, y: H * 0.1, w: W * 0.54, h: H * 0.8 };
      const k = seg(p, 0.27, 0.46);
      r[0] = { ...q, tex: 1, cx: mix(0.44, 0.5, k), cy: 0.72, zoom: mix(1.5, 1.75, k), a: 1 };
      s.luz = [q.x + q.w * mix(-0.15, 1.15, seg(p, 0.28, 0.45)), q.y + q.h * 0.5 + my, q.w * 0.75];
      s.int = env(p, 0.27, 0.3, 0.43, 0.46) * 2.1; s.alt = 90; s.relevo = 0.9; s.amb = 0.06;
      s.fonte = [-W * 0.35, q.y + q.h * 0.3]; s.feixe = 0.55;
      s.textos[2] = env(p, 0.29, 0.32, 0.42, 0.45);
    } else if (p < 0.64) {
      // 3. o caimento: a luz desce acompanhando a peça
      const h = cel ? Math.min(H * 0.58, (W * 0.8) / 0.75) : H * 0.84, w = h * 0.75;
      const q = cel ? { x: (W - w) / 2, y: H * 0.08, w, h } : { x: W * 0.1, y: H * 0.08, w, h };
      const k = seg(p, 0.46, 0.64);
      r[0] = { ...q, tex: 2, cx: 0.5, cy: mix(0.52, 0.6, k), zoom: 1.5, a: 1 };
      s.luz = [q.x + q.w * 0.5 + mx, q.y + q.h * mix(0.05, 0.92, seg(p, 0.47, 0.62)), q.w * 0.8];
      s.int = env(p, 0.46, 0.49, 0.61, 0.64) * 1.5; s.alt = 240; s.relevo = 0.8;
      s.fonte = [q.x + q.w / 2, -H * 0.4]; s.feixe = 1;
      s.textos[3] = env(p, 0.48, 0.51, 0.6, 0.63);
    } else if (p < 0.8) {
      // 4. o acabamento: um ponto de luz passeia pelos botões e faz brilhar
      const q = cel ? { x: W * 0.05, y: H * 0.1, w: W * 0.9, h: H * 0.5 } : { x: W * 0.42, y: H * 0.1, w: W * 0.5, h: H * 0.8 };
      const k = seg(p, 0.64, 0.8), t = seg(p, 0.65, 0.79);
      r[0] = { ...q, tex: 3, cx: 0.575, cy: mix(0.42, 0.56, k), zoom: 2.2, a: 1 };
      const e = env(p, 0.64, 0.67, 0.77, 0.8);
      s.luz = [q.x + q.w * (0.5 + Math.sin(t * Math.PI * 2) * 0.03) + mx * 0.3, q.y + q.h * mix(0.2, 0.8, t), q.w * 0.55];
      s.int = e * 2.2; s.alt = 150; s.relevo = 1.1; s.amb = 0.08;
      s.estrela = e * (0.55 + 0.45 * Math.sin(tempo * 5.3) * Math.sin(tempo * 3.1));
      s.fonte = [W * 1.25, -H * 0.3]; s.feixe = 0.7;
      s.textos[4] = env(p, 0.66, 0.69, 0.76, 0.79);
    } else {
      // 5. as três peças juntas, a luz cresce e explode num clarão: a página vira dia
      const w = cel ? W * 0.28 : Math.min(W * 0.2, H * 0.5 * 0.75), h = w / 0.75, gap = cel ? W * 0.03 : W * 0.025;
      const x0 = (W - (3 * w + 2 * gap)) / 2, y = cel ? H * 0.36 : H * 0.34;
      const ordem = [0, 2, 1], zoom = [1, 1.3, 1.08], cy = [0.42, 0.55, 0.55];
      for (let i = 0; i < 3; i++) {
        const a = seg(p, 0.8 + i * 0.015, 0.84 + i * 0.015);
        r[i] = { x: x0 + i * (w + gap), y: y + (1 - a) * 40, w, h, tex: ordem[i], cx: 0.5, cy: cy[i], zoom: zoom[i], a };
      }
      s.clarao = seg(p, 0.86, 0.93);
      s.luz = [W / 2 + mx, y + h * 0.35 + my, mix(W * 0.35, W * 0.95, seg(p, 0.8, 0.9))];
      s.int = seg(p, 0.8, 0.84) * 1.1 + seg(p, 0.84, 0.9) * 0.5; s.alt = 700; s.relevo = 0.7;
      s.fonte = [W / 2, -H * 0.5]; s.feixe = 1 - s.clarao;
      s.textos[5] = seg(p, 0.91, 0.95);
      s.cta = seg(p, 0.93, 0.97);
    }
    return { r, s };
  }

  // ---------- desenho ----------
  const u = (n: string) => prog.u(n);
  let visivel = false, t0 = performance.now(), tempo = 0, temaAtual = '';
  const opac = o.textos.map(() => -1);
  new IntersectionObserver(([en]) => {
    visivel = en.isIntersecting;
    if (visivel) carregar();
  }, { rootMargin: '300px 0px' }).observe(secao);

  function quadro(agora: number) {
    const dt = Math.min(0.05, (agora - t0) / 1000);
    t0 = agora;
    tempo += dt;
    if (visivel && !document.hidden) {
      const R = secao.getBoundingClientRect();
      const p = lim(-R.top / Math.max(1, R.height - innerHeight));
      const W = canvas.clientWidth, H = canvas.clientHeight;
      const dpr = Math.min(devicePixelRatio || 1, W < 760 ? 1.6 : 1.75);
      const PW = Math.round(W * dpr), PH = Math.round(H * dpr);
      if (canvas.width !== PW || canvas.height !== PH) { canvas.width = PW; canvas.height = PH; }
      glx.viewport(0, 0, PW, PH);
      m.x += (m.ax - m.x) * 0.05;
      m.y += (m.ay - m.y) * 0.05;

      const { r, s } = cena(p, W, H, tempo);
      glx.useProgram(prog.p);
      glx.uniform2f(u('res'), PW, PH);
      glx.uniform1f(u('dpr'), dpr);
      glx.uniform1f(u('tempo'), tempo);
      r.forEach((q, i) => {
        const tex = texturas[q.tex];
        glx.activeTexture(glx.TEXTURE0 + i);
        glx.bindTexture(glx.TEXTURE_2D, tex ?? vazia);
        glx.uniform1i(u('t' + i), i);
        glx.uniform4f(u('r' + i), q.x, q.y, q.w, q.h);
        glx.uniform4f(u('c' + i), q.cx, q.cy, q.zoom, tex ? q.a : q.a * 0.25);
      });
      glx.uniform3f(u('luz'), s.luz[0], s.luz[1], s.luz[2]);
      glx.uniform4f(u('lp'), s.int, s.alt, s.relevo, s.estrela);
      glx.uniform3f(u('fx'), s.fonte[0], s.fonte[1], s.feixe);
      glx.uniform1f(u('clarao'), s.clarao);
      glx.uniform1f(u('amb'), s.amb);
      const cr = canvas.getBoundingClientRect();
      glx.uniform2f(u('mouse'), m.px - cr.left, m.py - cr.top);
      const l = atributo(glx, prog, 'p', quad, 2);
      glx.drawArrays(glx.TRIANGLES, 0, 3);
      if (l >= 0) glx.disableVertexAttribArray(l);

      // textos: surgem desfocados e assentam
      s.textos.forEach((v, i) => {
        if (Math.abs(v - opac[i]) < 0.002) return;
        opac[i] = v;
        const el = o.textos[i];
        if (!el) return;
        el.style.opacity = String(v);
        el.style.transform = `translateY(${((1 - v) * 24).toFixed(1)}px)`;
        el.style.filter = v > 0.99 ? '' : `blur(${((1 - v) * 10).toFixed(1)}px)`;
        el.style.visibility = v < 0.01 ? 'hidden' : 'visible';
      });
      if (o.cta) {
        o.cta.style.opacity = String(s.cta);
        o.cta.style.visibility = s.cta < 0.01 ? 'hidden' : 'visible';
        o.cta.style.transform = `translateY(${((1 - s.cta) * 16).toFixed(1)}px)`;
      }
      // no fim, as três fotos viram links para as peças
      o.links.forEach((a, i) => {
        const q = r[i];
        const ativo = s.clarao > 0.95 && q.a > 0.9;
        a.style.display = ativo ? 'block' : 'none';
        if (ativo) Object.assign(a.style, { left: `${q.x}px`, top: `${q.y}px`, width: `${q.w}px`, height: `${q.h}px` });
      });
      // o topo do site troca de cor junto com o clarão
      const tema = s.clarao > 0.5 ? 'seda' : 'ameixa';
      if (tema !== temaAtual) { temaAtual = tema; secao.dataset.temaSecao = tema; secao.classList.toggle('luz--dia', tema === 'seda'); }
    }
    requestAnimationFrame(quadro);
  }
  requestAnimationFrame(quadro);
  return {};
}
