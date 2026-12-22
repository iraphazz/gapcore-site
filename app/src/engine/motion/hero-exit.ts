import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { HERO_LIGHT } from '../light/presets';
import { motion } from './tokens';
import { createConverge } from './converge-text';

gsap.registerPlugin(ScrollTrigger);

/**
 * Saída do Hero (Fase 5.5; tempos revistos no Ajuste 5.5.1): a chamada aprovada de Soluções (h2 #solucoes-title,
 * content/servicos.ts) converge letra por letra enquanto entra, no fim do Scroll Gradient Reveal, e fica formada na
 * pausa da cor final.
 * Não altera engine/light/hero-transition.ts: lê os mesmos parâmetros (presets.ts) e mede o mesmo pin com um
 * ScrollTrigger próprio, criado depois dele. Movimento reduzido: não roda (a frase já aparece formada).
 */
export function initHeroExit(): () => void {
  const pin = document.querySelector<HTMLElement>('[data-hero-pin]');
  const title = pin?.querySelector<HTMLElement>('#solucoes-title');
  if (!pin || !title || !document.documentElement.classList.contains('has-hero-light')) return () => {};
  const R = HERO_LIGHT.reveal;
  const spacer = pin.parentElement?.classList.contains('pin-spacer') ? pin.parentElement : null;
  const mm = gsap.matchMedia();
  mm.add({ mobile: '(max-width: 767px)', desktop: '(min-width: 768px)' }, (ctx) => {
    const cfg = ctx.conditions?.mobile ? HERO_LIGHT.mobile : HERO_LIGHT.desktop;
    // rotação menor que o padrão: a 50° o "l" e o "e" de perfil viravam "·" e "–" (Ajuste 5.5.1)
    const conv = createConverge(title, { spreadEm: 0.6, rotate: 28 });
    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      // Medir pelo próprio elemento fixado dava a faixa DEPOIS do pin (o GSAP posiciona o gatilho fixado no fim do
      // espaçador): a convergência só rodava quando o Hero já tinha saído e a palavra ficava espalhada na pausa
      // (causa do "S o · u ç õ – s" do vídeo, Ajuste 5.5.1). O espaçador criado pelo pin do Hero tem o início
      // certo; o deslocamento reproduz o 'bottom bottom' de hero-transition.ts (Hero mais alto que a tela).
      scrollTrigger: {
        trigger: spacer ?? pin,
        start: () => (spacer ? `top+=${Math.max(0, pin.offsetHeight - window.innerHeight)} top` : 'bottom bottom'),
        end: () => `+=${cfg.scrollLength * window.innerHeight}`,
        scrub: motion.light.scrub,
        invalidateOnRefresh: true,
      },
    });
    // As letras convergem enquanto a chamada entra (afterIn) e terminam cedo na pausa final: a palavra fica formada
    // e legível no resto da pausa e na passagem para o pin de Soluções (o estado final vem antes de o título sair).
    const [inA] = HERO_LIGHT.afterIn;
    const a = inA * R;
    const b = R + (1 - R) * 0.35;
    tl.to({}, { duration: 1 }, 0).add(conv.tween().duration(b - a), a);
    if (import.meta.env.DEV) (window as unknown as { __heroExit: unknown }).__heroExit = tl;
    return () => conv.revert();
  });
  return () => mm.revert();
}
