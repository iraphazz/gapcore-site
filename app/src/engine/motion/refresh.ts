import { ScrollTrigger } from 'gsap/ScrollTrigger';

/**
 * Um único ScrollTrigger.refresh() para várias ilhas que montam ScrollTriggers depois do boot (Fase 5.5, 5.4 d).
 * Cada ilha chama requestRefresh() ao montar; o refresh roda uma vez, depois que as chamadas param.
 */
let timer = 0;
export function requestRefresh(delay = 160): void {
  if (timer) window.clearTimeout(timer);
  timer = window.setTimeout(() => {
    timer = 0;
    ScrollTrigger.refresh();
  }, delay);
}
