/**
 * Soluções imersiva (Ajustes 5.5.1 e 5.5.2). Este arquivo é o ADAPTADOR do Warp Carousel: warp-carousel.ts e cards.ts não
 * mudam; daqui só se usa a API pública (mount, index, setIndex, setAutoplay, onIndexChange, destroy).
 *
 *  - initSolucoes: estado da frente ativa, índice acessível (lista de botões com aria-current), anúncio aria-live,
 *    tom do halo, montagem tardia do carrossel e a FILA DE SINCRONIA.
 *  - initSolucoesStage: a sequência presa do desktop em três atos (entrada por cima do Hero ainda fixo, carrossel em
 *    tela cheia, saída) e a composição empilhada do celular, que sobe por cima do título em fluxo normal.
 *
 * Fila de sincronia (causa do card errado no vídeo de revisão): o motor anima a troca de forma RELATIVA —
 * applyIndex() calcula o destino como round(P − DRIFT) + delta. Se um setIndex chega antes de o giro anterior
 * passar da metade (rolagem rápida entre frentes), round(P − DRIFT) ainda é o card de origem e o passo se perde;
 * durante o "spring" de um arrasto, applyIndex nem anima. Nos dois casos o índice lógico avança e o card visível
 * fica 1 atrás, para sempre (as trocas seguintes também são relativas). A fila só chama setIndex quando o giro
 * anterior já passou do ponto seguro (medido: ~620 ms para 1 passo e ~1000 ms para 2; usamos 850 ms, 1500 ms e
 * 2200 ms depois de uma troca feita no próprio carrossel — o "spring" do arrasto só termina quando |P − to| < 0,0004,
 * até ~1,5 s, e durante ele applyIndex não anima) e só com o carrossel à vista (fora da tela o motor não desenha e P
 * fica parado). O motor também erra sozinho se um arrasto ou uma seta começa no meio de um giro (from =
 * round(dragP − DRIFT) deixa de ser o card lógico): enquanto uma troca está em andamento, o toque e as setas sobre o
 * carrossel são retidos na captura, antes de chegarem ao motor. Assim o card central e o texto são sempre da mesma frente.
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { WarpCarousel } from './warp-carousel';
import { servicos } from '../../content/servicos';
import { motion } from '../motion/tokens';
import { getLenis } from '../motion/lenis';
import { HERO_LIGHT, PLATFORM_LIGHT } from '../light/presets';
import { blurInTimeline } from '../motion/text-blur';
import { registerWarpScene } from '../gl/adapters/warp';
import { requestRefresh } from '../motion/refresh';

gsap.registerPlugin(ScrollTrigger);

const FONT = '"Inter Variable", "Inter", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
/** Tempo seguro entre trocas do carrossel (ver o comentário do arquivo). */
const SAFE_MS = { one: 850, two: 1500, afterUser: 2200 } as const;

export type Origem = 'indice' | 'carrossel' | 'rolagem' | 'api';
export type Modo = 'pin' | 'pilha' | 'estatico';

export interface SolucoesHandle {
  readonly carousel: WarpCarousel | null;
  readonly active: number;
  show(index: number): void;
  onChange(cb: (index: number, origem: Origem) => void): void;
  /** Troca a frente a partir da rolagem do pin. */
  selectFromScroll(index: number): void;
  setMode(m: Modo): void;
  /** Navegação do índice no pin: a sequência presa registra quem leva a rolagem até a frente. */
  setNavigator(fn: ((index: number) => void) | null): void;
  destroy(): void;
}

