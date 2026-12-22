import { registerScene } from '../gl-budget';

/**
 * Scroll Gradient Reveal (engine/light/light-reveal.ts) no orçamento: modo (b). Nada do motor é alterado.
 * É uma cena LEVE: desenha um quadro só quando o progresso muda (sem rAF contínuo) e libera o contexto WebGL
 * fora de ~1 tela (IntersectionObserver próprio, rootMargin 100%). Entra na contabilidade, não disputa vaga.
 * Renderizando = o palco está aceso (classe is-lit), no modo WebGL (data-light) e perto da tela.
 */
export function registerLightScenes(): () => void {
  const stages = Array.from(document.querySelectorAll<HTMLCanvasElement>('[data-light-canvas]'))
    .map((c) => c.parentElement)
    .filter((s): s is HTMLElement => !!s);
  const offs = stages.map((stage, i) => {
    const scene = registerScene({ id: `luz-${stage.id || stage.className.split(' ')[0] || i}`, el: stage, priority: 50, heavy: false, preemptible: false, integration: 'b' });
    let near = false;
    const update = () => scene.setRunning(near && stage.classList.contains('is-lit') && stage.dataset.light === 'webgl' && !document.hidden);
    const io = new IntersectionObserver(([e]) => {
      near = e?.isIntersecting ?? false;
      update();
    }, { rootMargin: '100% 0px' });
    io.observe(stage);
    const mo = new MutationObserver(update);
    mo.observe(stage, { attributes: true, attributeFilter: ['class', 'data-light'] });
    document.addEventListener('visibilitychange', update);
    return () => {
      io.disconnect();
      mo.disconnect();
      document.removeEventListener('visibilitychange', update);
      scene.unregister();
    };
  });
  return () => offs.forEach((f) => f());
}
