import { gsap, ScrollTrigger, pronto, reduzido, aoRolar } from './motion';
import { iniciarSeda } from './seda';
import { iniciarArara } from './3d/arara';
import { iniciarCortina } from './3d/cortina';


// 1. Seda + entrada do título
const canvas = document.querySelector<HTMLCanvasElement>('[data-seda]');
const seda = canvas ? iniciarSeda(canvas, { reduzido }) : null;
if (seda) {
  ScrollTrigger.create({
    trigger: '[data-heroi]', start: 'top top', end: 'bottom top',
    onUpdate: (st) => seda.setRolagem(st.progress),
  });
}

if (!reduzido) {
  gsap.set('.heroi__nome .letra > span', { yPercent: 115 });
  gsap.set('[data-heroi-sobe]', { autoAlpha: 0, y: 30 });
  pronto.then(() => {
    gsap.timeline()
      .to('.heroi__nome .letra > span', { yPercent: 0, duration: 1.6, ease: 'expo.out', stagger: 0.06 })
      .to('[data-heroi-sobe]', { autoAlpha: 1, y: 0, duration: 1.2, ease: 'expo.out', stagger: 0.12 }, '-=1.1');
  });
  // ao rolar, o nome se afasta
  gsap.to('.heroi__nome', {
    yPercent: -30, scale: 0.92, opacity: 0.2, transformOrigin: 'left bottom', ease: 'none',
    scrollTrigger: { trigger: '[data-heroi]', start: 'top top', end: 'bottom top', scrub: true },
  });
}

// 2. Manifesto: quando a frase entra na tela, as palavras acendem uma vez e ficam acesas
if (!reduzido) {
  gsap.from('[data-manifesto] .palavra', {
    opacity: 0.15, duration: 0.9, ease: 'power2.out', stagger: 0.035,
    scrollTrigger: { trigger: '[data-manifesto]', start: 'top 70%', once: true },
  });
}

// 3. Arara: um aro dourado que gira, com as peças em tecido de verdade (WebGL).
//    Sem WebGL, ou para quem pede "reduzir movimento", fica a fileira simples de cabides.
const secaoArara = document.querySelector<HTMLElement>('.arara');
const trilho = document.querySelector<HTMLElement>('[data-arara-trilho]');
const glArara = document.querySelector<HTMLCanvasElement>('[data-arara-gl]');
let arara3d: ReturnType<typeof iniciarArara> = null;
if (secaoArara && trilho && glArara && !reduzido) {
  const itens = [...trilho.querySelectorAll<HTMLElement>('[data-cabide]')];
  const pecas = itens.map((li) => ({
    nome: li.dataset.nome || '', link: li.querySelector('a')!.href, textura: li.dataset.textura || '', info: li.dataset.info || '',
  }));
  const legenda = secaoArara.querySelector<HTMLElement>('[data-arara-legenda]')!;
  const num = legenda.querySelector<HTMLElement>('[data-arara-num]')!;
  const nome = legenda.querySelector<HTMLAnchorElement>('[data-arara-nome]')!;
  const info = legenda.querySelector<HTMLElement>('[data-arara-info]')!;
  let rotulo: string | null = null;
  glArara.hidden = false;
  arara3d = iniciarArara({
    canvas: glArara,
    pecas,
    aoMudar: (i) => {
      const p = pecas[i];
      num.textContent = String(i + 1);
      nome.textContent = p.nome;
      nome.href = p.link;
      info.textContent = p.info;
      gsap.fromTo([nome, info], { yPercent: 35, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.55, ease: 'expo.out', stagger: 0.04, overwrite: true });
    },
    cursor: (t) => {
      if (t === rotulo) return;
      rotulo = t;
      if (t) glArara.dataset.cursor = t;
      else delete glArara.dataset.cursor;
      glArara.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }));
    },
  });
  if (arara3d) {
    secaoArara.classList.add('em-3d');
    legenda.hidden = false;
    const dica = secaoArara.querySelector<HTMLElement>('[data-arara-dica]');
    if (dica?.dataset.araraDica) dica.textContent = dica.dataset.araraDica;
    // a legenda só passa a ser anunciada depois que a pessoa mexe (a entrada girando não conta)
    const anunciar = () => legenda.setAttribute('aria-live', 'polite');
    glArara.addEventListener('keydown', anunciar, { once: true });
    document.querySelectorAll('[data-arara-seta]').forEach((b) => b.addEventListener('click', anunciar, { once: true }));
  } else {
    glArara.hidden = true;
  }
}

