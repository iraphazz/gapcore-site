import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { prefersReducedMotion } from '../motion/media';
import { createDepthLayers, type DepthLayers } from '../motion/parallax-layers';

gsap.registerPlugin(ScrollTrigger);

/**
 * Projetos (Fase 5.5): estrutura de pin horizontal, SEM cartões — cada projeto é um painel de tela inteira com
 * camadas de profundidade no eixo x. Desligada (flags.projetosHorizontal = false) enquanto content/projetos.ts
 * estiver vazio: nada é inventado. Só no desktop com movimento; no celular e no modo reduzido, lista vertical
 * (sem armadilha de rolagem horizontal).
 */
export function initProjetosHorizontal(section: HTMLElement): () => void {
  const track = section.querySelector<HTMLElement>('[data-projetos-trilho]');
  if (!track || prefersReducedMotion() || !document.documentElement.classList.contains('motion')) return () => {};
  const mm = gsap.matchMedia();
  mm.add('(min-width: 1024px)', () => {
    const panels = Array.from(track.children) as HTMLElement[];
    if (panels.length < 2) return;
    const distance = () => track.scrollWidth - window.innerWidth;
    const tween = gsap.to(track, {
      x: () => -distance(),
      ease: 'none',
      scrollTrigger: { trigger: section, start: 'top top', end: () => `+=${distance()}`, pin: true, scrub: true, invalidateOnRefresh: true },
    });
    const depth: DepthLayers[] = panels.map((p) => createDepthLayers(p, { drive: 'external', axis: 'x', amount: 12 }));
    tween.eventCallback('onUpdate', () => depth.forEach((d) => d.setProgress(tween.progress())));
    return () => {
      tween.scrollTrigger?.kill();
      tween.kill();
      depth.forEach((d) => d.destroy());
      gsap.set(track, { clearProps: 'transform' });
    };
  });
  return () => mm.revert();
}
