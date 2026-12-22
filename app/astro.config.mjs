// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';

/**
 * Laboratório de efeitos (Fase 5.5): src/pages/_lab/efeitos.astro. O prefixo "_" tira o arquivo do roteamento
 * por arquivo, então ele nunca entra no build; só o servidor de desenvolvimento injeta a rota /lab/efeitos.
 * @type {import('astro').AstroIntegration}
 */
const labSomenteDev = {
  name: 'gapcore-lab-dev',
  hooks: {
    'astro:config:setup': ({ command, injectRoute }) => {
      if (command === 'dev') injectRoute({ pattern: '/lab/efeitos', entrypoint: './src/pages/_lab/efeitos.astro' });
    },
  },
};

// Domínio provisório: a hospedagem de produção é a Decisão 7 (ainda pendente).
export default defineConfig({
  site: 'https://gapcore.setupx.pro',
  output: 'static',
  server: { port: 4321 }, // nunca a 5500 (Live Server do dono)
  devToolbar: { enabled: false },
  build: { inlineStylesheets: 'auto' },
  // Ilhas React só nos componentes de src/components/react (Fase 5.5, camada visual).
  integrations: [react({ include: ['**/components/react/**/*.tsx'] }), labSomenteDev],
  vite: {
    // Mantém os avisos de licença /*! … */ (Particle Agent, Warp Carousel, Glass Reveal) no JS publicado.
    build: { rolldownOptions: { output: { comments: { legal: true, annotation: false, jsdoc: false } } } },
  },
});
