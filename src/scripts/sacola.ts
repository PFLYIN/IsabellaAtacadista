import { travarRolagem, gsap, reduzido } from './motion';

export type Item = {
  slug: string;
  nome: string;
  foto: string;
  link: string;
  cor?: string;
  tamanho?: string;
  qtd: number;
};

const CHAVE = 'isa-sacola-v1';
const WHATS = document.documentElement.dataset.whatsapp || '5544998414219';

function ler(): Item[] {
  try {
    const v = JSON.parse(localStorage.getItem(CHAVE) || '[]');
    return Array.isArray(v) ? v.filter((i) => i && typeof i.slug === 'string' && i.qtd > 0) : [];
  } catch {
    return [];
  }
}
function salvar(itens: Item[]) {
  try { localStorage.setItem(CHAVE, JSON.stringify(itens)); } catch {}
  desenhar();
}
const chave = (i: Pick<Item, 'slug' | 'cor' | 'tamanho'>) => `${i.slug}|${i.cor ?? ''}|${i.tamanho ?? ''}`;

let avisoTimer: number | undefined;
export function avisar(texto: string) {
  const el = document.querySelector<HTMLElement>('[data-aviso]');
  if (!el) return;
  el.textContent = texto;
  el.classList.add('visivel');
  clearTimeout(avisoTimer);
  avisoTimer = window.setTimeout(() => el.classList.remove('visivel'), 2600);
}

function pular(el: Element | null) {
  if (!el) return;
  el.classList.remove('pulo');
  void (el as HTMLElement).offsetWidth;
  el.classList.add('pulo');
}

/** A foto da peça voa até a sacolinha do topo, que dá um pulinho quando ela chega. */
function voar(foto: string, origem: DOMRect | null, aoChegar: () => void) {
  const sacola = document.querySelector<HTMLElement>('[data-sacolinha] .sacolinha');
  if (!origem || !sacola || reduzido) return aoChegar();
  // o topo pode estar escondido pela rolagem: mostra antes
  document.querySelector('[data-topo]')?.classList.remove('escondido');
  document.documentElement.classList.remove('topo-escondido');
  const fim = sacola.getBoundingClientRect();
  const tam = Math.min(origem.width, 220);
  const img = Object.assign(document.createElement('img'), { src: foto, alt: '' });
  Object.assign(img.style, {
    position: 'fixed', zIndex: '990', left: '0', top: '0', width: `${tam}px`, height: `${tam * 1.33}px`,
    objectFit: 'cover', borderRadius: '8px', pointerEvents: 'none', boxShadow: '0 20px 40px -12px rgb(59 15 30 / .55)',
  });
  document.body.append(img);
  const x0 = origem.left + origem.width / 2 - tam / 2;
  const y0 = origem.top + origem.height / 2 - (tam * 1.33) / 2;
  const x1 = fim.left + fim.width / 2 - tam / 2;
  const y1 = fim.top + fim.height * 0.6 - (tam * 1.33) / 2;
  const escala = Math.max(0.08, (fim.width * 0.7) / tam);
  const tl = gsap.timeline({ onComplete: () => { img.remove(); aoChegar(); } });
  // x e y com curvas diferentes = a foto faz um arco
  tl.fromTo(img, { x: x0, y: y0, scale: 1, rotate: 0, opacity: 1 },
    { x: x1, duration: 0.85, ease: 'power2.inOut' }, 0)
    .to(img, { y: y1, duration: 0.85, ease: 'back.in(1.4)' }, 0)
    .to(img, { scale: escala, rotate: -14, borderRadius: '40%', duration: 0.85, ease: 'power2.in' }, 0)
    .to(img, { opacity: 0, duration: 0.15 }, 0.72);
}

export function adicionar(novo: Item, origem: { rect: DOMRect; foto?: string } | null = null) {
  const itens = ler();
  const existente = itens.find((i) => chave(i) === chave(novo));
  if (existente) existente.qtd = Math.min(999, existente.qtd + novo.qtd);
  else itens.push({ ...novo, qtd: Math.max(1, Math.min(999, novo.qtd)) });
  salvar(itens); // salva na hora: a animação é só enfeite
  voar(origem?.foto || novo.foto, origem?.rect ?? null, () => {
    pular(document.querySelector('[data-sacolinha] .sacolinha'));
    pular(document.querySelector('[data-contador]'));
    avisar(`${novo.nome} foi para a sacola`);
  });
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...filhos: (Node | string)[]) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...filhos);
  return e;
}

