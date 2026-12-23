import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { gsap } from 'gsap';
import { pinAnchor } from '../motion/anchor';
import { createTextBlur } from '../motion/text-blur';
import { initCartas } from './cartas';
import { ease, lin } from './curvas';
import { initProcesso } from './processo';

gsap.registerPlugin(ScrollTrigger);

/**
 * Final da página (Fase 6): recursos da Platform em cartas (Ajuste 5.7), Como trabalhamos e Contato. Cada parte desenha a partir da rolagem
 * (função pura, sem timeline), então ida, volta e refresh dão sempre o mesmo quadro. Movimento reduzido: não é chamado.
 */
export function initFim(): () => void {
  const offs = [initCartas(), initProcesso(), initContato()];
  return () => offs.forEach((f) => f());
}

/** Contato: a chamada entra na mesma cena em que a luz sobe e o símbolo se forma (as duas ilhas medem a mesma seção). */
function initContato(): () => void {
  const section = document.querySelector<HTMLElement>('[data-contato]');
  const cta = section?.querySelector<HTMLElement>('[data-contato-cta]');
  if (!section || !cta) return () => {};
  const partes = Array.from(section.querySelectorAll<HTMLElement>('[data-text-blur]')).map((el) => createTextBlur(el));
  let topo = 0;
  let fim = 0;
  let foco = false; // quem chega pelo teclado vê a chamada pronta
  const render = (self: ScrollTrigger) => {
    const t = foco ? 9 : (self.scroll() - topo) / window.innerHeight; // telas desde que o palco prendeu
    partes.forEach((b, i) => b.setProgress(lin(t, -0.34 + i * 0.07, 0.02 + i * 0.09)));
    const k = ease(t, 0.02, 0.26);
    cta.style.opacity = k.toFixed(3);
    cta.style.transform = k < 1 ? `translateY(${((1 - k) * 24).toFixed(1)}px)` : '';
  };
  const st = ScrollTrigger.create({
    trigger: section,
    start: 'top bottom',
    end: 'bottom bottom',
    onUpdate: render,
    onRefresh: (self) => {
      topo = section.getBoundingClientRect().top + self.scroll();
      fim = self.end;
      render(self);
    },
  });
  const onFocus = () => {
    foco = true;
    render(st);
  };
  const onBlur = () => {
    foco = false;
    render(st);
  };
  cta.addEventListener('focusin', onFocus);
  cta.addEventListener('focusout', onBlur);
  // o menu leva à cena completa, não ao começo dela
  const off = pinAnchor('contato', () => fim);
  return () => {
    off();
    st.kill();
    partes.forEach((b) => b.revert());
    cta.removeEventListener('focusin', onFocus);
    cta.removeEventListener('focusout', onBlur);
    cta.style.opacity = cta.style.transform = '';
  };
}