if (trilho && !arara3d) {
  // fileira simples: arrastar com o mouse (com embalo ao soltar)
  let segurando = false, x0 = 0, s0 = 0, movido = 0, vel = 0, ultimoX = 0;
  trilho.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    segurando = true; x0 = ultimoX = e.clientX; s0 = trilho.scrollLeft; movido = 0; vel = 0;
    gsap.killTweensOf(trilho);
  });
  addEventListener('pointermove', (e) => {
    if (!segurando) return;
    movido = Math.max(movido, Math.abs(e.clientX - x0));
    vel = e.clientX - ultimoX;
    ultimoX = e.clientX;
    if (movido > 6) trilho.classList.add('arrastando');
    trilho.scrollLeft = s0 - (e.clientX - x0);
  });
  addEventListener('pointerup', () => {
    if (!segurando) return;
    segurando = false;
    requestAnimationFrame(() => trilho.classList.remove('arrastando'));
    if (!reduzido && Math.abs(vel) > 1) {
      gsap.to(trilho, { scrollLeft: trilho.scrollLeft - vel * 18, duration: 0.9, ease: 'power3.out' });
    }
  });
  trilho.addEventListener('click', (e) => { if (movido > 6) { e.preventDefault(); e.stopPropagation(); movido = 0; } }, true);
  trilho.addEventListener('dragstart', (e) => e.preventDefault());
}

// setas: giram a arara (ou rolam a fileira)
document.querySelectorAll<HTMLButtonElement>('[data-arara-seta]').forEach((b) =>
  b.addEventListener('click', () => {
    const d = Number(b.dataset.araraSeta);
    if (arara3d) return arara3d.proxima(d);
    const passo = (trilho?.querySelector<HTMLElement>('[data-cabide]')?.offsetWidth ?? 240) * 2;
    trilho?.scrollBy({ left: d * passo, behavior: reduzido ? 'auto' : 'smooth' });
  }),
);

// 4. Provadores: cortinas de veludo em WebGL (sem WebGL, ficam as cortinas em CSS).
//    No PC abrem ao passar o mouse; no celular abrem sozinhas quando o provador chega
//    no meio da tela; o toque e o teclado abrem e fecham.
const comMouse = matchMedia('(hover: hover) and (pointer: fine)').matches;
document.querySelectorAll<HTMLElement>('[data-provador]').forEach((p) => {
  const botao = p.querySelector<HTMLButtonElement>('[data-cortina]');
  const cabine = p.querySelector<HTMLElement>('.provador__cabine');
  if (!botao || !cabine) return;
  let cortina: ReturnType<typeof iniciarCortina> = null;
  if (!reduzido) {
    const cv = document.createElement('canvas');
    cv.className = 'cortina-gl';
    cv.setAttribute('aria-hidden', 'true');
    botao.append(cv);
    cortina = iniciarCortina(cabine, cv);
    if (cortina) p.classList.add('provador--3d');
    else cv.remove();
  }
  let mouseDentro = false;
  const atualizar = () => cortina?.abrir(p.classList.contains('aberto') || mouseDentro);
  const marcar = (aberto: boolean) => {
    p.classList.toggle('aberto', aberto);
    botao.setAttribute('aria-expanded', String(aberto));
    atualizar();
  };
  botao.addEventListener('click', () => marcar(!p.classList.contains('aberto')));
  if (comMouse) {
    p.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { mouseDentro = true; atualizar(); } });
    p.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { mouseDentro = false; atualizar(); } });
  } else if (cortina) {
    new IntersectionObserver(([en]) => marcar(en.isIntersecting), { rootMargin: '-40% 0px -40% 0px' }).observe(cabine);
  }
});

// 5. Faixa: corre sozinha e acelera/inverte com a rolagem
const faixa = document.querySelector<HTMLElement>('.faixa__trilho');
if (faixa && !reduzido) {
  const setX = gsap.quickSetter(faixa, 'xPercent');
  const envolver = gsap.utils.wrap(-50, 0);
  let x = 0, dir = 1, extra = 0;
  let yAnt = scrollY;
  aoRolar(() => {
    const d = scrollY - yAnt;
    yAnt = scrollY;
    if (Math.abs(d) > 1) dir = d > 0 ? 1 : -1;
    extra = Math.max(extra, Math.min(Math.abs(d) / 6, 8));
  });
  gsap.ticker.add((_t, dt) => {
    extra *= 0.94;
    x = envolver(x - dir * (1 + extra) * dt * 0.0018);
    setX(x);
  });
}

// 6. Fundadora: o círculo (como o do logo) se abre
if (!reduzido) {
  gsap.fromTo('[data-fundadora-foto]', { clipPath: 'circle(44% at 50% 45%)' }, {
    clipPath: 'circle(75% at 50% 45%)', ease: 'none',
    scrollTrigger: { trigger: '[data-fundadora]', start: 'top 75%', end: 'center 45%', scrub: true },
  });
}