export function initSolucoes(section: HTMLElement, { reduced }: { reduced: boolean }): SolucoesHandle | null {
  const stage = section.querySelector<HTMLElement>('[data-warp-stage]');
  const panels = Array.from(section.querySelectorAll<HTMLElement>('[data-frente]'));
  const buttons = Array.from(section.querySelectorAll<HTMLButtonElement>('[data-ir]'));
  const anuncio = section.querySelector<HTMLElement>('[data-solucoes-anuncio]');
  const leitura = section.querySelector<HTMLElement>('[data-frente-panels]');
  if (!stage || panels.length !== servicos.length || buttons.length !== servicos.length) return null;

  let active = 0;
  let mode: Modo = reduced ? 'estatico' : 'pilha';
  let carousel: WarpCarousel | null = null;
  let disposed = false;
  let navigate: ((i: number) => void) | null = null;
  let offWarp = () => {};
  const listeners: ((i: number, o: Origem) => void)[] = [];
  panels.forEach((p, i) => i !== active && p.setAttribute('inert', ''));

  /* ── Fila de sincronia com o carrossel ─────────────────────────────── */
  let want = 0;
  let safeAt = 0;
  let pumpTimer = 0;
  // Fora da tela (ou com a aba oculta) o motor congela o giro e, na volta, continua de onde parou: o tempo que faltava
  // para o ponto seguro também congela. Só se troca com o carrossel à vista.
  let onScreen = false;
  let intersects = false;
  let restante = 0;
  const syncVisible = () => {
    const vis = intersects && !document.hidden;
    if (vis === onScreen) return;
    onScreen = vis;
    const now = performance.now();
    if (!vis) {
      restante = Math.max(0, safeAt - now);
      return;
    }
    safeAt = now + restante + 150;
    window.clearTimeout(pumpTimer);
    pumpTimer = window.setTimeout(pump, safeAt - now + 16);
  };
  const ioStage = new IntersectionObserver((entries) => {
    intersects = entries[entries.length - 1]!.isIntersecting;
    syncVisible();
  });
  document.addEventListener('visibilitychange', syncVisible);
  ioStage.observe(stage);
  // Troca em andamento: segura toque e setas na captura (o motor ouve no elemento interno).
  const guard = (e: Event) => {
    if (performance.now() >= safeAt) return;
    if (e instanceof KeyboardEvent && e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.stopPropagation();
    if (e instanceof KeyboardEvent) e.preventDefault();
  };
  stage.addEventListener('pointerdown', guard, true);
  /**
   * Rolar a página com o dedo sobre o carrossel: o navegador assume o gesto e manda um pointercancel em (0, 0), que o
   * motor lê como um arrasto até a borda e troca de frente. Aqui o cancelamento chega a ele na posição em que o dedo
   * tocou: arrasto nulo, nada muda (Ajuste 5.5.3; o motor não é alterado).
   */
  let toque = { x: 0, y: 0 };
  const onTouchDown = (e: PointerEvent) => (toque = { x: e.clientX, y: e.clientY });
  const onCancel = (e: PointerEvent) => {
    if (!e.isTrusted) return;
    e.stopPropagation();
    const r = stage.getBoundingClientRect();
    const init = { bubbles: true, pointerId: e.pointerId, pointerType: e.pointerType, isPrimary: e.isPrimary, clientX: toque.x, clientY: toque.y };
    e.target?.dispatchEvent(new PointerEvent('pointermove', init));
    e.target?.dispatchEvent(new PointerEvent('pointercancel', { ...init, clientX: r.left + r.width / 2 })); // no centro: não é clique num vizinho
  };
  stage.addEventListener('pointerdown', onTouchDown, true);
  stage.addEventListener('pointercancel', onCancel, true);
  stage.addEventListener('keydown', guard, true);
  const pump = () => {
    pumpTimer = 0;
    if (!carousel || disposed || !onScreen) return;
    const now = performance.now();
    if (now < safeAt) {
      pumpTimer = window.setTimeout(pump, safeAt - now + 16);
      return;
    }
    const cur = carousel.index;
    if (cur === want) return;
    const d = Math.abs(want - cur);
    const steps = Math.min(d, servicos.length - d);
    carousel.setIndex(want);
    safeAt = now + (steps > 1 ? SAFE_MS.two : SAFE_MS.one);
    // se o destino mudar durante a espera, o próximo pump leva o carrossel até lá
    pumpTimer = window.setTimeout(pump, safeAt - now + 16);
  };
  const syncCarousel = (i: number) => {
    want = i;
    if (!pumpTimer) pump();
  };

  /* ── Partes do texto (o pin controla pela rolagem; a pilha revela por tempo) ─ */
  const partsOf = (p: HTMLElement) => Array.from(p.querySelectorAll<HTMLElement>('[data-parte="0"], [data-parte="1"], .frente__rotulo, [data-item], [data-parte="3"]'));
  const reveal = (p: HTMLElement) => {
    if (reduced || mode !== 'pilha') return;
    const parts = partsOf(p);
    gsap.killTweensOf(parts);
    // só transform e opacity (nada de filter)
    gsap.fromTo(parts, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.45, stagger: 0.06, ease: motion.ease.out, clearProps: 'transform,opacity,visibility' });
  };

  function show(index: number, origem: Origem = 'api'): void {
    if (index === active || index < 0 || index >= panels.length) return;
    const prev = panels[active]!;
    const next = panels[index]!;
    active = index;
    const s = servicos[index]!;
    buttons.forEach((b, i) => b.setAttribute('aria-current', String(i === index)));
    section.style.setProperty('--acento', s.acento);
    section.style.setProperty('--tom', s.tom);
    if (anuncio) anuncio.textContent = `${s.nome}: ${s.linhaCurta}`;
    prev.classList.remove('is-active');
    prev.setAttribute('inert', '');
    next.classList.add('is-active');
    next.removeAttribute('inert');
    if (origem !== 'carrossel') syncCarousel(index);
    reveal(next);
    listeners.forEach((cb) => cb(index, origem));
  }

  /* ── Índice: botões com aria-current; setas, Home e End ─────────────── */
  const go = (i: number) => {
    if (mode === 'pin' && navigate) navigate(i);
    else show(i, 'indice');
  };
  const onClick = (e: Event) => go(buttons.indexOf(e.currentTarget as HTMLButtonElement));
  const onKey = (e: KeyboardEvent) => {
    const i = buttons.indexOf(e.currentTarget as HTMLButtonElement);
    const n =
      e.key === 'ArrowRight' || e.key === 'ArrowDown' ? (i + 1) % buttons.length
      : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? (i - 1 + buttons.length) % buttons.length
      : e.key === 'Home' ? 0
      : e.key === 'End' ? buttons.length - 1
      : -1;
    if (n < 0) return;
    e.preventDefault();
    buttons[n]!.focus();
    go(n);
  };
  buttons.forEach((b) => {
    b.addEventListener('click', onClick);
    b.addEventListener('keydown', onKey);
  });

  // Prefetch da experiência CoreMedia só quando o link recebe foco ou o mouse chega a ele.
  const exp = section.querySelector<HTMLAnchorElement>('[data-prefetch]');
  let prefetched = false;
  const prefetch = () => {
    if (prefetched || !exp) return;
    prefetched = true;
    const link = document.createElement('link');
    link.rel = 'prefetch';
    link.href = exp.href;
    document.head.appendChild(link);
  };
  exp?.addEventListener('pointerenter', prefetch);
  exp?.addEventListener('focus', prefetch);

  // Celular: a frente ativa se revela ao entrar na tela (uma vez).
  const ioReveal = new IntersectionObserver(
    (entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      ioReveal.disconnect();
      reveal(panels[active]!);
    },
    { rootMargin: '0px 0px -15% 0px' },
  );
  if (leitura && !reduced) ioReveal.observe(leitura);

  // O carrossel (e seu WebGL2) só é baixado quando a seção está a menos de uma tela e meia; monta já no tamanho final
  // (ver a neutralização do transform abaixo).
  const io = new IntersectionObserver(
    (entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      void Promise.all([import('./warp-carousel'), import('./cards')]).then(([{ WarpCarousel }, { cardsFrom }]) => {
        if (disposed) return;
        // O motor mede o canvas por getBoundingClientRect (já com transform): com o palco em escala (ato 1 do pin,
        // entrada do celular) o buffer nascia menor que a tela e o refit depois custava ~100 ms de repintura no meio da
        // rolagem. A montagem é síncrona: tira-se o transform dos ancestrais só durante ela (nenhum quadro é pintado).
        const neutros: [HTMLElement, string][] = [];
        for (let el = stage.parentElement; el && el !== section; el = el.parentElement) {
          if (getComputedStyle(el).transform !== 'none') {
            neutros.push([el, el.style.transform]);
            el.style.transform = 'none';
          }
        }
        carousel = WarpCarousel.mount(stage, {
          cards: cardsFrom(servicos),
          defaultIndex: active,
          // Um card por vez; giro automático desligado em todos os modos: a troca vem da rolagem (pin), do swipe,
          // dos controles do carrossel ou do índice — nunca do relógio, para o texto não trocar sozinho.
          step: 1,
          interval: 6,
          autoplay: false,
          background: getComputedStyle(stage).getPropertyValue('--warp-bg').trim() || '#0a0612',
          warp: 1,
          font: FONT,
          ariaLabel: 'Frentes de serviço da GAPCORE',
          className: 'warp-carousel',
          onIndexChange: (i) => {
            // arrasto, clique ou seta no próprio carrossel: espera o spring/giro antes de qualquer setIndex
            safeAt = performance.now() + SAFE_MS.afterUser;
            want = i;
            if (mode === 'pin' && navigate) navigate(i);
            else show(i, 'carrossel');
          },
        });
        // O ResizeObserver do motor faz a observação inicial no quadro seguinte e mede de novo: o transform só volta
        // num observador criado depois do dele (os callbacks rodam na ordem de criação, antes da pintura).
        const wrapEl = stage.querySelector<HTMLElement>('.warp-carousel');
        const restore = () => {
          for (const [el, t] of neutros.splice(0)) el.style.transform = t;
        };
        if (wrapEl && neutros.length) {
          const ro = new ResizeObserver(() => {
            ro.disconnect();
            restore();
          });
          ro.observe(wrapEl);
          window.setTimeout(() => (ro.disconnect(), restore()), 500);
        } else restore();
        want = active;
        stage.classList.add('is-mounted');
        const wrap = stage.querySelector<HTMLElement>('.warp-carousel');
        if (wrap && !reduced) offWarp = registerWarpScene(wrap);
        if (carousel.index !== active) syncCarousel(active);
        if (import.meta.env.DEV) (window as unknown as { __warp: unknown }).__warp = carousel;
      });
    },
    { rootMargin: '150% 0px' },
  );
  io.observe(section);

  return {
    get carousel() {
      return carousel;
    },
    get active() {
      return active;
    },
    show: (i) => show(i, 'api'),
    onChange: (cb) => void listeners.push(cb),
    selectFromScroll: (i) => show(i, 'rolagem'),
    setMode: (m) => {
      mode = m;
    },
    setNavigator: (fn) => {
      navigate = fn;
    },
    destroy: () => {
      disposed = true;
      io.disconnect();
      ioReveal.disconnect();
      ioStage.disconnect();
      document.removeEventListener('visibilitychange', syncVisible);
      stage.removeEventListener('pointerdown', guard, true);
      stage.removeEventListener('pointerdown', onTouchDown, true);
      stage.removeEventListener('pointercancel', onCancel, true);
      stage.removeEventListener('keydown', guard, true);
      window.clearTimeout(pumpTimer);
      offWarp();
      carousel?.destroy();
      buttons.forEach((b) => {
        b.removeEventListener('click', onClick);
        b.removeEventListener('keydown', onKey);
      });
      exp?.removeEventListener('pointerenter', prefetch);
      exp?.removeEventListener('focus', prefetch);
    },
  };
}

