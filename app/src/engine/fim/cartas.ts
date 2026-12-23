import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { gsap } from 'gsap';
import { clamp01, ease, lin } from './curvas';

gsap.registerPlugin(ScrollTrigger);

/**
 * Cartas dos recursos da Platform (Ajuste 5.7). Partiu da técnica do componente "Card Deal" do 21st.dev.
 * Origem: referencias/21st-dev/card-deal.txt. Autor e licença não informados no material de origem.
 *
 * O que mudou em relação ao original:
 *  - a cena é função pura da rolagem (sem rAF próprio nem segunda suavização por cima do Lenis);
 *  - uma cópia da face por tira, e não duas: a luz é um gradiente no fundo da própria face, e o texto claro serve para a
 *    carta vazia e para a cheia. Com 12 tiras (10 no celular) são 48 cópias, contra ~200;
 *  - as tiras só entram no desenho enquanto a carta voa; plana, ela é a face real do HTML;
 *  - no celular cada carta pousa em fluxo, sem pin.
 * Só a luz que segue o mouse tem rAF próprio, e ele para ao chegar no alvo ou sair da tela.
 */

/** Cena presa, em telas de rolagem, e as partes dela: começo da primeira carta, voo e intervalo entre cartas. */
const TELAS = 2.4;
const INICIO = 0.08;
const VOO = 0.9;
const PASSO = 0.31;

interface Carta {
  el: HTMLElement;
  face: HTMLElement;
  tiras: HTMLElement;
}

/** As duas correntes de tiras, do meio da carta para as bordas; cada tira é presa na borda da anterior. */
function montarTiras(el: HTMLElement, face: HTMLElement, seg: number): HTMLElement {
  const tiras = document.createElement('div');
  tiras.className = 'carta__tiras';
  tiras.setAttribute('aria-hidden', 'true');
  tiras.style.setProperty('--tira-w', `${100 / seg}%`);
  for (const lado of ['d', 'e'] as const) {
    let pai = tiras;
    for (let k = 0; k < seg / 2; k++) {
      const tira = document.createElement('div');
      tira.className = `carta__tira carta__tira--${lado}`;
      const corte = document.createElement('div');
      corte.className = 'carta__corte';
      const copia = face.cloneNode(true) as HTMLElement;
      copia.removeAttribute('data-carta-face');
      const a = lado === 'd' ? 0.5 + k / seg : 0.5 - (k + 1) / seg;
      copia.style.left = `calc(var(--carta-w) * ${-a}${lado === 'e' || k === 0 ? ' + 1px' : ''})`;
      corte.append(copia);
      tira.append(corte);
      pai.append(tira);
      pai = tira;
    }
  }
  el.append(tiras);
  return tiras;
}

