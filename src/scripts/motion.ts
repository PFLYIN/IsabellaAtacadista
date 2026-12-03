import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { prepararPo } from './3d/po';

gsap.registerPlugin(ScrollTrigger);

export const reduzido = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const toque = matchMedia('(pointer: coarse)').matches;

export const lenis: Lenis | null = reduzido
  ? null
  : new Lenis({ autoRaf: false, lerp: 0.09, wheelMultiplier: 1, prevent: (n) => !!n.closest?.('[data-sacola], .menu-movel') });

if (lenis) {
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}

export function travarRolagem(travar: boolean) {
  if (lenis) travar ? lenis.stop() : lenis.start();
  document.documentElement.style.overflow = travar ? 'hidden' : '';
}

/** Chama fn a cada rolagem (no máximo 1x por quadro). */
export function aoRolar(fn: () => void) {
  let agendado = false;
  addEventListener('scroll', () => {
    if (agendado) return;
    agendado = true;
    requestAnimationFrame(() => { agendado = false; fn(); });
  }, { passive: true });
}

/** Resolve quando a cortina de entrada termina (ou na hora, se não houver cortina). */
let resolver!: () => void;
export const pronto = new Promise<void>((r) => (resolver = r));

async function cortina() {
  const el = document.querySelector<HTMLElement>('.cortina');
  if (!el || document.documentElement.classList.contains('sem-cortina')) {
    el?.remove();
    resolver();
    return;
  }
  try { sessionStorage.setItem('isa-visto', '1'); } catch {}
  travarRolagem(true);
  const nome = '.cortina__nome span';
  gsap.set(nome, { yPercent: 110 });
  // pó dourado que forma o símbolo (se não der, fica só o nome subindo)
  const cv = el.querySelector<HTMLCanvasElement>('.cortina__po');
  const altura = Math.round(Math.min(innerHeight * 0.36, innerWidth * 0.5, 340));
  const po = cv?.dataset.po ? await prepararPo(cv, cv.dataset.po, altura).catch(() => null) : null;
  const fim = () => { po?.parar(); el.remove(); travarRolagem(false); };
  if (!po) {
    cv?.remove();
    gsap
      .timeline({ defaults: { ease: 'expo.inOut' } })
      .to(nome, { yPercent: 0, duration: 1.1, ease: 'expo.out' })
      .to(nome, { yPercent: -110, duration: 0.8, ease: 'expo.in' }, '+=0.25')
      .to(el, { clipPath: 'inset(0 0 100% 0)', duration: 1.1 }, '-=0.25')
      .add(() => resolver(), '-=0.6')
      .add(fim);
    return;
  }
  el.classList.add('com-po');
  el.style.setProperty('--simbolo', `${altura}px`);
  po.comecar();
  const tl = gsap
    .timeline()
    .to(nome, { yPercent: 0, duration: 1.1, ease: 'expo.out' }, 0.95)
    .to(nome, { yPercent: -110, duration: 0.7, ease: 'expo.in' }, 2.15)
    .to(po, { saida: 1, duration: 1.2, ease: 'power2.in' }, 2.2)
    .to(el, { clipPath: 'inset(0 0 100% 0)', duration: 1.1, ease: 'expo.inOut' }, 2.6)
    .add(() => resolver(), 2.95)
    .add(fim);
  // quem tem pressa: um toque ou uma tecla acelera a entrada
  const pular = () => tl.timeScale(4);
  addEventListener('pointerdown', pular, { once: true });
  addEventListener('keydown', pular, { once: true });
}

/** Seções com data-tema-secao mudam a cor de fundo da página inteira. */
function temas() {
  const body = document.body;
  const inicial = body.dataset.temaInicial;
  const secoes = gsap.utils.toArray<HTMLElement>('[data-tema-secao]');
  const aplicar = () => {
    const meio = innerHeight / 2;
    let tema = inicial;
    for (const s of secoes) {
      const r = s.getBoundingClientRect();
      if (r.top <= meio && r.bottom >= meio) tema = s.dataset.temaSecao;
    }
    if (tema === 'blush') tema = undefined;
    if (body.dataset.tema !== tema) {
      if (tema) body.dataset.tema = tema;
      else delete body.dataset.tema;
    }
  };
  aoRolar(aplicar);
  ScrollTrigger.addEventListener('refresh', aplicar);
  aplicar();
}