/**
 * Durações do pin do desktop, em alturas de tela: ato 1 (entrada, sobre o fim do pin do Hero) + 1 tela por frente
 * (ato 2) + saída (ato 3), que é o trecho em que a Platform já sobe por cima (PLATFORM_LIGHT.desktop.sobre).
 * O ato 1 acaba um pouco antes de o Hero se soltar (HERO_LIGHT.desktop.sobre): nesse ponto o
 * palco já cobre a tela inteira.
 */
export const SOLUCOES_PIN = { entrada: HERO_LIGHT.desktop.sobre - 0.05, passo: 1, saida: PLATFORM_LIGHT.desktop.sobre } as const;

/** Partes do texto de uma frente, com a profundidade de cada uma (data-prof). */
function textParts(article: HTMLElement) {
  const q = (s: string) => article.querySelector<HTMLElement>(s);
  return {
    head: q('[data-parte="0"]'),
    indice: q('.frente__indice'),
    nome: q('.frente__nome'),
    linha: q('[data-parte="1"]'),
    corpo: q('[data-parte="2"]'),
    rotulo: q('.frente__rotulo'),
    itens: Array.from(article.querySelectorAll<HTMLElement>('[data-item]')),
    pe: q('[data-parte="3"]'),
    condicao: q('.frente__condicao'),
    ligacao: q('.frente__ligacao'),
    prof: (el: HTMLElement | null) => Number(el?.dataset.prof ?? 0.3),
  };
}

