import { gsap } from 'gsap';
import { motion } from './tokens';

/** Botões magnéticos ([data-magnetic="força"]). Só com mouse e sem movimento reduzido. */
export function initMagnetic(root: ParentNode = document): void {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  root.querySelectorAll<HTMLElement>('[data-magnetic]').forEach((el) => {
    const strength = Number(el.dataset.magnetic) || motion.magnetic.strength;
    const label = el.querySelector<HTMLElement>('.btn__label');
    const opts = { duration: motion.magnetic.duration, ease: motion.ease.soft };
    const x = gsap.quickTo(el, 'x', opts);
    const y = gsap.quickTo(el, 'y', opts);
    const lx = label ? gsap.quickTo(label, 'x', opts) : null;
    const ly = label ? gsap.quickTo(label, 'y', opts) : null;
    let rect: DOMRect | null = null;

    el.addEventListener('pointerenter', () => {
      rect = el.getBoundingClientRect();
    });
    el.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || !rect) return;
      const dx = e.clientX - (rect.left + rect.width / 2);
      const dy = e.clientY - (rect.top + rect.height / 2);
      x(dx * strength);
      y(dy * strength);
      lx?.(dx * strength * motion.magnetic.label);
      ly?.(dy * strength * motion.magnetic.label);
    });
    el.addEventListener('pointerleave', () => {
      rect = null;
      x(0);
      y(0);
      lx?.(0);
      ly?.(0);
    });
  });
}
