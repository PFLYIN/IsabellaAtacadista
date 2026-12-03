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

// 2. Manifesto: quando a frase entra na tela, as palavras acendem uma vez e ficam acesas
if (!reduzido) {
  gsap.from('[data-manifesto] .palavra', {
    opacity: 0.15, duration: 0.9, ease: 'power2.out', stagger: 0.035,
    scrollTrigger: { trigger: '[data-manifesto]', start: 'top 70%', once: true },
  });
}

// 3. Anel 3D: gira devagar sozinho, acelera com a rolagem e pode ser arrastado.
//    Não prende a página: a rolagem segue normal.
const roda = document.querySelector<HTMLElement>('[data-roda]');
const palco = document.querySelector<HTMLElement>('.anel__palco');
if (roda && palco) {
  let giro = 20, vel = 0, incl = 0, inclAlvo = 0;
  let visivel = false, arrastando = false, xAnt = 0, movido = 0;
  const base = reduzido ? 0 : -7; // graus por segundo
  const itens = [...roda.querySelectorAll<HTMLElement>('.anel__item')];
  const passo = 360 / itens.length;
  const desenhar = () => {
    roda.style.setProperty('--giro', `${giro}deg`);
    roda.style.setProperty('--incl', `${incl}deg`);
    itens.forEach((el, i) => el.classList.toggle('costas', Math.cos(((i * passo + giro) * Math.PI) / 180) < 0.05));
  };
  desenhar();

  new IntersectionObserver(([e]) => (visivel = e.isIntersecting)).observe(palco);

  let yAnt = scrollY;
  aoRolar(() => {
    const d = scrollY - yAnt;
    yAnt = scrollY;
    if (visivel && !reduzido) vel = gsap.utils.clamp(-6, 6, vel - d * 0.04);
  });

  palco.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    arrastando = true; xAnt = e.clientX; movido = 0; vel = 0;
    palco.classList.add('arrastando');
  });
  addEventListener('pointermove', (e) => {
    if (!arrastando) {
      if (!reduzido && e.pointerType === 'mouse' && visivel) {
        const r = palco.getBoundingClientRect();
        inclAlvo = ((e.clientY - r.top) / r.height - 0.5) * -8;
      }
      return;
    }
    const dx = e.clientX - xAnt;
    xAnt = e.clientX;
    movido += Math.abs(dx);
    giro += dx * 0.28;
    vel = reduzido ? 0 : dx * 0.28;
    desenhar();
  });
  const soltar = () => { arrastando = false; palco.classList.remove('arrastando'); };
  addEventListener('pointerup', soltar);
  addEventListener('pointercancel', soltar);
  // arrastou? então não abre o produto sem querer
  palco.addEventListener('click', (e) => { if (movido > 8) { e.preventDefault(); e.stopPropagation(); } }, true);
  palco.addEventListener('dragstart', (e) => e.preventDefault());

  gsap.ticker.add((_t, dt) => {
    if (!visivel || arrastando) return;
    giro += (base * dt) / 1000 + vel;
    vel *= 0.93;
    incl += (inclAlvo - incl) * 0.06;
    desenhar();
  });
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

// 6. Fundadora: o círculo (como o do logo) se abre
if (!reduzido) {
  gsap.fromTo('[data-fundadora-foto]', { clipPath: 'circle(44% at 50% 45%)' }, {
    clipPath: 'circle(75% at 50% 45%)', ease: 'none',
    scrollTrigger: { trigger: '[data-fundadora]', start: 'top 75%', end: 'center 45%', scrub: true },
  });
}
