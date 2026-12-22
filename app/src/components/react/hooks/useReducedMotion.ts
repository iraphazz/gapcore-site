import { useEffect, useState } from 'react';
import { prefersReducedMotion } from '../../../engine/motion/media';

/**
 * Movimento reduzido, da mesma fonte do boot (engine/motion/media.ts) e da classe .is-reduced.
 * Na renderização do servidor devolve `true` (estado final, estático): a ilha só anima depois de montar.
 */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    const read = () => setReduced(prefersReducedMotion() || document.documentElement.classList.contains('is-reduced'));
    read();
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    mq.addEventListener('change', read);
    return () => mq.removeEventListener('change', read);
  }, []);
  return reduced;
}
