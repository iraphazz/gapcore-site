import { gsap } from 'gsap';
import { SplitText } from 'gsap/SplitText';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(SplitText, ScrollTrigger);

/**
 * Convergência Tipográfica, versão GSAP (Fase 5.5, 6.5) para seções COM pin e para os .astro (Hero, Soluções).
 * A mesma técnica da ilha (components/react/ConvergeText.tsx): cada letra começa deslocada em x e rotateX
 * proporcionais à distância do centro e converge. SplitText com aria 'auto' (aria-label no elemento e
 * aria-hidden nas letras), como o resto do projeto (engine/motion/split.ts). Acima de ~40 caracteres, palavras.
 * Limpeza: só o próprio split, tweens e trigger.
 */
export interface Converge {
  /** Tween das letras do estado espalhado até o formado (para pôr numa timeline ou tocar sozinho). */
  tween(vars?: gsap.TimelineVars): gsap.core.Timeline;
  /** Espalha as letras (estado inicial). */
  spread(): void;
  revert(): void;
}

const MAX_CHARS = 40;

export function createConverge(el: HTMLElement, { spreadEm = 0.83, rotate = 50 }: { spreadEm?: number; rotate?: number } = {}): Converge {
  // Em contêiner flex/grid (ex.: o título do SectionHeading), cada letra viraria um item com gap: o texto vai para
  // um span inline (aria-hidden) com palavras inteiras, e uma cópia visualmente oculta mantém a leitura.
  const display = getComputedStyle(el).display;
  let target = el;
  let wrap: HTMLSpanElement | null = null;
  let sr: HTMLSpanElement | null = null;
  if (/flex|grid/.test(display)) {
    const nodes = Array.from(el.childNodes).filter((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim());
    if (nodes.length) {
      wrap = document.createElement('span');
      wrap.setAttribute('aria-hidden', 'true');
      wrap.style.display = 'inline-block';
      nodes[0]!.before(wrap);
      nodes.forEach((n) => wrap!.append(n));
      sr = document.createElement('span');
      sr.className = 'visually-hidden';
      sr.textContent = wrap.textContent;
      wrap.before(sr);
      target = wrap;
    }
  }
  const long = (target.textContent ?? '').replace(/\s+/g, ' ').trim().length > MAX_CHARS;
  const split = SplitText.create(target, { type: long ? 'words' : 'words,chars', aria: wrap ? 'none' : 'auto' });
  const units = (long ? split.words : split.chars) as HTMLElement[];
  const center = Math.floor(units.length / 2);
  target.style.perspective = '500px';
  const px = () => parseFloat(getComputedStyle(el).fontSize) * spreadEm * (long ? 2.2 : 1);
  const from = (i: number) => ({ x: (i - center) * px(), rotateX: (i - center) * rotate });
  let tl: gsap.core.Timeline | null = null;

  return {
    tween(vars = {}) {
      tl?.kill();
      tl = gsap.timeline(vars);
      units.forEach((u, i) => {
        tl!.fromTo(u, { ...from(i), willChange: 'transform' }, { x: 0, rotateX: 0, ease: 'none', duration: 1, clearProps: 'willChange' }, 0);
      });
      return tl;
    },
    spread() {
      units.forEach((u, i) => gsap.set(u, from(i)));
    },
    revert() {
      tl?.scrollTrigger?.kill();
      tl?.kill();
      split.revert();
      target.style.perspective = '';
      if (wrap) {
        wrap.replaceWith(...Array.from(wrap.childNodes));
        sr?.remove();
      }
    },
  };
}
