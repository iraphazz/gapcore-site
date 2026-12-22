import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { initLenis } from './motion/lenis';
import { initReveal } from './motion/reveal';
import { prefersReducedMotion } from './motion/media';
import { heroTitleIntro } from './motion/split';
import { initMagnetic } from './motion/magnetic';
import { initHeroTransition } from './light/hero-transition';
import { initSolucoes, initSolucoesStage } from './warp/solucoes';
import { initHeroExit } from './motion/hero-exit';
import { initDepthLayers } from './motion/parallax-layers';
import { initProcesso } from './processo/processo-stage';
import { initPlatformStage } from './platform/platform-stage';
import { initWorldStage } from './world/world-stage';
import { registerLightScenes } from './gl/adapters/light';
import { registerParticlesScene } from './gl/adapters/particles';

gsap.registerPlugin(ScrollTrigger);

/** Ponto de entrada do movimento da página. O conteúdo já está visível antes disto rodar. */
export function boot(): void {
  const reduced = prefersReducedMotion();
  document.documentElement.classList.toggle('is-reduced', reduced);

  initLenis({ reduced });
  const solucoes = document.querySelector<HTMLElement>('[data-solucoes]');
  const sol = solucoes ? initSolucoes(solucoes, { reduced }) : null;
  if (import.meta.env.DEV) (window as unknown as { __solucoes: unknown }).__solucoes = sol;
  if (!reduced) {
    const title = document.querySelector<HTMLElement>('.hero__title');
    if (title) heroTitleIntro(title);
    // A transição fixa vem antes das revelações: o pin muda as posições que elas medem.
    initHeroTransition();
    initHeroExit(); // a chamada de Soluções converge depois da luz (mesmo pin, trigger próprio)
    // Pins na ordem do documento: Hero → Soluções → Platform → World.
    if (solucoes) initSolucoesStage(solucoes, sol, { reduced });
    initPlatformStage({ reduced });
    initWorldStage({ reduced });
    // Camadas de profundidade declarativas (World: céu e névoa), depois dos pins que elas medem
    initDepthLayers(document.querySelector('.world') ?? document);
    initProcesso({ reduced });
    // Projetos: o pin horizontal só existe com a flag e projetos reais (hoje: desligado, nada é baixado)
    const trilho = document.querySelector<HTMLElement>('[data-projetos-trilho]');
    if (trilho) void import('./projetos/projetos-horizontal').then(({ initProjetosHorizontal }) => initProjetosHorizontal(trilho.closest('section')!));
    initReveal();
    initMagnetic();
  }
  if (reduced) {
    initPlatformStage({ reduced });
    initWorldStage({ reduced });
  }

  // Orçamento WebGL (engine/gl/gl-budget.ts): a luz entra na contabilidade como cena leve.
  if (!reduced) registerLightScenes();

  scheduleRefresh();
  if (!reduced) scheduleHeroFigure(); // movimento reduzido: fica o poster estático
}

/** O motor de partículas só é baixado depois do primeiro desenho da página. */
function scheduleHeroFigure(): void {
  const stage = document.querySelector<HTMLElement>('[data-hero-stage]');
  if (!stage) return;
  const load = () =>
    void import('./particles/hero-figure').then(({ startHeroFigure }) => {
      const handle = startHeroFigure(stage);
      registerParticlesScene(stage);
      if (import.meta.env.DEV) (window as unknown as { __figura: unknown }).__figura = handle;
    });
  requestAnimationFrame(() => {
    if ('requestIdleCallback' in window) requestIdleCallback(load, { timeout: 500 });
    else setTimeout(load, 100);
  });
}

/** Um único ScrollTrigger.refresh() coordenado, depois das fontes e das imagens. */
function scheduleRefresh(): void {
  const fonts = document.fonts ? document.fonts.ready : Promise.resolve();
  const loaded =
    document.readyState === 'complete'
      ? Promise.resolve()
      : new Promise<void>((resolve) => window.addEventListener('load', () => resolve(), { once: true }));
  void Promise.all([fonts, loaded]).then(() => ScrollTrigger.refresh());
}
