import { useEffect, type DependencyList } from 'react';
import { useMotionValue, type MotionValue } from 'framer-motion';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { requestRefresh } from '../../../engine/motion/refresh';

gsap.registerPlugin(ScrollTrigger);

/**
 * Progresso de rolagem vindo do ScrollTrigger, como MotionValue do Framer (Fase 5.5, regra 5.4 b).
 * Dentro de seções com pin do GSAP o useScroll do Framer mede posições erradas (o pin insere espaçadores);
 * aqui o ScrollTrigger mede e o onUpdate alimenta a MotionValue. Limpeza: só o próprio trigger (gsap.context).
 *
 * `vars` (sem onUpdate/scrub próprios) é lido ao montar; `null` desliga (ex.: movimento reduzido).
 * `initial` é o valor antes de montar e com `vars` nulo (use o estado final para o HTML estático).
 */
export function useScrollTriggerProgress(
  vars: () => ScrollTrigger.Vars | null,
  deps: DependencyList,
  initial = 0,
): MotionValue<number> {
  const progress = useMotionValue(initial);
  useEffect(() => {
    const v = vars();
    if (!v) {
      progress.set(initial);
      return;
    }
    const ctx = gsap.context(() => {
      const st = ScrollTrigger.create({
        ...v,
        onUpdate: (self) => progress.set(self.progress),
        onRefresh: (self) => progress.set(self.progress),
      });
      progress.set(st.progress);
    });
    requestRefresh();
    return () => ctx.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return progress;
}
