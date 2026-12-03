// @ts-check
import { defineConfig } from 'astro/config';

// GitHub Pages: o site fica em https://pflyin.github.io/IsabellaAtacadista/
// Se um dia tiver domínio próprio (ex: isabellaatacadista.com.br):
//   troque `site` pelo domínio e `base` por '/'
export default defineConfig({
  site: 'https://pflyin.github.io',
  base: '/IsabellaAtacadista',
  trailingSlash: 'ignore',
  image: {
    responsiveStyles: false,
  },
  build: { inlineStylesheets: 'auto' },
  devToolbar: { enabled: false },
});