function desenhar() {
  const itens = ler();
  const total = itens.reduce((s, i) => s + i.qtd, 0);
  document.querySelectorAll('[data-contador]').forEach((c) => (c.textContent = String(total)));
  const dialogo = document.querySelector<HTMLDialogElement>('[data-sacola]');
  const lista = document.querySelector<HTMLUListElement>('[data-sacola-lista]');
  if (!dialogo || !lista) return;
  dialogo.toggleAttribute('data-vazia', itens.length === 0);
  lista.replaceChildren(
    ...itens.map((i) => {
      const detalhes = [i.cor && `Cor: ${i.cor}`, i.tamanho && `Tam.: ${i.tamanho}`].filter(Boolean).join(' / ');
      const menos = el('button', { type: 'button', ariaLabel: `Diminuir ${i.nome}` }, '−');
      const mais = el('button', { type: 'button', ariaLabel: `Aumentar ${i.nome}` }, '+');
      const remover = el('button', { type: 'button', className: 'sacola__remover' }, 'Remover');
      const k = chave(i);
      const mudar = (d: number) => {
        const lista = ler();
        const alvo = lista.find((x) => chave(x) === k);
        if (!alvo) return;
        alvo.qtd += d;
        salvar(lista.filter((x) => x.qtd > 0));
      };
      menos.onclick = () => mudar(-1);
      mais.onclick = () => mudar(1);
      remover.onclick = () => salvar(ler().filter((x) => chave(x) !== k));
      const img = el('img', { src: i.foto, alt: '', loading: 'lazy', width: 72, height: 96 });
      return el(
        'li',
        { className: 'sacola__item' },
        img,
        el('div', {}, el('h3', {}, el('a', { href: i.link }, i.nome)), detalhes ? el('p', {}, detalhes) : '',
          el('div', { className: 'sacola__qtd' }, menos, el('span', {}, String(i.qtd)), mais)),
        remover,
      );
    }),
  );
}

function mensagem() {
  const itens = ler();
  const modo = document.querySelector<HTMLInputElement>('[data-sacola] input[name="modo"]:checked')?.value ?? 'Varejo';
  const nome = document.querySelector<HTMLInputElement>('[data-sacola-nome]')?.value.trim().slice(0, 60);
  const linhas = itens.map((i) => {
    const extra = [i.cor && `cor ${i.cor}`, i.tamanho && `tam. ${i.tamanho}`].filter(Boolean).join(', ');
    return `• ${i.qtd}x ${i.nome}${extra ? ` (${extra})` : ''}`;
  });
  return [
    `Olá! ${nome ? `Sou ${nome} e v` : 'V'}im pelo site da Isabella Atacadista.`,
    `Gostaria de fazer um pedido no *${modo.toLowerCase()}*:`,
    '',
    ...linhas,
    '',
    'Pode me passar valores e disponibilidade?',
  ].join('\n');
}

export function iniciarSacola() {
  const dialogo = document.querySelector<HTMLDialogElement>('[data-sacola]');
  if (!dialogo) return;
  const abrir = () => { desenhar(); dialogo.showModal(); travarRolagem(true); };
  const fechar = () => dialogo.close();
  dialogo.addEventListener('close', () => travarRolagem(false));
  dialogo.addEventListener('click', (e) => { if (e.target === dialogo) fechar(); });
  document.querySelectorAll('[data-abrir-sacola]').forEach((b) => b.addEventListener('click', abrir));
  dialogo.querySelector('[data-fechar-sacola]')?.addEventListener('click', fechar);
  dialogo.querySelector('[data-limpar-sacola]')?.addEventListener('click', () => {
    if (confirm('Tirar todas as peças da sacola?')) salvar([]);
  });
  dialogo.querySelector('[data-enviar-pedido]')?.addEventListener('click', () => {
    if (!ler().length) return;
    window.open(`https://wa.me/${WHATS}?text=${encodeURIComponent(mensagem())}`, '_blank', 'noopener');
  });
  addEventListener('storage', (e) => { if (e.key === CHAVE) desenhar(); });
  document.addEventListener('sacola:abrir', abrir);
  desenhar();
}
