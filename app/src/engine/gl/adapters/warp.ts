import { registerScene } from '../gl-budget';

/**
 * Warp Carousel no orçamento WebGL: modo (b), autopausa existente. Nada do motor é alterado.
 * Evidência no código (engine/warp/warp-carousel.ts, setup()): IntersectionObserver no elemento raiz (`wrap`) e
 * visibilitychange chamam setVisible(); fora da tela ou com a aba oculta o laço de quadros não é reagendado.
 * O adaptador observa o mesmo elemento raiz, com o mesmo critério (interseção sem margem e aba visível).
 */
export function registerWarpScene(wrap: HTMLElement): () => void {
  const scene = registerScene({ id: 'warp-carousel', el: wrap, priority: 90, preemptible: false, integration: 'b' });
  let inView = false;
  const update = () => scene.setRunning(inView && document.visibilityState === 'visible');
  const io = new IntersectionObserver((ents) => {
    inView = ents.some((e) => e.isIntersecting);
    update();
  });
  io.observe(wrap);
  document.addEventListener('visibilitychange', update);
  return () => {
    io.disconnect();
    document.removeEventListener('visibilitychange', update);
    scene.unregister();
  };
}
