// ============================================================
//  Lê os produtos das pastas em src/produtos/<categoria>/<produto>/
//  Cada pasta tem: info.md (dados) + fotos (.jpg/.png/.webp)
//  As fotos aparecem em ordem alfabética: 01.jpg é a capa.
// ============================================================
import type { ImageMetadata } from 'astro';
import { categorias, site, type Categoria } from './site';

type Frontmatter = {
  nome?: string;
  linha?: string;
  preco_varejo?: number | string | null;
  preco_atacado?: number | string | null;
  tamanhos?: string[] | null;
  tecido?: string | null;
  comprimento?: string | null;
  cores?: string[] | null;
  destaque?: boolean;
  ordem?: number;
  esgotado?: boolean;
  oculto?: boolean;
};

type MdModule = {
  frontmatter: Frontmatter;
  rawContent: () => string;
  Content: any;
};

export type Produto = {
  slug: string;
  categoria: Categoria;
  nome: string;
  linha: string;
  precoVarejo: number | null;
  precoAtacado: number | null;
  tamanhos: string[];
  tecido: string;
  comprimento: string;
  cores: string[];
  destaque: boolean;
  esgotado: boolean;
  ordem: number;
  descricao: string;
  Descricao: any;
  fotos: ImageMetadata[];
};

const infos = import.meta.glob<MdModule>('/src/produtos/*/*/info.md', { eager: true });
const fotos = import.meta.glob<ImageMetadata>('/src/produtos/*/*/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG,WEBP}', {
  eager: true,
  import: 'default',
});

function preco(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  let s = String(v).replace(/[^\d,.]/g, '');
  // "1.234,56" ou "189,90" (jeito brasileiro) -> vírgula é o decimal
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  const n = typeof v === 'number' ? v : Number(s);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function bonito(slug: string) {
  return slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

const todos: Produto[] = Object.entries(infos)
  .map(([caminho, mod]) => {
    const [, , , categoria, slug] = caminho.split('/');
    if (!(categoria in categorias)) {
      console.warn(`[produtos] categoria desconhecida "${categoria}" em ${caminho} — use vestidos, conjuntos ou blusinhas`);
      return null;
    }
    const fm = mod.frontmatter ?? {};
    const pasta = `/src/produtos/${categoria}/${slug}/`;
    const lista = Object.keys(fotos)
      .filter((k) => k.startsWith(pasta))
      .sort((a, b) => a.localeCompare(b, 'pt', { numeric: true }))
      .map((k) => fotos[k]);
    if (!lista.length) {
      console.warn(`[produtos] "${slug}" não tem fotos — ele não vai aparecer no site.`);
      return null;
    }
    if (fm.oculto) return null;
    return {
      slug,
      categoria: categoria as Categoria,
      nome: fm.nome?.trim() || bonito(slug),
      linha: fm.linha?.trim() || categorias[categoria as Categoria].nome,
      precoVarejo: preco(fm.preco_varejo),
      precoAtacado: preco(fm.preco_atacado),
      tamanhos: fm.tamanhos?.length ? fm.tamanhos.map(String).filter(Boolean) : [...site.tamanhosPadrao],
      tecido: String(fm.tecido ?? '').trim(),
      comprimento: String(fm.comprimento ?? '').trim(),
      cores: (fm.cores ?? []).map(String).filter(Boolean),
      destaque: !!fm.destaque,
      esgotado: !!fm.esgotado,
      ordem: Number(fm.ordem ?? 999),
      descricao: mod.rawContent().trim(),
      Descricao: mod.Content,
      fotos: lista,
    } satisfies Produto;
  })
  .filter((p): p is Produto => p !== null)
  .sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome, 'pt'));

export const produtos = todos;
export const destaques = () => {
  const d = todos.filter((p) => p.destaque);
  return d.length >= 4 ? d : todos.slice(0, 8);
};
export const porCategoria = (c: Categoria) => todos.filter((p) => p.categoria === c);

export function formatarPreco(v: number | null) {
  return v === null ? null : v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}