function topo() {
  const el = document.querySelector<HTMLElement>('[data-topo]');
  if (!el) return;
  let ultimo = 0;
  aoRolar(() => {
    const y = scrollY;
    el.classList.toggle('solido', y > 40);
    const esconder = y > 300 && y > ultimo && !document.body.classList.contains('menu-aberto');
    el.classList.toggle('escondido', esconder);
    // outras barras fixas (como os filtros da coleção) sobem quando o topo some
    document.documentElement.classList.toggle('topo-escondido', esconder);
    ultimo = y;
  });
}

function cursor() {
  if (toque || reduzido) return;
  const c = document.querySelector<HTMLElement>('.cursor');
  if (!c) return;
  const rotulo = c.querySelector('span')!;
  const x = gsap.quickTo(c, 'x', { duration: 0.35, ease: 'power3' });
  const y = gsap.quickTo(c, 'y', { duration: 0.35, ease: 'power3' });
  addEventListener('pointermove', (e) => { x(e.clientX); y(e.clientY); c.classList.add('vivo'); }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => c.classList.remove('vivo'));
  document.addEventListener('pointerover', (e) => {
    const alvo = (e.target as HTMLElement).closest<HTMLElement>('[data-cursor]');
    c.classList.toggle('ativo', !!alvo);
    if (alvo) rotulo.textContent = alvo.dataset.cursor || '';
  });
}

/** Botões que "puxam" o cursor. */
function magneticos() {
  if (toque || reduzido) return;
  document.querySelectorAll<HTMLElement>('[data-magnetico]').forEach((el) => {
    const forca = Number(el.dataset.magnetico) || 0.35;
    const x = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'elastic.out(1, 0.4)' });
    const y = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'elastic.out(1, 0.4)' });
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      x((e.clientX - r.left - r.width / 2) * forca);
      y((e.clientY - r.top - r.height / 2) * forca);
    });
    el.addEventListener('pointerleave', () => { x(0); y(0); });
  });
}

/** Revelação de imagens com máscara (usado com moderação). */
function mascaras() {
  if (reduzido) return;
  gsap.utils.toArray<HTMLElement>('[data-mascara]').forEach((el) => {
    gsap.fromTo(
      el,
      { clipPath: 'inset(100% 0 0 0)' },
      { clipPath: 'inset(0% 0 0 0)', duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 88%' } },
    );
  });
}

function menu() {
  const botao = document.querySelector<HTMLButtonElement>('[data-menu]');
  const painel = document.getElementById('menu-movel');
  if (!botao || !painel) return;
  const alternar = (abrir: boolean) => {
    botao.setAttribute('aria-expanded', String(abrir));
    botao.querySelector('.sr-only')!.textContent = abrir ? 'Fechar menu' : 'Abrir menu';
    document.body.classList.toggle('menu-aberto', abrir);
    if (abrir) { painel.hidden = false; requestAnimationFrame(() => painel.classList.add('aberto')); }
    else { painel.classList.remove('aberto'); setTimeout(() => (painel.hidden = true), 800); }
    travarRolagem(abrir);
  };
  botao.addEventListener('click', () => alternar(botao.getAttribute('aria-expanded') !== 'true'));
  painel.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('a')) alternar(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && botao.getAttribute('aria-expanded') === 'true') alternar(false); });
}

export function iniciarBase() {
  cortina();
  temas();
  topo();
  cursor();
  magneticos();
  mascaras();
  menu();
  addEventListener('load', () => ScrollTrigger.refresh());
}

export { gsap, ScrollTrigger };
