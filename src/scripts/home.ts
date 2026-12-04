import { gsap, ScrollTrigger, pronto, reduzido, aoRolar } from './motion';
import { iniciarSeda } from './seda';
import { iniciarLuz } from './3d/luz';
import { iniciarJanela } from './3d/janela';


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

// 3. A luz: anúncio que acontece com a rolagem (sem WebGL, ou com "reduzir movimento",
//    fica uma composição parada com as três peças e a frase).
const secaoLuz = document.querySelector<HTMLElement>('[data-luz]');
const glLuz = document.querySelector<HTMLCanvasElement>('[data-luz-gl]');
if (secaoLuz && glLuz && !reduzido) {
  let fotos: { src: string }[] = [];
  try { fotos = JSON.parse(secaoLuz.dataset.fotos || '[]'); } catch {}
  secaoLuz.classList.add('luz--viva');
  const ok = iniciarLuz({
    secao: secaoLuz,
    canvas: glLuz,
    fotos,
    textos: [...secaoLuz.querySelectorAll<HTMLElement>('[data-luz-texto]')],
    links: [...secaoLuz.querySelectorAll<HTMLAnchorElement>('[data-luz-link]')],
    cta: secaoLuz.querySelector<HTMLElement>('[data-luz-cta]'),
  });
  if (!ok) secaoLuz.classList.remove('luz--viva');
  ScrollTrigger.refresh();
}

// 4. Luz da janela por cima das coleções e da seção da fundadora
if (!reduzido) {
  document.querySelectorAll<HTMLElement>('[data-janela]').forEach((s) => {
    const cv = s.querySelector<HTMLCanvasElement>('[data-janela-gl]');
    if (cv && !iniciarJanela(s, cv)) cv.remove();
  });
}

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
