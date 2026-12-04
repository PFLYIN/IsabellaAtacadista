// A revista: a coleção folheada com a rolagem.
// O palco fica preso na tela; cada peça é uma página que sobe por cima da anterior.
// Dentro da página, a peça troca de cor duas vezes e o fundo acompanha a cor do vestido.
// Tudo é uma linha do tempo só, presa à rolagem (rolar para cima desfaz).

import { gsap, ScrollTrigger, lenis } from './motion';

type Cor = { fundo: string; tinta: string };
const SEDA = '#fbf3f1';

/** Duração de cada parte, em "segundos" da linha do tempo (viram altura de rolagem). */
const D = { capa: 0.6, entra: 1.3, cor: 1, pausa: 0.35, fim: 2.2 };
/** Quanto da tela (svh) se rola para cada "segundo" da linha do tempo. */
const ROLAGEM = 46;

export function iniciarRevista(secao: HTMLElement) {
  const capa = secao.querySelector<HTMLElement>('[data-capa]');
  const fim = secao.querySelector<HTMLElement>('[data-fim]');
  const looks = [...secao.querySelectorAll<HTMLElement>('[data-look]')];
  if (!capa || !fim || !looks.length) return null;
  secao.classList.add('revista--viva');

  const tl = gsap.timeline({ paused: true, defaults: { ease: 'none' } });
  // em que momento cada cor fica na tela (para o topo do site trocar de cor junto)
  const marcos: { t: number; escuro: boolean; fundo: string }[] = [{ t: 0, escuro: false, fundo: SEDA }];
  const inicio: number[] = [];

  const sombra = (el: HTMLElement) => el.querySelector(':scope > .revista__sombra');

  // virar a página: a nova sobe por cima, com a borda iluminada; a antiga afunda e escurece
  const virar = (de: HTMLElement, para: HTMLElement, t: number) => {
    tl.fromTo(para, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: D.entra, ease: 'power3.inOut' }, t)
      .to(de, { scale: 0.9, yPercent: -3, duration: D.entra, ease: 'power3.inOut' }, t)
      .to(sombra(de), { opacity: 0.65, duration: D.entra, ease: 'power2.in' }, t);
    const dobra = para.querySelector(':scope > .look__dobra');
    if (dobra) {
      tl.fromTo(dobra, { top: '100%', opacity: 1 }, { top: '0%', duration: D.entra, ease: 'power3.inOut' }, t)
        .to(dobra, { opacity: 0, duration: 0.25 }, t + D.entra - 0.25);
    }
  };

  let cur = D.capa;
  let anterior: HTMLElement = capa;

  looks.forEach((look) => {
    const cores: Cor[] = JSON.parse(look.dataset.cores || '[]');
    const camadas = [...look.querySelectorAll<HTMLElement>('[data-camada]')];
    const corpos = [...look.querySelectorAll<HTMLElement>('[data-corpo]')];
    const itens = [...look.querySelectorAll<HTMLElement>('[data-cor-item]')];
    const nomes = [...look.querySelectorAll<HTMLElement>('.look__nome')];
    const porNome = nomes[0]?.querySelectorAll('.letra').length || 1;
    const letras = look.querySelectorAll('.look__nome .letra > span');
    const inverso = look.classList.contains('look--inverso');
    const n = Math.min(cores.length, camadas.length, corpos.length);

    gsap.set([...camadas.slice(1), ...corpos.slice(1)], { clipPath: 'inset(100% 0% 0% 0%)' });
    gsap.set(itens.slice(1), { opacity: 0.45 });

    const t = cur;
    inicio.push(t);
    virar(anterior, look, t);
    const fimLook = t + D.entra + (n - 1) * (D.cor + D.pausa) + D.pausa;

    tl.fromTo(look.querySelector('[data-dentro]'), { yPercent: 12 }, { yPercent: 0, duration: D.entra, ease: 'power3.out' }, t)
      .fromTo(camadas[0].querySelector('img'), { scale: 1.35 }, { scale: 1, duration: D.entra + D.pausa, ease: 'power2.out' }, t)
      .fromTo(look.querySelector('.look__corpo'), { yPercent: 80 }, { yPercent: 0, duration: D.entra + 0.3, ease: 'power3.out' }, t + 0.15)
      // o nome sobe letra por letra (o cheio e o contorno juntos)
      .fromTo(letras, { yPercent: 115 }, { yPercent: 0, duration: 0.8, ease: 'expo.out', stagger: (i) => (i % porNome) * 0.06 }, t + 0.5)
      .fromTo(look.querySelectorAll('.look__info > *'), { y: 36, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, ease: 'power3.out', stagger: 0.07 }, t + 0.6)
      // e anda devagar de lado enquanto a página está na tela
      .fromTo(nomes, { xPercent: inverso ? -5 : 5 }, { xPercent: inverso ? 5 : -5, duration: fimLook + D.entra - t }, t);
    marcos.push({ t: t + D.entra * 0.5, escuro: cores[0].tinta === SEDA, fundo: cores[0].fundo });

    // a peça troca de cor: a foto nova sobe por cima da antiga, e a página muda de cor junto
    let tc = t + D.entra + D.pausa;
    for (let j = 1; j < n; j++) {
      tl.fromTo(camadas[j], { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: D.cor, ease: 'power3.inOut' }, tc)
        .fromTo(camadas[j].querySelector('img'), { scale: 1.25, yPercent: 8 }, { scale: 1, yPercent: 0, duration: D.cor, ease: 'power2.out' }, tc)
        .to(camadas[j - 1].querySelector('img'), { scale: 1.1, duration: D.cor, ease: 'power2.in' }, tc)
        .fromTo(corpos[j], { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: D.cor, ease: 'power3.inOut' }, tc + 0.15)
        .to(look, { '--fundo-look': cores[j].fundo, '--tinta-look': cores[j].tinta, duration: D.cor, ease: 'power2.inOut' }, tc)
        .to(itens[j - 1], { opacity: 0.45, duration: 0.4 }, tc + 0.2)
        .to(itens[j], { opacity: 1, duration: 0.4 }, tc + 0.3);
      marcos.push({ t: tc + D.cor * 0.5, escuro: cores[j].tinta === SEDA, fundo: cores[j].fundo });
      tc += D.cor + D.pausa;
    }
    cur = fimLook;
    anterior = look;
  });

  // fim: as quatro páginas se abrem em leque, e o versículo sobe
  const tf = cur;
  inicio.push(tf);
  virar(anterior, fim, tf);
  const folhas = fim.querySelectorAll<HTMLElement>('[data-folha]');
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const valor = (el: HTMLElement, v: string) => parseFloat(el.style.getPropertyValue(v)) || 0;
  tl.fromTo(folhas, { yPercent: 170, y: 0, rotation: 0 }, {
    yPercent: 0,
    y: (_i: number, el: HTMLElement) => valor(el, '--y') * rem,
    rotation: (_i: number, el: HTMLElement) => valor(el, '--r'),
    duration: 1.1, ease: 'power3.out', stagger: 0.1,
  }, tf + 0.45)
    .fromTo(fim.querySelectorAll('.revista__verso .linha > span'), { yPercent: 110 }, { yPercent: 0, duration: 0.9, ease: 'expo.out', stagger: 0.12 }, tf + 0.35)
    .fromTo(fim.querySelectorAll('.revista__ref, .revista__cta'), { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, ease: 'power3.out', stagger: 0.1 }, tf + 1.1)
    .to({}, { duration: 0.01 }, tf + D.fim);
  marcos.push({ t: tf + D.entra * 0.5, escuro: false, fundo: SEDA });

  const total = tl.duration();
  secao.style.setProperty('--altura', String(Math.round(total * ROLAGEM + 100)));

  // o topo do site acompanha a cor da página
  const raiz = document.documentElement;
  let temaAtual = '', fundoAtual = '';
  const aplicar = (tempo: number, ativo: boolean) => {
    let m = marcos[0];
    for (const x of marcos) if (x.t <= tempo) m = x;
    const tema = m.escuro ? 'ameixa' : 'seda';
    if (tema !== temaAtual) { temaAtual = tema; secao.dataset.temaSecao = tema; }
    const fundo = ativo ? m.fundo : '';
    if (fundo !== fundoAtual) {
      fundoAtual = fundo;
      if (fundo) raiz.style.setProperty('--fundo-topo', fundo);
      else raiz.style.removeProperty('--fundo-topo');
    }
  };

  const st = ScrollTrigger.create({
    trigger: secao,
    start: 'top top',
    end: 'bottom bottom',
    animation: tl,
    scrub: 0.6,
    onUpdate: (s) => aplicar(s.progress * total, s.isActive),
    onToggle: (s) => aplicar(s.progress * total, s.isActive),
  });

  // a capa: o título sobe quando a seção aparece
  const entrada = gsap.timeline({ scrollTrigger: { trigger: secao, start: 'top 70%', once: true } });
  entrada
    .from(capa.querySelectorAll('.revista__titulo .linha > span'), { yPercent: 110, duration: 1.3, ease: 'expo.out', stagger: 0.12 })
    .from(capa.querySelector('.revista__capa-img'), { clipPath: 'inset(100% 0% 0% 0%)', duration: 1.4, ease: 'expo.inOut' }, 0.1)
    .from(capa.querySelector('.revista__capa-img img'), { scale: 1.3, duration: 1.8, ease: 'expo.out' }, 0.1)
    .from(capa.querySelectorAll('.revista__sub, .revista__indice li, .revista__capa-legenda'), { y: 20, opacity: 0, duration: 0.8, ease: 'power3.out', stagger: 0.06 }, 0.5);

  // índice da capa e teclado: levam direto à página
  const posicao = (tempo: number) => st.start + (st.end - st.start) * (tempo / total);
  const ir = (tempo: number, imediato = false) => {
    const y = posicao(tempo);
    if (lenis) lenis.scrollTo(y, imediato ? { immediate: true } : { duration: 1.8 });
    else scrollTo({ top: y, behavior: imediato ? 'auto' : 'smooth' });
  };
  secao.querySelectorAll<HTMLAnchorElement>('[data-indice]').forEach((a) =>
    a.addEventListener('click', (e) => {
      e.preventDefault();
      ir(inicio[Number(a.dataset.indice)] + D.entra + 0.05);
    }),
  );
  [...looks, fim].forEach((pagina, i) =>
    pagina.addEventListener('focusin', () => {
      const agora = st.progress * total;
      const de = inicio[i] + D.entra * 0.6, ate = inicio[i + 1] ?? total;
      if (agora < de || agora > ate + 0.01) ir(inicio[i] + D.entra + 0.05, true);
    }),
  );

  return { tl, st };
}
