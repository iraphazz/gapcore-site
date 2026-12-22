import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createLightReveal, type LightRevealOptions } from '../light/light-reveal';
import { LIGHT_COLORS } from '../light/presets';
import { detectCapabilities } from '../device/capabilities';
import { initialQuality } from '../particles/quality';
import { createConverge } from '../motion/converge-text';

gsap.registerPlugin(ScrollTrigger);

/**
 * Processo (Fase 5.5): o único Scroll Gradient Reveal do trecho Processo/Sobre (o motor preservado,
 * engine/light/light-reveal.ts, com um preset próprio — presets.ts não muda) e o título que converge.
 * A luz sobe do preto para o preto violáceo enquanto a seção entra (sem pin) e o Contato continua dessa cor.
 * Movimento reduzido / sem .motion: nada roda; a seção fica com o fundo final.
 */
export const PROCESSO_LIGHT: Omit<LightRevealOptions, 'mode'> = {
  beforeColor: LIGHT_COLORS.before,
  gradient: [...LIGHT_COLORS.gradient],
  afterColor: LIGHT_COLORS.after,
  waveHeight: 0.5,
  waveWidth: 0.3,
  wavePosition: 0.25,
  softness: 0.4,
  grain: 4,
  arc: 0,
  dprMax: 1.5,
};

export function initProcesso({ reduced }: { reduced: boolean }): () => void {
  const section = document.querySelector<HTMLElement>('[data-processo]');
  const canvas = section?.querySelector<HTMLCanvasElement>('[data-light-canvas]');
  const title = section?.querySelector<HTMLElement>('#processo-title');
  if (!section || !canvas || !title || reduced || !document.documentElement.classList.contains('motion')) return () => {};

  const choice = initialQuality(detectCapabilities());
  const dev = import.meta.env.DEV ? new URLSearchParams(location.search) : null;
  const forcedCss = !!dev && (dev.get('luz') === 'css' || dev.get('figura') === 'B3' || dev.get('figura') === 'static');
  const mode = forcedCss || choice === 'static' || choice.level === 'B3' ? 'css' : 'webgl';
  const light = createLightReveal(section, canvas, { ...PROCESSO_LIGHT, mode });
  const conv = createConverge(title);

  const triggers = [
    ScrollTrigger.create({
      trigger: section,
      start: 'top bottom',
      end: 'top 15%',
      scrub: true,
      onUpdate: (self) => light.setProgress(self.progress),
      onRefresh: (self) => light.setProgress(self.progress),
    }),
  ];
  const tl = gsap.timeline({ scrollTrigger: { trigger: title, start: 'top 92%', end: 'top 55%', scrub: true } });
  tl.add(conv.tween());
  return () => {
    triggers.forEach((t) => t.kill());
    tl.scrollTrigger?.kill();
    tl.kill();
    conv.revert();
    light.destroy();
  };
}
