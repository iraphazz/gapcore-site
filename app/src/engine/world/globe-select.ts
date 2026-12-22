import type { Globe, GlobeView } from './globe';
import { qualityTier } from '../gl/tier';
import { registerScene } from '../gl/gl-budget';

/**
 * Seleção automática do globo ilustrado do World (Fase 5.5):
 *  - B1/B2 com WebGL: Three.js (globe-three.ts), registrado no gl-budget como cena nova (cede às preservadas);
 *  - B3, sem WebGL, contexto perdido ou sem vaga no orçamento: o globo atual (globe.ts, canvas 2D) — o fallback.
 * Mesma interface Globe: o world-stage não muda de lógica. A última vista é guardada para redesenhar na troca.
 * O canvas 2D de reserva é um clone do canvas original (um canvas com WebGL não aceita contexto 2D).
 */
export type WorldGlobe = Globe & { readonly kind: 'three' | '2d' };

export async function createWorldGlobe(canvas: HTMLCanvasElement, opts: { dprMax?: number } = {}): Promise<WorldGlobe> {
  const tier = qualityTier();
  const make2d = async (target: HTMLCanvasElement) => (await import('./globe')).createGlobe(target, opts);
  if (tier !== 'B1' && tier !== 'B2') {
    const g = await make2d(canvas);
    return Object.assign(g, { kind: '2d' as const });
  }

  let three: Globe | null = null;
  let flat: Globe | null = null;
  let flatCanvas: HTMLCanvasElement | null = null;
  let useFlat = false;
  let allowed = false;
  let last: GlobeView | null = null;
  let lostForGood = false;

  const ensureFlat = async () => {
    if (flat) return flat;
    flatCanvas = canvas.cloneNode(false) as HTMLCanvasElement;
    flatCanvas.removeAttribute('data-world-globe');
    flatCanvas.setAttribute('data-world-globe-2d', '');
    canvas.after(flatCanvas);
    flat = await make2d(flatCanvas);
    return flat;
  };
  const showFlat = async (on: boolean) => {
    useFlat = on || lostForGood;
    if (useFlat) await ensureFlat();
    canvas.style.visibility = useFlat ? 'hidden' : '';
    if (flatCanvas) flatCanvas.style.visibility = useFlat ? '' : 'hidden';
    if (last) draw(last);
  };

  try {
    const { createGlobeThree } = await import('./globe-three');
    three = await createGlobeThree(canvas, {
      dprMax: opts.dprMax,
      scale: tier === 'B2' ? 0.75 : 1,
      onLost: () => {
        lostForGood = true;
        void showFlat(true);
      },
    });
  } catch (err) {
    console.warn('[world] globo Three.js indisponível; globo 2D', err);
    const g = await ensureFlat();
    canvas.style.visibility = 'hidden';
    return Object.assign(
      { draw: (v: GlobeView) => g.draw(v), resize: () => g.resize(), destroy: () => (g.destroy(), flatCanvas?.remove()), ready: true },
      { kind: '2d' as const },
    );
  }

  const scene = registerScene({
    id: 'world-globo',
    el: canvas.parentElement ?? canvas,
    priority: 20,
    preemptible: true,
    integration: 'nova',
    start: () => {
      allowed = true;
      if (last) draw(last);
    },
    stop: () => {
      allowed = false;
    },
    fallback: (on) => void showFlat(on),
  });

  function draw(v: GlobeView) {
    last = v;
    if (useFlat) flat?.draw(v);
    else if (allowed) three?.draw(v);
  }

  return {
    kind: 'three',
    draw,
    resize: () => {
      three?.resize();
      flat?.resize();
    },
    destroy: () => {
      scene.unregister();
      three?.destroy();
      flat?.destroy();
      flatCanvas?.remove();
    },
    ready: true,
  };
}
