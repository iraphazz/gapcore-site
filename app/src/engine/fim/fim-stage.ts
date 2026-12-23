import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { gsap } from 'gsap';
import { pinAnchor } from '../motion/anchor';
import { createTextBlur } from '../motion/text-blur';
import { ease, lin, mix } from './curvas';
import { initProcesso } from './processo';

gsap.registerPlugin(ScrollTrigger);

/**
 * Final da página (Fase 6): recursos da Platform, Como trabalhamos e Contato. Cada parte desenha a partir da rolagem
 * (função pura, sem timeline), então ida, volta e refresh dão sempre o mesmo quadro. Movimento reduzido: não é chamado.
 */
export function initFim(): () => void {
  const offs = [initRecursos(), initProcesso(), initContato()];
  return () => offs.forEach((f) => f());
}

/** Plano de cada recurso: 0 = perto (quase não se desloca), 1 = longe (menor, chega de mais fundo). */
const PLANOS = [0.35, 1, 0.75, 0.5];

function initRecursos(): () => void {
  const section = document.querySelector<HTMLElement>('.recursos');
  const itens = Array.from(section?.querySelectorAll<HTMLElement>('[data-recurso]') ?? []);
  if (!section || !itens.length) return () => {};
  let topos: number[] = [];
  const render = (self: ScrollTrigger) => {
    const H = window.innerHeight;
    const forca = window.innerWidth < 768 ? 0.45 : 1;
    itens.forEach((el, i) => {
      const d = PLANOS[i % PLANOS.length]!;
      const y = topos[i]! - self.scroll(); // altura do item na tela, sem transformação
      const k = ease(-y, -H * 1.02, -H * 0.58);
      const deriva = Math.max(-0.5, Math.min(0.5, y / H - 0.45)) * 60 * d;
      el.style.transform = `translate3d(0,${((mix(H * 0.16 * d, 0, k) + deriva) * forca).toFixed(1)}px,0) scale(${mix(1 - 0.24 * d * forca, 1, k).toFixed(4)})`;
      el.style.opacity = mix(1 - 0.85 * d, 1, k).toFixed(3);
    });
  };
  const st = ScrollTrigger.create({
    trigger: section,
    start: 'top bottom',
    end: 'bottom top',
    onUpdate: render,
    onRefresh: (self) => {
      itens.forEach((el) => (el.style.transform = ''));
      topos = itens.map((el) => el.getBoundingClientRect().top + self.scroll());
      render(self);
    },
  });
  return () => {
    st.kill();
    itens.forEach((el) => (el.style.transform = el.style.opacity = ''));
  };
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
