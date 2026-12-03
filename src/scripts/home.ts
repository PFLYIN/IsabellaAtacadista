import { gsap, ScrollTrigger, pronto, reduzido, aoRolar } from './motion';
import { iniciarSeda } from './seda';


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

// 3. Arara: os cabides deslizam pela barra e balançam quando a cliente arrasta.
//    No PC a arara tem profundidade (os cabides das pontas giram e vão para trás);
//    no celular é um carrossel de arrastar, mais leve. Quem pede "reduzir movimento" vê tudo parado.
const trilho = document.querySelector<HTMLElement>('[data-arara-trilho]');
if (trilho) {
  const cabides = [...trilho.querySelectorAll<HTMLElement>('[data-cabide]')];
  const fisica = cabides.map((_, i) => ({ a: 0, v: 0, k: 0.8 + ((i * 37) % 10) / 25 }));
  const largo = matchMedia('(min-width: 761px)');
  let centros: number[] = [];
  let visivel = false, mexendo = false, xAnt = trilho.scrollLeft;

  const medir = () => {
    const esq = trilho.getBoundingClientRect().left;
    centros = cabides.map((c) => esq + c.offsetLeft + c.offsetWidth / 2);
  };
  const desenhar = () => {
    const meio = innerWidth / 2;
    let ativo = false;
    cabides.forEach((c, i) => {
      const f = fisica[i];
      // mola com atrito: o cabide volta para o lugar balançando
      f.v += -f.a * 0.05 * f.k;
      f.v *= 0.93;
      f.a = Math.max(-8, Math.min(8, f.a + f.v));
      if (Math.abs(f.a) > 0.03 || Math.abs(f.v) > 0.03) ativo = true;
      let t = `rotate(${f.a.toFixed(2)}deg)`;
      if (largo.matches) {
        const d = Math.max(-1.3, Math.min(1.3, (centros[i] - trilho.scrollLeft - meio) / meio));
        t = `perspective(1200px) translateZ(${(-Math.abs(d) * 110).toFixed(1)}px) rotateY(${(d * -26).toFixed(2)}deg) ${t}`;
      }
      c.style.transform = t;
    });
    return ativo;
  };

  if (!reduzido) {
    medir();
    desenhar();
    new ResizeObserver(() => { medir(); desenhar(); }).observe(trilho);
    new IntersectionObserver(([e]) => (visivel = e.isIntersecting)).observe(trilho);

    trilho.addEventListener('scroll', () => {
      const dx = trilho.scrollLeft - xAnt;
      xAnt = trilho.scrollLeft;
      // empurrão proporcional à velocidade, para o lado contrário do movimento
      fisica.forEach((f) => (f.v = Math.max(-0.9, Math.min(0.9, f.v - dx * 0.012 * f.k))));
      mexendo = true;
    }, { passive: true });

    gsap.ticker.add(() => {
      if (!visivel || !mexendo) return;
      mexendo = desenhar();
    });
  }

  // PC: arrastar com o mouse (com embalo ao soltar)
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

  // setas (PC)
  document.querySelectorAll<HTMLButtonElement>('[data-arara-seta]').forEach((b) =>
    b.addEventListener('click', () => {
      const passo = (cabides[0]?.offsetWidth ?? 240) * 2;
      trilho.scrollBy({ left: Number(b.dataset.araraSeta) * passo, behavior: reduzido ? 'auto' : 'smooth' });
    }),
  );
}

// 4. Provadores: no PC a cortina abre ao passar o mouse (CSS); no toque e no teclado, ao clicar
document.querySelectorAll<HTMLElement>('[data-provador]').forEach((p) => {
  const botao = p.querySelector<HTMLButtonElement>('[data-cortina]');
  botao?.addEventListener('click', () => {
    const aberto = p.classList.toggle('aberto');
    botao.setAttribute('aria-expanded', String(aberto));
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
