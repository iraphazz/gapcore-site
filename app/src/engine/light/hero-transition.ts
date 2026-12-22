import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createLightReveal, type LightReveal } from './light-reveal';
import { HERO_LIGHT } from './presets';
import { detectCapabilities } from '../device/capabilities';
import { initialQuality } from '../particles/quality';
import { motion } from '../motion/tokens';
import { createConverge } from '../motion/converge-text';
import { blurInTimeline } from '../motion/text-blur';
import { getLenis } from '../motion/lenis';
import { HERO_LIGHT_EVENT, type HeroLightDetail } from './events';

gsap.registerPlugin(ScrollTrigger);

/**
 * Hero → Soluções (diretriz, seção 4; Ajuste 5.5.2): o Hero fica fixo enquanto a luz nasce sob a figura e cobre a tela.
 * O texto e a figura saem, e "Soluções" converge letra por letra DENTRO da luz; a linha de apoio entra palavra por
 * palavra. O carrossel já sobe por cima, em outro plano: a seção Soluções se sobrepõe ao fim deste pin
 * (HERO_LIGHT.*.sobre e engine/warp/solucoes.ts). O título é o plano distante: sobe devagar o tempo todo e é coberto.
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

  const title = after.querySelector<HTMLElement>('#solucoes-title');
  const lead = after.querySelector<HTMLElement>('.section-heading__lead');
  const [outA, outB] = HERO_LIGHT.textoSai;
  const [figA, figB] = HERO_LIGHT.figuraSai;
  const [titA, titB] = HERO_LIGHT.titulo;
  const [leadA, leadB] = HERO_LIGHT.lead;
  // A figura sai de vez quando a chamada de Soluções começa a entrar.
  let figureOff = false;
  let lastP = -1;
  const setLight = (p: number) => {
    // o evento só sai quando muda algo que interessa (estado da figura), não a cada quadro
    reveal.setProgress(p);
    const off = p >= titA;
    const thinking = p > 0.04;
    if (off !== figureOff || thinking !== lastP > 0.04) {
      figureOff = off;
      window.dispatchEvent(new CustomEvent<HeroLightDetail>(HERO_LIGHT_EVENT, { detail: { p, figureOff } }));
    }
    lastP = p;
  };
  // setter, e não onUpdate: num refresh no meio da página o GSAP suprime os callbacks e a luz ficaria no quadro antigo
  let lightP = 0;
  const proxy = {
    get p() {
      return lightP;
    },
    set p(v: number) {
      lightP = v;
      setLight(v);
    },
  };
  let trigger: ScrollTrigger | undefined;
  let ancora = 0;
  const mm = gsap.matchMedia();

  mm.add({ mobile: '(max-width: 767px)', tablet: '(min-width: 768px) and (max-width: 1023px)', desktop: '(min-width: 1024px)' }, (ctx) => {
    const cfg = ctx.conditions?.mobile ? HERO_LIGHT.mobile : ctx.conditions?.tablet ? HERO_LIGHT.tablet : HERO_LIGHT.desktop;
    reveal.setOptions({ wavePosition: cfg.wavePosition, waveWidth: cfg.waveWidth, waveHeight: cfg.waveHeight });
    ancora = cfg.ancora;
    const { luz: L, scrollLength } = cfg;
    const tl = gsap.timeline({
      defaults: { ease: 'none' }, // tempos em alturas de tela
      scrollTrigger: {
        trigger: pin,
        // 'bottom bottom': no celular o Hero passa da altura da tela; os botões chegam à vista antes do pin.
        // No desktop (Hero = 100svh) é o mesmo que 'top top'.
        start: 'bottom bottom',
        end: () => `+=${scrollLength * window.innerHeight}`,
        pin: true,
        // No desktop o palco de Soluções anda junto, preso à rolagem (já suavizada pelo Lenis): os planos não podem
        // se separar, então nenhum dos dois tem atraso próprio.
        scrub: ctx.conditions?.desktop ? true : motion.light.scrub,
        invalidateOnRefresh: true,
      },
    });
    trigger = tl.scrollTrigger;
    tl.to(proxy, { p: 1, duration: L }, 0)
      .to(before, { autoAlpha: 0, y: -motion.reveal.distance, filter: `blur(${motion.reveal.blur}px)`, duration: (outB - outA) * L }, outA * L)
      // a figura escurece durante a subida e sai antes de o título se formar
      .to(stage, { opacity: motion.light.figureDim, duration: figA * L }, 0)
      .to(stage, { opacity: 0, duration: (figB - figA) * L }, figA * L)
      .fromTo(after, { autoAlpha: 0 }, { autoAlpha: 1, duration: (titB - titA) * 0.6 * L }, titA * L)
      // plano distante: o bloco do título sobe devagar até o fim do pin
      .fromTo(after, { y: () => 0.06 * window.innerHeight }, { y: () => -0.14 * window.innerHeight, duration: scrollLength - titA * L }, titA * L);
    // rotação menor que o padrão: a 50° o "l" e o "e" de perfil viravam "·" e "–" (Ajuste 5.5.1)
    const conv = title && createConverge(title, { spreadEm: 0.6, rotate: 28 });
    if (conv) tl.add(conv.tween().duration((titB - titA) * L), titA * L);
    const offLead = blurInTimeline(tl, lead, leadA * L, (leadB - leadA) * L);
    return () => {
      conv?.revert();
      offLead();
      gsap.set([before, after, stage], { clearProps: 'all' });
    };
  });

  // "Conhecer as soluções", o menu e a entrada direta param no quadro completo: título formado e carrossel entrando.
  const destino = () => trigger!.start + ancora * window.innerHeight;
  const toSolucoes = (e: MouseEvent) => {
    if (!trigger) return;
    e.preventDefault();
    e.stopPropagation(); // o Lenis (anchors) não trata este clique
    const lenis = getLenis();
    if (lenis) lenis.scrollTo(destino(), { duration: 1.6 });
    else window.scrollTo({ top: destino(), behavior: 'smooth' });
    history.replaceState(null, '', '#solucoes');
  };
  const links = Array.from(document.querySelectorAll<HTMLAnchorElement>('a[href="#solucoes"]'));
  links.forEach((a) => a.addEventListener('click', toSolucoes));
  // Entrada direta por /#solucoes. O navegador faz o próprio salto até a âncora (que fica dentro do Hero fixo) e ele pode
  // chegar depois do nosso: a posição é refeita a cada refresh e após o load, até a pessoa interagir.
  const entrada = new AbortController();
  if (location.hash === '#solucoes') {
    const ajustar = () => {
      if (trigger && !entrada.signal.aborted) window.scrollTo({ top: destino(), behavior: 'instant' });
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
    links.forEach((a) => a.removeEventListener('click', toSolucoes));
    mm.revert();
    reveal.destroy();
  };
}
