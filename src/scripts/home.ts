import { gsap, ScrollTrigger, pronto, reduzido, aoRolar } from './motion';
import { iniciarSeda } from './seda';

const mm = gsap.matchMedia();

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

// 2. Manifesto: as palavras acendem conforme a rolagem
if (!reduzido) {
  gsap.to('[data-manifesto] .palavra', {
    opacity: 1, ease: 'none', stagger: 0.1,
    scrollTrigger: { trigger: '[data-manifesto]', start: 'top 85%', end: 'center 55%', scrub: 0.6 },
  });
} else {
  gsap.set('[data-manifesto] .palavra', { opacity: 1 });
}

// 3. Anel 3D: a rolagem gira a roda
const roda = document.querySelector<HTMLElement>('[data-roda]');
if (roda) {
  if (reduzido) {
    roda.style.setProperty('--giro', '0deg');
  } else {
    gsap.fromTo(roda, { '--giro': '20deg' }, {
      '--giro': '-340deg', ease: 'none',
      scrollTrigger: { trigger: '[data-anel]', start: 'top top', end: '+=220%', pin: true, scrub: 1 },
    });
    // e o mouse inclina o palco
    const palco = document.querySelector<HTMLElement>('.anel__palco')!;
    const rx = gsap.quickTo(roda, 'rotationX', { duration: 1, ease: 'power3' });
    palco.addEventListener('pointermove', (e) => {
      const r = palco.getBoundingClientRect();
      rx(((e.clientY - r.top) / r.height - 0.5) * -8);
    });
  }
}

// 4. Coleções: rolagem horizontal (só em telas largas)
mm.add('(min-width: 761px) and (prefers-reduced-motion: no-preference)', () => {
  const trilho = document.querySelector<HTMLElement>('[data-trilho]');
  if (!trilho) return;
  const distancia = () => trilho.scrollWidth - innerWidth;
  const anim = gsap.to(trilho, {
    x: () => -distancia(), ease: 'none',
    scrollTrigger: { trigger: '[data-colecoes]', start: 'top top', end: () => `+=${distancia()}`, pin: true, scrub: 0.8, invalidateOnRefresh: true },
  });
  gsap.utils.toArray<HTMLElement>('[data-colecoes] [data-paralaxe]').forEach((img) => {
    gsap.fromTo(img, { xPercent: -6, yPercent: -8 }, {
      xPercent: 6, yPercent: 0, ease: 'none',
      scrollTrigger: { trigger: img.closest('.colecao'), containerAnimation: anim, start: 'left right', end: 'right left', scrub: true },
    });
  });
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

// 6. Novidades: colunas em velocidades diferentes
mm.add('(min-width: 901px) and (prefers-reduced-motion: no-preference)', () => {
  gsap.utils.toArray<HTMLElement>('.novidades__item').forEach((el, i) => {
    gsap.to(el, {
      y: [0, -70, -20, -110][i % 4], ease: 'none',
      scrollTrigger: { trigger: '.novidades__grade', start: 'top bottom', end: 'bottom top', scrub: true },
    });
  });
});

// 7. Fundadora: o círculo (como o do logo) se abre
if (!reduzido) {
  gsap.fromTo('[data-fundadora-foto]', { clipPath: 'circle(30% at 50% 42%)' }, {
    clipPath: 'circle(75% at 50% 42%)', ease: 'none',
    scrollTrigger: { trigger: '[data-fundadora]', start: 'top 75%', end: 'center 45%', scrub: true },
  });
}
