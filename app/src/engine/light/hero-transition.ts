import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createLightReveal, type LightReveal } from './light-reveal';
import { HERO_LIGHT } from './presets';
import { detectCapabilities } from '../device/capabilities';
import { initialQuality } from '../particles/quality';
import { motion } from '../motion/tokens';
import { getLenis } from '../motion/lenis';
import { HERO_LIGHT_EVENT, type HeroLightDetail } from './events';

gsap.registerPlugin(ScrollTrigger);

/**
 * Hero → Soluções (diretriz, seção 4): o Hero fica fixo enquanto a luz nasce sob a figura e cobre a tela.
 * O texto do Hero sai (desfoque + sobe), a figura escurece e sai, e a chamada de Soluções entra no "depois".
 * Só roda sem prefers-reduced-motion (a chamada fica estática, em fluxo normal, como sem JS).
 */
export function initHeroTransition(): (() => void) | null {
  const pin = document.querySelector<HTMLElement>('[data-hero-pin]');
  const hero = pin?.querySelector<HTMLElement>('.hero');
  const canvas = pin?.querySelector<HTMLCanvasElement>('[data-light-canvas]');
  const before = pin?.querySelector<HTMLElement>('.hero__content');
  const after = pin?.querySelector<HTMLElement>('[data-hero-after]');
  const stage = pin?.querySelector<HTMLElement>('[data-hero-stage]');
  if (!pin || !hero || !canvas || !before || !after || !stage) {
    document.documentElement.classList.remove('has-hero-light');
    return null;
  }

  // Estático ou B3 (sistema de qualidade): luz em CSS, sem WebGL.
  const choice = initialQuality(detectCapabilities());
  // Só em desenvolvimento: ?figura=B3|static (o mesmo override da figura) ou ?luz=css forçam o fallback.
  const dev = import.meta.env.DEV ? new URLSearchParams(location.search) : null;
  const forcedCss = !!dev && (dev.get('luz') === 'css' || dev.get('figura') === 'B3' || dev.get('figura') === 'static');
  const mode = forcedCss || choice === 'static' || choice.level === 'B3' ? 'css' : 'webgl';

  const reveal: LightReveal = createLightReveal(hero, canvas, { ...HERO_LIGHT.options, mode });

  const R = HERO_LIGHT.reveal;
  const [outA, outB] = HERO_LIGHT.beforeOut;
  const [inA, inB] = HERO_LIGHT.afterIn;
  const proxy = { p: 0 };
  // A figura sai de vez quando a chamada de Soluções começa a entrar.
  let figureOff = false;
  let lastP = -1;
  const onUpdate = () => {
    // o evento só sai quando muda algo que interessa (estado da figura), não a cada quadro
    const p = proxy.p;
    reveal.setProgress(p);
    const off = p >= inA;
    const thinking = p > 0.04;
    if (off !== figureOff || thinking !== lastP > 0.04) {
      figureOff = off;
      window.dispatchEvent(new CustomEvent<HeroLightDetail>(HERO_LIGHT_EVENT, { detail: { p, figureOff } }));
    }
    lastP = p;
  };
  let trigger: ScrollTrigger | undefined;
  const mm = gsap.matchMedia();

  mm.add({ mobile: '(max-width: 767px)', desktop: '(min-width: 768px)' }, (ctx) => {
    const cfg = ctx.conditions?.mobile ? HERO_LIGHT.mobile : HERO_LIGHT.desktop;
    reveal.setOptions({ wavePosition: cfg.wavePosition, waveWidth: cfg.waveWidth, waveHeight: cfg.waveHeight });
    const blur = `blur(${motion.reveal.blur}px)`;
    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: pin,
        // 'bottom bottom': no celular o Hero passa da altura da tela; os botões chegam à vista antes do pin.
        // No desktop (Hero = 100svh) é o mesmo que 'top top'.
        start: 'bottom bottom',
        end: () => `+=${cfg.scrollLength * window.innerHeight}`,
        pin: true,
        scrub: motion.light.scrub,
        invalidateOnRefresh: true,
      },
    });
    trigger = tl.scrollTrigger;
    tl.to(proxy, { p: 1, duration: R, onUpdate }, 0)
      // o texto do Hero sai entre 12% e 45% da revelação
      .to(before, { autoAlpha: 0, y: -motion.reveal.distance, filter: blur, duration: (outB - outA) * R }, outA * R)
      // a figura escurece durante a subida e sai antes da chamada
      .to(stage, { opacity: motion.light.figureDim, duration: 0.5 * R }, 0)
      .to(stage, { opacity: 0, duration: (inA - 0.55) * R }, 0.55 * R)
      // a chamada de Soluções entra entre 78% e 100% da revelação
      .fromTo(
        after,
        { autoAlpha: 0, y: motion.reveal.distance, filter: blur },
        { autoAlpha: 1, y: 0, filter: 'blur(0px)', duration: (inB - inA) * R },
        inA * R,
      )
      // pausa na cor final (últimos 15%)
      .to({}, { duration: 1 - R }, R);
    return () => {
      gsap.set([before, after, stage], { clearProps: 'all' });
    };
  });

  // "Ver soluções" e o menu: com o pin, #solucoes fica no fim da transição (luz cheia, chamada visível).
  const toSolucoes = (e: MouseEvent) => {
    if (!trigger) return;
    e.preventDefault();
    e.stopPropagation(); // o Lenis (anchors) não trata este clique
    const lenis = getLenis();
    if (lenis) lenis.scrollTo(trigger.end, { duration: 1.6 });
    else window.scrollTo({ top: trigger.end, behavior: 'smooth' });
    history.replaceState(null, '', '#solucoes');
  };
  const links = Array.from(document.querySelectorAll<HTMLAnchorElement>('a[href="#solucoes"]'));
  links.forEach((a) => a.addEventListener('click', toSolucoes));
  // Entrada direta por /#solucoes
  if (location.hash === '#solucoes') {
    ScrollTrigger.addEventListener('refresh', function once() {
      ScrollTrigger.removeEventListener('refresh', once);
      if (trigger) window.scrollTo(0, trigger.end);
    });
  }

  return () => {
    links.forEach((a) => a.removeEventListener('click', toSolucoes));
    mm.revert();
    reveal.destroy();
  };
}
