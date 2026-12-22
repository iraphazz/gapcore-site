import { gsap } from 'gsap';
import { SplitText } from 'gsap/SplitText';
import { motion } from './tokens';

gsap.registerPlugin(SplitText);

/**
 * Entrada do título do Hero (~0,8 s). O HTML já está na página; o script inline do <head>
 * só o esconde enquanto a fonte chega (no máximo FONT_WAIT_MS), com uma salvaguarda em CSS.
 * Nunca bloqueia cliques: só o título anima, e os CTAs ficam visíveis desde o início.
 */
const FONT_WAIT_MS = 400;

export function heroTitleIntro(el: HTMLElement): void {
  const root = document.documentElement;
  const fonts = Promise.race([document.fonts?.ready ?? Promise.resolve(), new Promise((r) => setTimeout(r, FONT_WAIT_MS))]);
  void fonts.then(() => {
    const split = SplitText.create(el, { type: 'lines,words', mask: 'lines', aria: 'auto' });
    root.classList.remove('hero-intro');
    gsap.from(split.words, {
      yPercent: 110,
      duration: motion.intro.duration,
      ease: motion.ease.out,
      stagger: motion.intro.stagger,
      onComplete: () => split.revert(),
    });
  });
}
