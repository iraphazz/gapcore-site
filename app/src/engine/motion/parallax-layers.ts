import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { prefersReducedMotion } from './media';

gsap.registerPlugin(ScrollTrigger);

/**
 * Camadas de Profundidade (Fase 5.5, 6.4): técnica do "Parallax Scrolling" do 21st.dev (o demo credita
 * "Resource by Osmo", osmo.supply; licença não informada no material de origem). Reimplementado sem as imagens
 * da Osmo e sem o segundo Lenis, o ticker duplicado e o ScrollTrigger.getAll().kill() do original.
 *
 * Preservado: timeline com scrub, todas as camadas começando juntas ("<"), start "0% 0%" e end "100% 0%".
 * Declarativo: [data-depth-layers] no contêiner e [data-depth="0..1"] em cada camada; o yPercent sai da
 * profundidade (o original usa 70 / 55 / 40 / 10 → depth 1 / 0,79 / 0,57 / 0,14 com amount 70).
 * Celular: no máximo 2 camadas móveis (as mais profundas). Movimento reduzido: nenhuma.
 * Em seções com pin, a timeline do palco guia as camadas por setProgress() (drive: 'external').
 */
export interface DepthLayersOptions {
  /** yPercent da camada de profundidade 1. Padrão 70 (como o original). */
  amount?: number;
  /** 'scroll': trigger próprio (padrão). 'external': o dono chama setProgress(0–1). */
  drive?: 'scroll' | 'external';
  /** Para drive 'scroll': substitui start/end do original. */
  start?: string;
  end?: string;
  /** Eixo do deslocamento: 'y' (padrão) ou 'x' (pin horizontal). */
  axis?: 'y' | 'x';
  /** Elemento que mede a rolagem (padrão: o contêiner). Dentro de um pin, use o próprio elemento fixado. */
  trigger?: Element;
}

export interface DepthLayers {
  setProgress(p: number): void;
  readonly layers: HTMLElement[];
  destroy(): void;
}

const NOOP: DepthLayers = { setProgress: () => {}, layers: [], destroy: () => {} };
const MOBILE = '(max-width: 767px)';

export function createDepthLayers(container: HTMLElement, opts: DepthLayersOptions = {}): DepthLayers {
  if (prefersReducedMotion() || document.documentElement.classList.contains('is-reduced')) return NOOP;
  const amount = opts.amount ?? 70;
  const axis = opts.axis === 'x' ? 'xPercent' : 'yPercent';
  let layers = Array.from(container.querySelectorAll<HTMLElement>('[data-depth]'));
  // Celular: só as 2 camadas mais profundas se movem.
  if (matchMedia(MOBILE).matches) {
    layers = layers.sort((a, b) => Number(b.dataset.depth) - Number(a.dataset.depth)).slice(0, 2);
  }
  if (!layers.length) return NOOP;

  const tl = gsap.timeline({
    paused: opts.drive === 'external',
    scrollTrigger:
      opts.drive === 'external'
        ? undefined
        : { trigger: opts.trigger ?? container, start: opts.start ?? '0% 0%', end: opts.end ?? '100% 0%', scrub: 0, invalidateOnRefresh: true },
  });
  layers.forEach((layer, i) => {
    const depth = Math.max(0, Math.min(1, Number(layer.dataset.depth) || 0));
    tl.to(layer, { [axis]: depth * amount, ease: 'none', duration: 1 }, i === 0 ? 0 : '<');
  });

  return {
    layers,
    setProgress(p) {
      if (opts.drive === 'external') tl.progress(Math.max(0, Math.min(1, p)));
    },
    destroy() {
      // só os próprios trigger e tweens
      tl.scrollTrigger?.kill();
      tl.kill();
      gsap.set(layers, { clearProps: 'transform' });
    },
  };
}

/**
 * Inicia todos os [data-depth-layers] marcados com data-depth-drive="scroll" (ou sem drive) dentro de `root`.
 * data-depth-trigger="seletor": mede a rolagem pelo ancestral (closest) — p. ex. o elemento fixado de um pin.
 */
export function initDepthLayers(root: ParentNode = document): () => void {
  const all = Array.from(root.querySelectorAll<HTMLElement>('[data-depth-layers]')).filter((c) => (c.dataset.depthDrive ?? 'scroll') === 'scroll');
  const made = all.map((c) =>
    createDepthLayers(c, {
      amount: c.dataset.depthAmount ? Number(c.dataset.depthAmount) : undefined,
      start: c.dataset.depthStart,
      end: c.dataset.depthEnd,
      trigger: (c.dataset.depthTrigger && c.closest(c.dataset.depthTrigger)) || undefined,
    }),
  );
  return () => made.forEach((m) => m.destroy());
}
