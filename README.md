# Isabella Atacadista

Site da loja: catálogo de moda evangélica com sacola que envia o pedido pelo WhatsApp.
Feito com [Astro](https://astro.build), hospedado de graça no GitHub Pages. Não tem servidor nem banco de dados.

## Rodar no computador

```bash
npm install      # só na primeira vez
npm run dev      # abre em http://localhost:4321/IsabellaAtacadista/
```

## Publicar

Todo `git push` na branch `main` publica o site sozinho (cerca de 3 minutos na primeira vez, menos de 1 minuto depois).
Acompanhe na aba **Actions** do GitHub.

---

## Como editar os produtos

Cada produto é **uma pasta** dentro de `src/produtos/<categoria>/`:

```
src/produtos/
├── vestidos/
│   └── vestido-ester/
│       ├── info.md      ← nome, preço, cores, tamanhos
│       ├── 01.jpg       ← primeira foto = capa
│       ├── 02.jpg
│       └── ...
├── conjuntos/
└── blusinhas/
```

### Adicionar um produto

1. Copie a pasta de um produto parecido e renomeie (só letras minúsculas, números e hífen: `vestido-ana-julia`).
   O nome da pasta vira o endereço: `.../produto/vestido-ana-julia`.
2. Apague as fotos antigas e coloque as novas. Elas aparecem **em ordem alfabética**, então a capa é a `01.jpg`.
3. Edite o `info.md`.
4. Rode `npm run fotos`, que diminui fotos grandes de celular.
5. `git add . && git commit -m "novo: vestido Ana Julia" && git push`

### Tirar um produto

- **Para sempre:** apague a pasta.
- **Por um tempo:** no `info.md`, coloque `oculto: true`.
- **Esgotou:** `esgotado: true` (o produto continua aparecendo, mas o botão da sacola fica bloqueado).

### O `info.md`

```yaml
---
nome: "Vestido Ester"
linha: "Miss Iris"            # aparece como "Coleção Miss Iris" acima do nome
preco_varejo: 189.90          # vazio = "Preço sob consulta"
preco_atacado: 129.90
tamanhos: ["P", "M", "G", "GG"]   # [] = usa os tamanhos padrão de src/lib/site.ts
cores: ["Preto", "Vinho", "Terracota"]
tecido: "Crepe"               # opcional, aparece em "Detalhes da peça"
comprimento: "Midi, 1,15 m"   # opcional
destaque: true                # aparece no carrossel 3D da página inicial
ordem: 10                     # menor aparece primeiro
esgotado: false
---

Texto livre de descrição (tecido, comprimento, modelagem...).
Pode deixar vazio.
```

## Dados da loja

Telefone, Instagram, endereço, texto do atacado e os **tamanhos padrão** (usados quando o produto não diz quais tem): tudo em [`src/lib/site.ts`](src/lib/site.ts).
Para uma peça de tamanho único, coloque `tamanhos: ["Único"]` no `info.md`.

## Domínio próprio (opcional)

Se um dia comprar `isabellaatacadista.com.br`:

1. Em `astro.config.mjs`, troque `site` pelo domínio e `base` por `'/'`.
2. No GitHub: **Settings → Pages → Custom domain**.

## Estrutura

| Pasta | O que tem |
|---|---|
| `src/produtos/` | os produtos (pastas + fotos) |
| `src/pages/` | as páginas: início, coleção, produto, nossa história, 404 |
| `src/lib/` | dados da loja e leitura dos produtos |
| `src/scripts/` | animações (`motion.ts`), seda em WebGL (`seda.ts`), sacola (`sacola.ts`) |
| `src/styles/` | cores, fontes e layout |
