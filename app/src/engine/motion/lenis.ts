import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { motion } from './tokens';

/** Uma única instância de Lenis, guiada pelo ticker do GSAP. */
let instance: Lenis | null = null;

const raf = (time: number): void => {
  instance?.raf(time * 1000);
};

export function initLenis({ reduced }: { reduced: boolean }): Lenis | null {
  if (instance || reduced) return instance; // movimento reduzido: rolagem nativa
  instance = new Lenis({
    autoRaf: false,
    lerp: motion.lenis.lerp,
    anchors: true, // o Lenis já respeita o scroll-padding-top (= --header-h) do html
  });
  instance.on('scroll', ScrollTrigger.update);
  // Só em desenvolvimento: contagem de instâncias, para a verificação "exatamente 1 Lenis" (Fase 5.5).
  if (import.meta.env.DEV) {
    const w = window as unknown as { __lenisInstances?: number };
    w.__lenisInstances = (w.__lenisInstances ?? 0) + 1;
  }
  gsap.ticker.add(raf);
  gsap.ticker.lagSmoothing(0);
  return instance;
}

export const getLenis = (): Lenis | null => instance;

export function destroyLenis(): void {
  if (!instance) return;
  gsap.ticker.remove(raf);
  instance.destroy();
  instance = null;
}
