import { registerScene } from '../gl-budget';
import { HERO_LIGHT_EVENT, type HeroLightDetail } from '../../light/events';

/**
 * Particle Agent no orçamento WebGL: modo (b), autopausa existente. Nada do motor é alterado.
 * Evidência no código (engine/particles): o canvas tem um IntersectionObserver próprio (gapcore-figure.ts, `watcher`)
 * que para o rAF fora da tela; hero-figure.ts para tudo com a aba oculta (visibilitychange) e, na transição de luz,
 * põe o palco em display:none (classe is-off) quando a figura sai de cena (evento HERO_LIGHT_EVENT, figureOff).
 * O adaptador observa o MESMO elemento (o palco) com o mesmo critério (interseção sem margem) e o mesmo evento.
 */
export function registerParticlesScene(stage: HTMLElement): () => void {
  const scene = registerScene({ id: 'particle-agent', el: stage, priority: 100, preemptible: false, integration: 'b' });
  let inView = false;
  let figureOff = false;
  const update = () => {
    const live = stage.dataset.figure !== 'static' && !!stage.querySelector('canvas.hero__canvas');
    scene.setRunning(live && inView && !figureOff && !document.hidden && !stage.classList.contains('is-off'));
  };
  const io = new IntersectionObserver(([e]) => {
    inView = e?.isIntersecting ?? false;
    update();
  });
  io.observe(stage);
  const onLight = (e: Event) => {
    figureOff = (e as CustomEvent<HeroLightDetail>).detail.figureOff;
    update();
  };
  window.addEventListener(HERO_LIGHT_EVENT, onLight);
  document.addEventListener('visibilitychange', update);
  const mo = new MutationObserver(update);
  mo.observe(stage, { attributes: true, attributeFilter: ['class', 'data-figure'], childList: true });
  update();
  return () => {
    io.disconnect();
    mo.disconnect();
    window.removeEventListener(HERO_LIGHT_EVENT, onLight);
    document.removeEventListener('visibilitychange', update);
    scene.unregister();
  };
}