export function initSolucoesStage(section: HTMLElement, sol: SolucoesHandle | null, { reduced }: { reduced: boolean }): () => void {
  const pin = section.querySelector<HTMLElement>('[data-solucoes-pin]');
  const palco = section.querySelector<HTMLElement>('[data-solucoes-palco]');
  const halo = section.querySelector<HTMLElement>('[data-solucoes-halo]');
  const horizonte = section.querySelector<HTMLElement>('[data-solucoes-horizonte]');
  const leitura = section.querySelector<HTMLElement>('[data-frente-panels]');
  const indice = section.querySelector<HTMLElement>('[data-solucoes-indice]');
  const saida = section.querySelector<HTMLElement>('[data-solucoes-saida]');
  const articles = Array.from(section.querySelectorAll<HTMLElement>('[data-frente]'));
  const barras = Array.from(section.querySelectorAll<HTMLElement>('[data-barra]'));
  if (!sol || !pin || !palco || !halo || !horizonte || !leitura || !indice || !saida || reduced || !document.documentElement.classList.contains('motion'))
    return () => {};
  const N = servicos.length;
  const { entrada: A1, passo: S, saida: A3 } = SOLUCOES_PIN;
  const stage = palco.querySelector<HTMLElement>('[data-warp-stage]');
  /**
   * O motor dimensiona o canvas por getBoundingClientRect (tamanho já transformado) e só refaz isso quando o
   * ResizeObserver acusa mudança de layout. Montado com o palco em escala (ato 1, ou a entrada do celular), o buffer
   * ficava menor que a tela e era ampliado no ato 2 (medido a 1440: 1034×707 para 1440×900). Com o palco em escala 1,
   * se o buffer não confere, uma mudança de 0,05 px no padding (desfeita no quadro seguinte) faz o ResizeObserver
   * disparar e o motor remede no tamanho real. Sem tocar no motor (Ajuste 5.5.1).
   */
  const refit = () => {
    const c = stage?.querySelector('canvas');
    if (!stage || !c || stage.style.paddingRight) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = c.getBoundingClientRect();
    if (Math.abs(c.width - Math.round(r.width * dpr)) < 3 && Math.abs(c.height - Math.round(r.height * dpr)) < 3) return;
    stage.style.paddingRight = '0.05px';
    requestAnimationFrame(() => requestAnimationFrame(() => (stage.style.paddingRight = '')));
  };
  const total = A1 + N * S + A3;
  const mm = gsap.matchMedia();

  // Quanto a seção sobe por cima do Hero fixo (sem o pin do Hero não há sobreposição).
  const sobrepor = (telas: number) => {
    if (!document.documentElement.classList.contains('has-hero-light')) return () => {};
    section.style.setProperty('--sobre', String(1 + telas));
    section.classList.add('is-sobre');
    return () => {
      section.classList.remove('is-sobre');
      section.style.removeProperty('--sobre');
    };
  };

  /* ── Desktop: a sequência presa em três atos ───────────────────────── */
  mm.add('(min-width: 1024px)', () => {
    sol.setMode('pin');
    section.classList.add('is-pin');
    const offSobre = sobrepor(HERO_LIGHT.desktop.sobre);
    const vh = () => window.innerHeight;
    const fim = A1 + N * S;
    let navigating = false;

    /**
     * Estados que dependem só da rolagem (não do scrub):
     *  - is-oculta: antes do pin, a seção ainda sobe pelo fluxo por trás da cena; não aparece nem recebe cliques.
     *  - is-cheia: o palco cobre a tela. O fundo da seção fica opaco e o texto passa a aceitar cliques; antes disso o
     *    Hero (luz e título) aparece por trás.
     *  - is-dissolvendo: o palco não está em tela cheia (atos 1 e 3) e a máscara dissolve as bordas dele.
     */
    const setStates = (self: ScrollTrigger) => {
      section.classList.toggle('is-oculta', self.scroll() < self.start);
      const t = self.progress * total;
      section.classList.toggle('is-cheia', t >= A1);
      section.classList.toggle('is-dissolvendo', t < A1 || t > fim);
    };

    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: pin,
        start: 'top top',
        end: () => `+=${total * vh()}`,
        pin: true,
        scrub: true,
        invalidateOnRefresh: true,
        onRefresh: setStates,
        onToggle: setStates,
        onUpdate: (self) => {
          setStates(self);
          const t = self.progress * total;
          const u = Math.max(0, t - A1) / S;
          const i = Math.min(N - 1, Math.floor(u));
          if (t >= A1 && t < A1 + N * S) refit();
          if (!navigating) sol.selectFromScroll(i);
          const local = Math.min(1, u - i);
          barras.forEach((b, j) => (b.style.transform = `scaleX(${t < A1 ? 0 : j < i ? 1 : j > i ? 0 : local})`));
        },
      },
    });
    const trigger = tl.scrollTrigger ?? null;

    /*
     * Ato 1: os planos sobem em velocidades diferentes, sobre a luz e o título do Hero (que são os mais lentos).
     * O palco é o plano mais próximo: aparece enquanto o título se forma, quase para enquanto se lê a linha de apoio e
     * então passa na frente do título e cresce até a tela inteira. Só enquanto ele cresce a máscara (--dissolve)
     * dissolve as bordas dele na luz.
     */
    const a = 0.24 * A1;
    const b = 0.5 * A1;
    tl.fromTo(palco, { y: () => vh() }, { y: () => vh() * 0.66, duration: a, ease: 'sine.out' }, 0)
      .to(palco, { y: () => vh() * 0.54, duration: b - a }, a)
      .to(palco, { y: 0, duration: A1 - b, ease: 'sine.inOut' }, b)
      .fromTo(palco, { rotateX: 18, scale: 0.76 }, { rotateX: 0, scale: 1, duration: A1 }, 0)
      .fromTo(palco, { '--dissolve': 1 }, { '--dissolve': 0, duration: A1 - b, ease: 'power1.in' }, b)
      .fromTo(horizonte, { y: () => vh() * 0.5 }, { y: () => vh() * -0.1, duration: A1 }, 0)
      .fromTo(horizonte, { opacity: 0 }, { opacity: 1, duration: a }, 0)
      .fromTo(halo, { opacity: 0 }, { opacity: 1, duration: b }, 0)
      .fromTo(leitura, { '--leitura-veu': 0 }, { '--leitura-veu': 1, duration: 0.25 }, A1 - 0.25)
      // só opacity: escondido por visibility no meio de um refresh, o botão focado não receberia o foco de volta
      // (fora do ato 2 quem esconde é a classe is-dissolvendo)
      .fromTo(indice, { opacity: 0 }, { opacity: 1, duration: 0.1 }, A1);

    /*
     * Ato 2: uma tela por frente; o texto entra parte por parte e sai antes da próxima. Nome, linha curta e condição
     * entram com Text Blur In (as palavras seguem a rolagem, ida e volta); os itens, um a um.
     */
    const offs: (() => void)[] = [];
    articles.forEach((art, i) => {
      const seg = A1 + i * S;
      const p = textParts(art);
      const rise = (el: HTMLElement | null, at: number, prof: number, dur = 0.12) => {
        if (el) tl.fromTo(el, { y: 26 + prof * 70 }, { y: 0, duration: dur }, seg + at);
      };
      const fade = (el: HTMLElement | null, at: number, dur = 0.1) => {
        if (el) tl.fromTo(el, { autoAlpha: 0 }, { autoAlpha: 1, duration: dur }, seg + at);
      };
      rise(p.head, 0, p.prof(p.head));
      fade(p.indice, 0);
      offs.push(blurInTimeline(tl, p.nome, seg, 0.12));
      rise(p.linha, 0.05, p.prof(p.linha));
      offs.push(blurInTimeline(tl, p.linha, seg + 0.05, 0.14));
      rise(p.rotulo, 0.12, p.prof(p.corpo), 0.08);
      fade(p.rotulo, 0.12, 0.08);
      const span = 0.22;
      p.itens.forEach((it, k) => {
        const at = 0.14 + (k * span) / Math.max(1, p.itens.length);
        rise(it, at, p.prof(p.corpo), 0.1);
        fade(it, at);
      });
      rise(p.pe, 0.36, p.prof(p.pe), 0.1);
      fade(p.pe, 0.36, 0.04); // o fio acima da condição
      offs.push(blurInTimeline(tl, p.condicao, seg + 0.36, 0.14));
      fade(p.ligacao, 0.42);
      // parallax do próprio texto: cada parte deriva na sua velocidade enquanto se lê
      [p.head, p.linha, p.corpo, p.pe].forEach((el) => {
        if (el) tl.to(el, { y: `-=${Math.round(p.prof(el) * 30)}`, duration: 0.34 }, seg + 0.52);
      });
      tl.fromTo(art, { autoAlpha: 1, y: 0 }, { autoAlpha: 0, y: -48, duration: 0.1, immediateRender: false }, seg + (i < N - 1 ? 0.86 : 0.92));
    });

    /* Ato 3: o carrossel recua devagar, no plano de trás, enquanto a luz da Platform sobe por cima dele (Ajuste 5.5.3). */
    tl.to(palco, { scale: 0.88, rotateX: -5, y: () => vh() * -0.05, '--dissolve': 1, duration: A3 }, fim)
      .to(indice, { opacity: 0, duration: 0.08 }, fim - 0.08)
      .to(leitura, { autoAlpha: 0, duration: 0.2 }, fim)
      .fromTo(saida, { opacity: 0 }, { opacity: 1, duration: A3 * 0.7 }, fim)
      .to(palco, { opacity: 0.25, duration: A3 * 0.35 }, fim + A3 * 0.35);

    // Índice e cliques no carrossel: a rolagem vai até o meio da frente escolhida.
    sol.setNavigator((i) => {
      if (!trigger) return;
      const y = trigger.start + ((A1 + (i + 0.6) * S) / total) * (trigger.end - trigger.start);
      navigating = true;
      sol.show(i);
      const done = () => (navigating = false);
      const lenis = getLenis();
      if (lenis) lenis.scrollTo(y, { duration: 1.1, onComplete: done });
      else {
        window.scrollTo({ top: y, behavior: 'smooth' });
        window.setTimeout(done, 900);
      }
    });
    requestRefresh();
    if (import.meta.env.DEV) (window as unknown as { __solucoesPin: unknown }).__solucoesPin = { trigger, total, A1, S, A3 };

    return () => {
      sol.setNavigator(null);
      tl.scrollTrigger?.kill();
      tl.kill();
      offs.forEach((f) => f());
      offSobre();
      section.classList.remove('is-pin', 'is-oculta', 'is-cheia', 'is-dissolvendo');
      const all = articles.flatMap((art) => [art, ...art.querySelectorAll<HTMLElement>('[data-parte], .frente__indice, .frente__rotulo, .frente__ligacao, [data-item]')]);
      gsap.set([palco, halo, horizonte, leitura, indice, saida, ...all], { clearProps: 'all' });
      barras.forEach((x) => (x.style.transform = ''));
      sol.setMode('pilha');
    };
  });

  /* ── Celular e tablet: sem pin próprio. A seção sobe em fluxo normal por cima do título, com o Hero ainda fixo ─ */
  mm.add('(max-width: 1023px)', () => {
    sol.setMode('pilha');
    const offSobre = sobrepor(0);
    const tween = gsap.fromTo(
      palco,
      { scale: 0.86, rotateX: 8, transformPerspective: 900 },
      { scale: 1, rotateX: 0, ease: 'none', scrollTrigger: { trigger: palco, start: 'top bottom', end: 'top 20%', scrub: true, onLeave: refit } },
    );
    requestRefresh();
    return () => {
      tween.scrollTrigger?.kill();
      tween.kill();
      offSobre();
      gsap.set(palco, { clearProps: 'all' });
    };
  });
  return () => mm.revert();
}
