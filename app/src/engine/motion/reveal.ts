import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { motion } from './tokens';

/**
 * Revela blocos marcados com [data-reveal] ao entrarem na tela.
 * Só esconde o que está abaixo da dobra no momento da inicialização:
 * o conteúdo visível nunca some nem espera JavaScript.
 */
export function initReveal(root: ParentNode = document): void {
  const all = gsap.utils.toArray<HTMLElement>(root.querySelectorAll('[data-reveal]'));
  const fold = window.innerHeight * 0.92;
  const pending = all.filter((el) => el.getBoundingClientRect().top > fold);
  if (!pending.length) return;

  gsap.set(pending, { autoAlpha: 0, y: motion.reveal.distance, filter: `blur(${motion.reveal.blur}px)` });
  ScrollTrigger.batch(pending, {
    start: motion.reveal.start,
    end: 'max',
    once: true,
    onEnter: (batch) =>
      gsap.to(batch, {
        autoAlpha: 1,
        y: 0,
        filter: 'blur(0px)',
        duration: motion.duration.slow,
        ease: motion.ease.out,
        stagger: motion.reveal.stagger,
        overwrite: true,
        clearProps: 'transform,visibility,filter',
      }),
  });
}
