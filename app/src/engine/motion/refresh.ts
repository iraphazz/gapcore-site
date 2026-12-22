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

/**
 * Num refresh, o GSAP tira e recoloca no DOM os elementos fixados (pin), e o navegador perde o foco de quem está dentro
 * deles (ex.: o índice de Soluções durante a navegação por teclado). Guarda o foco antes e devolve depois.
 */
export function keepFocusOnRefresh(): void {
  let focused: HTMLElement | null = null;
  ScrollTrigger.addEventListener('refreshInit', () => {
    const el = document.activeElement;
    focused = el instanceof HTMLElement && el !== document.body ? el : null;
  });
  ScrollTrigger.addEventListener('refresh', () => {
    if (focused && document.activeElement === document.body) focused.focus({ preventScroll: true });
    focused = null;
  });
}
