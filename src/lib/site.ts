// ============================================================
//  DADOS DA LOJA — edite aqui telefone, Instagram, endereço...
// ============================================================
export const site = {
  nome: 'Isabella Atacadista',
  slogan: 'O melhor da moda evangélica',
  descricao:
    'Vestidos, conjuntos e blusinhas evangélicas no atacado e no varejo. Elegância para mulheres de valor — Juranda, PR.',
  // Só números, com 55 + DDD
  whatsapp: '5544998414219',
  whatsappExibicao: '(44) 99841-4219',
  instagram: 'isabellaatacadista',
  endereco: 'R. Ararigiboia, 924 — Juranda, PR',
  cep: '87355-000',
  mapa: 'https://maps.google.com/?q=R.+Ararigiboia,+924+-+Juranda,+PR,+87355-000',
  mapaEmbed:
    'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d748.6003438374777!2d-52.84292973046339!3d-24.415449777465792!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x94f271bb321b1e23%3A0xe17df151f4820582!2sR.%20Ararigiboia%2C%20924%20-%20Juranda%2C%20PR%2C%2087355-000!5e1!3m2!1spt-BR!2sbr!4v1749965386331!5m2!1spt-BR!2sbr',
  desde: 2020, // ano em que a loja própria abriu
  fundadora: 'Isabel Meira',
  anosDeVendas: 27, // anos que a Isabel trabalha com vendas (antes da loja também)
  // Tamanhos que aparecem quando o info.md do produto não diz quais são
  tamanhosPadrao: ['P', 'M', 'G', 'GG'],
  // Texto que aparece sobre o atacado (deixe '' para esconder)
  regraAtacado: 'Preço de atacado a partir de peças sortidas — consulte as condições pelo WhatsApp.',
};

export const categorias = {
  vestidos: { nome: 'Vestidos', frase: 'Do culto de domingo à festa de casamento: longos, midis, com manga e sem manga.' },
  conjuntos: { nome: 'Conjuntos', frase: 'Conjuntos de duas e três peças que já saem combinando do cabide.' },
  blusinhas: { nome: 'Blusinhas', frase: 'Blusinhas gospel com mensagens de fé, para usar no dia a dia.' },
} as const;

export type Categoria = keyof typeof categorias;

export function linkWhatsApp(texto: string) {
  return `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(texto)}`;
}

/** Monta um link respeitando o "base" do GitHub Pages */
export function url(caminho = '') {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  return `${base}/${caminho.replace(/^\//, '')}`;
}
