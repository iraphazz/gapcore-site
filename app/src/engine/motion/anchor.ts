import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { getLenis } from './lenis';

/**
 * Âncora de uma seção com pin: os links e a entrada direta (/#id) param em `destino()`, um quadro completo no meio da
 * sequência, e não no começo dela. `destino` devolve null quando o salto normal serve (ex.: celular, sem pin).
 * O navegador faz o próprio salto, que pode chegar depois do nosso: a posição é refeita a cada refresh e após o load, até
 * a pessoa interagir. (O Hero tem a mesma lógica em light/hero-transition.ts para #solucoes.)
 */
export function pinAnchor(id: string, destino: () => number | null): () => void {
  const links = Array.from(document.querySelectorAll<HTMLAnchorElement>(`a[href="#${id}"]`));
  const onClick = (e: MouseEvent) => {
    const y = destino();
    if (y === null) return;
    e.preventDefault();
    e.stopPropagation(); // o Lenis (anchors) não trata este clique
    const lenis = getLenis();
    if (lenis) lenis.scrollTo(y, { duration: 1.6 });
    else window.scrollTo({ top: y, behavior: 'smooth' });
    history.replaceState(null, '', `#${id}`);
  };
  links.forEach((a) => a.addEventListener('click', onClick));

  const entrada = new AbortController();
  if (location.hash === `#${id}`) {
    const ajustar = () => {
      const y = entrada.signal.aborted ? null : destino();
      if (y !== null) window.scrollTo({ top: y, behavior: 'instant' });
    };
    const soltar = () => {
      entrada.abort();
      ScrollTrigger.removeEventListener('refresh', ajustar);
    };
    ScrollTrigger.addEventListener('refresh', ajustar);
    const aposLoad = () => [60, 300, 900].forEach((ms) => window.setTimeout(ajustar, ms));
    if (document.readyState === 'complete') aposLoad();
    else window.addEventListener('load', aposLoad, { once: true });
    (['wheel', 'touchstart', 'pointerdown', 'keydown'] as const).forEach((ev) => window.addEventListener(ev, soltar, { passive: true, signal: entrada.signal }));
    window.setTimeout(soltar, 6000);
  }
  return () => {
    entrada.abort();
    links.forEach((a) => a.removeEventListener('click', onClick));
  };
}