export function initCartas(): () => void {
  const section = document.querySelector<HTMLElement>('[data-recursos]');
  const cena = section?.querySelector<HTMLElement>('[data-recursos-cena]');
  const palco = section?.querySelector<HTMLElement>('[data-recursos-palco]');
  const luz = section?.querySelector<HTMLElement>('[data-recursos-luz]');
  const rotulo = section?.querySelector<HTMLElement>('[data-recursos-rotulo]');
  const els = Array.from(section?.querySelectorAll<HTMLElement>('[data-carta]') ?? []);
  if (!section || !cena || !palco || !luz || !rotulo || !els.length) return () => {};
  const mm = gsap.matchMedia();

  const montar = (seg: number): Carta[] =>
    els.map((el) => {
      const face = el.querySelector<HTMLElement>('[data-carta-face]')!;
      return { el, face, tiras: montarTiras(el, face, seg) };
    });
  const desmontar = (cartas: Carta[]) =>
    cartas.forEach(({ el, tiras }) => {
      tiras.remove();
      el.classList.remove('is-voando');
      el.removeAttribute('style');
    });
  /** Tamanho e centro de cada carta em repouso, relativos ao palco. */
  const medir = (cartas: Carta[]) => {
    cartas.forEach(({ el }) => (el.style.transform = ''));
    const p = palco.getBoundingClientRect();
    return cartas.map(({ el, tiras }) => {
      const r = el.getBoundingClientRect();
      tiras.style.setProperty('--carta-w', `${r.width}px`);
      return { x: r.left - p.left + r.width / 2, y: r.top - p.top + r.height / 2, w: r.width, h: r.height };
    });
  };
  /**
   * Desenha uma carta. `run`: 0 = ainda não saiu, 1 = pousou, > 1 = tempo depois do pouso (a luz escoa).
   * `s`: lado de onde ela vem (-1 esquerda, 1 direita).
   */
  const desenhar = ({ el, tiras }: Carta, run: number, s: number, curva: number, seg: number, transform: (t: number, v: number) => string, ry: (v: number) => number, rx: (v: number) => number) => {
    const t = clamp01(run);
    const v = (1 - t) ** 1.5;
    const dobra = curva * (1 - t) ** 1.2;
    const voando = t > 0 && dobra >= 0.25;
    el.classList.toggle('is-voando', voando);
    el.style.opacity = t <= 0 ? '0' : ''; // invisível, mas ainda na árvore de acessibilidade
    el.style.transform = t >= 1 ? '' : transform(t, v);
    // a luz sobe enquanto a carta voa e escoa quando a próxima está pousando
    const fill = ease(t, 0, 0.55) * (1 - ease(run, 0.95, 1.35));
    el.style.setProperty('--fill', fill.toFixed(3));
    if (!voando) return;
    const dentro = (dobra / (seg / 2)).toFixed(3);
    const fora = ((dobra * 0.08) / (seg / 2)).toFixed(3);
    const st = tiras.style;
    st.setProperty('--r', s < 0 ? dentro : fora);
    st.setProperty('--l', s < 0 ? fora : dentro);
    const frente = Math.cos((ry(v) * Math.PI) / 180) * Math.cos((rx(v) * Math.PI) / 180);
    st.setProperty('--sombra', (0.35 * (1 - frente * frente)).toFixed(3));
    const borda = Math.min(0.32, dobra / 320).toFixed(3);
    st.setProperty('--edge-r', s < 0 ? borda : '0');
    st.setProperty('--edge-l', s < 0 ? '0' : borda);
  };

  /* ── Tablet e desktop: palco preso ─────────────────────────────────── */
  mm.add('(min-width: 768px) and (min-height: 560px)', () => {
    const SEG = 12;
    section.style.setProperty('--cartas-telas', String(TELAS));
    const cartas = montar(SEG);
    let W = 1;
    let H = 1;
    let pos: ReturnType<typeof medir> = [];
    let cheias = 0;

    const render = (self: ScrollTrigger) => {
      // t em telas: 0 = palco preso; negativo enquanto a seção sobe
      const t = (self.scroll() - self.start) / H - 1;
      const sai = lin(t, INICIO - 0.02, INICIO + 0.34);
      rotulo.style.opacity = (ease(t, -0.72, -0.4) * (1 - sai)).toFixed(3);
      rotulo.style.transform = `translateY(${(-0.08 * H * sai).toFixed(1)}px)`;
      rotulo.style.filter = sai > 0 && sai < 1 ? `blur(${(9 * sai).toFixed(1)}px)` : '';
      cheias = 0;
      cartas.forEach((c, i) => {
        const g = pos[i];
        if (!g) return;
        const s = g.x < W / 2 ? -1 : 1;
        const run = (t - INICIO - i * PASSO) / VOO;
        const rx = (v: number) => 28 * v;
        const ry = (v: number) => -s * 62 * v ** 1.3;
        desenhar(
          c,
          run,
          s,
          100,
          SEG,
          (k, v) => {
            // sobe do canto de baixo do seu lado, quase reto, rápido e depois assentando
            const e = 1 - (1 - k) ** 1.45;
            const u = 1 - e;
            const dx = u * u * s * W * 0.2 + 2 * u * e * s * W * 0.03;
            const dy = u * u * (H * 1.08 + g.h * 0.75 - g.y) + 2 * u * e * H * 0.3;
            const z = Math.sin(Math.PI * k) * 140;
            return `translate3d(${dx.toFixed(1)}px,${dy.toFixed(1)}px,${z.toFixed(1)}px) rotateX(${rx(v).toFixed(2)}deg) rotateY(${ry(v).toFixed(2)}deg) rotateZ(${(-s * 58 * v ** 1.2).toFixed(2)}deg)`;
          },
          ry,
          rx,
        );
        cheias += ease(run, 0.6, 1) / cartas.length;
      });
      luz.style.opacity = cheias.toFixed(3);
      if (cheias > 0) acordar();
    };

    /* A luz atrás da grade segue o mouse de leve; em repouso fica no centro. */
    const g = { x: 0, y: 0, tx: 0, ty: 0 };
    let raf = 0;
    let antes = 0;
    let visivel = false;
    const quadro = (now: number) => {
      const k = 1 - Math.exp(-Math.min(0.05, (now - antes) / 1000) * 6);
      antes = now;
      g.x += (g.tx - g.x) * k;
      g.y += (g.ty - g.y) * k;
      const perto = Math.abs(g.tx - g.x) + Math.abs(g.ty - g.y) < 0.5;
      luz.style.setProperty('--gx', `${(W / 2 + g.x).toFixed(1)}px`);
      luz.style.setProperty('--gy', `${(H * 0.52 + g.y).toFixed(1)}px`);
      raf = perto || !visivel ? 0 : requestAnimationFrame(quadro);
    };
    function acordar() {
      if (raf || !visivel || Math.abs(g.tx - g.x) + Math.abs(g.ty - g.y) < 0.5) return;
      antes = performance.now();
      raf = requestAnimationFrame(quadro);
    }
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const r = palco.getBoundingClientRect();
      g.tx = (e.clientX - r.left - W / 2) * 0.7;
      g.ty = (e.clientY - r.top - H / 2) * 0.5;
      if (cheias > 0) acordar();
    };
    const onLeave = () => {
      g.tx = g.ty = 0;
      acordar();
    };
    palco.addEventListener('pointermove', onMove, { passive: true });
    palco.addEventListener('pointerleave', onLeave);
    const io = new IntersectionObserver((e) => {
      visivel = e[e.length - 1]!.isIntersecting;
      if (visivel) acordar();
    });
    io.observe(palco);

    const st = ScrollTrigger.create({
      trigger: cena,
      start: 'top bottom',
      end: 'bottom top',
      onUpdate: render,
      onRefresh: (self) => {
        W = palco.clientWidth;
        H = palco.clientHeight;
        palco.style.perspective = `${Math.max(900, W * 1.1)}px`;
        pos = medir(cartas);
        render(self);
      },
    });
    return () => {
      st.kill();
      io.disconnect();
      cancelAnimationFrame(raf);
      palco.removeEventListener('pointermove', onMove);
      palco.removeEventListener('pointerleave', onLeave);
      desmontar(cartas);
      palco.style.perspective = '';
      rotulo.removeAttribute('style');
      luz.removeAttribute('style');
      section.style.removeProperty('--cartas-telas');
    };
  });

  /* ── Celular (e aparelho deitado): cada carta pousa em fluxo, com curva menor ── */
  mm.add('(max-width: 767px), (max-height: 559px)', () => {
    const SEG = 10;
    const cartas = montar(SEG);
    let topos: number[] = [];
    const render = (self: ScrollTrigger) => {
      const H = window.innerHeight;
      cartas.forEach((c, i) => {
        if (topos[i] === undefined) return;
        const s = i % 2 ? 1 : -1;
        const rx = (v: number) => 20 * v;
        const ry = (v: number) => -s * 34 * v;
        const run = lin(self.scroll(), topos[i]! - H * 0.98, topos[i]! - H * 0.56) + Math.max(0, (self.scroll() - topos[i]! + H * 0.56) / (H * 0.42));
        desenhar(c, run, s, 58, SEG, (_, v) => `perspective(900px) translate3d(${(s * 26 * v).toFixed(1)}px,${(H * 0.1 * v).toFixed(1)}px,0) rotateX(${rx(v).toFixed(2)}deg) rotateY(${ry(v).toFixed(2)}deg) rotateZ(${(-s * 9 * v).toFixed(2)}deg)`, ry, rx);
      });
    };
    const st = ScrollTrigger.create({
      trigger: cena,
      start: 'top bottom',
      end: 'bottom top-=50%',
      onUpdate: render,
      onRefresh: (self) => {
        const topo = palco.getBoundingClientRect().top + self.scroll();
        topos = medir(cartas).map((r) => topo + r.y - r.h / 2);
        render(self);
      },
    });
    return () => {
      st.kill();
      desmontar(cartas);
    };
  });
  return () => mm.revert();
}
