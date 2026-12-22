/**
 * Soluções imersiva (Ajuste 5.5.1). Este arquivo é o ADAPTADOR do Warp Carousel: warp-carousel.ts e cards.ts não
 * mudam; daqui só se usa a API pública (mount, index, setIndex, setAutoplay, onIndexChange, destroy).
 *
 *  - initSolucoes: estado da frente ativa, índice acessível (lista de botões com aria-current), anúncio aria-live,
 *    tom do Campo de Luz, nome gigante com convergência, montagem tardia do carrossel e a FILA DE SINCRONIA.
 *  - initSolucoesStage: a sequência presa do desktop em três atos (entrada, carrossel em tela cheia, saída) e a
 *    composição empilhada do celular.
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
import { createConverge, type Converge } from '../motion/converge-text';
import { createDepthLayers, type DepthLayers } from '../motion/parallax-layers';
import { registerWarpScene } from '../gl/adapters/warp';
import { requestRefresh } from '../motion/refresh';

gsap.registerPlugin(ScrollTrigger);

const FONT = '"Inter Variable", "Inter", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
/** O mesmo nome do evento exportado por components/react/LightField.tsx (sem importar React no boot). */
const LIGHT_FIELD_EVENT = 'gapcore:light-field';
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

const lightField = (detail: { tint?: string; active?: boolean }) =>
  window.dispatchEvent(new CustomEvent(LIGHT_FIELD_EVENT, { detail: { channel: 'solucoes', ...detail } }));

export function initSolucoes(section: HTMLElement, { reduced }: { reduced: boolean }): SolucoesHandle | null {
  const stage = section.querySelector<HTMLElement>('[data-warp-stage]');
  const panels = Array.from(section.querySelectorAll<HTMLElement>('[data-frente]'));
  const buttons = Array.from(section.querySelectorAll<HTMLButtonElement>('[data-ir]'));
  const anuncio = section.querySelector<HTMLElement>('[data-solucoes-anuncio]');
  const leitura = section.querySelector<HTMLElement>('[data-frente-panels]');
  const gigante = section.querySelector<HTMLElement>('[data-nome-gigante]');
  if (!stage || panels.length !== servicos.length || buttons.length !== servicos.length) return null;

  let active = 0;
  let mode: Modo = reduced ? 'estatico' : 'pilha';
  let carousel: WarpCarousel | null = null;
  let disposed = false;
  let converge: Converge | null = null;
  let navigate: ((i: number) => void) | null = null;
  let offWarp = () => {};
  const listeners: ((i: number, o: Origem) => void)[] = [];
  panels.forEach((p, i) => i !== active && p.setAttribute('inert', ''));

  /* ── Fila de sincronia com o carrossel ─────────────────────────────── */
  let want = 0;
  let safeAt = 0;
  let pumpTimer = 0;
  // Fora da tela o motor pausa os quadros e P não anda: a espera por tempo deixaria de valer. Só se troca com o
  // carrossel à vista; ao voltar, espera os quadros recomeçarem (o giro pendente termina de uma vez).
  let onScreen = false;
  const ioStage = new IntersectionObserver((entries) => {
    const vis = entries.some((e) => e.isIntersecting);
    if (vis && !onScreen) {
      safeAt = Math.max(safeAt, performance.now() + 150);
      if (!pumpTimer) pumpTimer = window.setTimeout(pump, 166);
    }
    onScreen = vis;
  });
  ioStage.observe(stage);
  // Troca em andamento: segura toque e setas na captura (o motor ouve no elemento interno).
  const guard = (e: Event) => {
    if (performance.now() >= safeAt) return;
    if (e instanceof KeyboardEvent && e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.stopPropagation();
    if (e instanceof KeyboardEvent) e.preventDefault();
  };
  stage.addEventListener('pointerdown', guard, true);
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

  /** Nome gigante: troca o texto e as letras convergem (com movimento); estático no modo reduzido. */
  const swapGigante = (index: number) => {
    if (!gigante) return;
    const nome = servicos[index]!.nome;
    converge?.revert();
    converge = null;
    gigante.textContent = nome;
    gigante.style.setProperty('--len', String(nome.length));
    if (reduced) return;
    converge = createConverge(gigante, { spreadEm: 0.3, rotate: 30 });
    converge.tween({ defaults: { duration: 1.1, ease: motion.ease.out } });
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
    lightField({ tint: s.tom });
    swapGigante(index);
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
      if (m !== 'pin') lightField({ active: true });
    },
    setNavigator: (fn) => {
      navigate = fn;
    },
    destroy: () => {
      disposed = true;
      io.disconnect();
      ioReveal.disconnect();
      ioStage.disconnect();
      stage.removeEventListener('pointerdown', guard, true);
      stage.removeEventListener('keydown', guard, true);
      window.clearTimeout(pumpTimer);
      offWarp();
      converge?.revert();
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
 * Durações do pin do desktop, em alturas de tela: ato 1 (entrada) + 1 tela por frente (ato 2) + saída (ato 3).
 * Total 1,4 + 4 × 1 + 0,6 = 6 telas.
 */
export const SOLUCOES_PIN = { entrada: 1.4, passo: 1, saida: 0.6 } as const;

/** Partes do texto de uma frente, com a profundidade de cada uma (data-prof). */
function textParts(article: HTMLElement) {
  const q = (s: string) => article.querySelector<HTMLElement>(s);
  return {
    head: q('[data-parte="0"]'),
    linha: q('[data-parte="1"]'),
    corpo: q('[data-parte="2"]'),
    rotulo: q('.frente__rotulo'),
    itens: Array.from(article.querySelectorAll<HTMLElement>('[data-item]')),
    pe: q('[data-parte="3"]'),
    prof: (el: HTMLElement | null) => Number(el?.dataset.prof ?? 0.3),
  };
}

export function initSolucoesStage(section: HTMLElement, sol: SolucoesHandle | null, { reduced }: { reduced: boolean }): () => void {
  const pin = section.querySelector<HTMLElement>('[data-solucoes-pin]');
  const palco = section.querySelector<HTMLElement>('[data-solucoes-palco]');
  const cena = section.querySelector<HTMLElement>('[data-depth-layers]');
  const tituloBox = section.querySelector<HTMLElement>('[data-solucoes-titulo-box]');
  const tituloH = section.querySelector<HTMLElement>('[data-solucoes-titulo-h]');
  const leitura = section.querySelector<HTMLElement>('[data-frente-panels]');
  const indice = section.querySelector<HTMLElement>('[data-solucoes-indice]');
  const saida = section.querySelector<HTMLElement>('[data-solucoes-saida]');
  const giganteLayer = section.querySelector<HTMLElement>('.solucoes__camada--gigante');
  const plano = section.querySelector<HTMLElement>('.solucoes__plano');
  const articles = Array.from(section.querySelectorAll<HTMLElement>('[data-frente]'));
  const barras = Array.from(section.querySelectorAll<HTMLElement>('[data-barra]'));
  if (!sol || !pin || !palco || !cena || !leitura || !indice || !saida || !giganteLayer || reduced || !document.documentElement.classList.contains('motion'))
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

  /* ── Desktop: a sequência presa em três atos ───────────────────────── */
  mm.add('(min-width: 1024px)', () => {
    sol.setMode('pin');
    section.classList.add('is-pin');
    // Sobreposição ao último quadro do Hero: a seção começa exatamente onde o pin do Hero termina e fica invisível até
    // lá; o primeiro quadro do ato 1 (o título no mesmo lugar, sobre a mesma cor) é igual ao último do Hero.
    const sobre = document.documentElement.classList.contains('has-hero-light');
    if (sobre) section.classList.add('is-sobre', 'is-oculta');
    const heroH2 = document.getElementById('solucoes-title');

    const depth: DepthLayers = createDepthLayers(cena, { drive: 'external', amount: -120 });
    const vh = () => window.innerHeight;
    const S0 = 0.56; // escala do palco ao fim da rotação (o "card" do Container Scroll), antes de crescer
    let navigating = false;
    let lfActive = true;

    const setVisible = (on: boolean) => section.classList.toggle('is-oculta', sobre && !on);
    /** Alinha o título do ato 1 à chamada do Hero (mesmo lugar na tela no quadro da troca). */
    const alignTitle = () => {
      if (!heroH2 || !tituloH || !tituloBox) return;
      tituloBox.style.translate = '';
      const a = heroH2.getBoundingClientRect();
      const b = tituloH.getBoundingClientRect();
      if (a.height && b.height) tituloBox.style.translate = `0 ${Math.round(a.top - b.top)}px`;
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
        onRefresh: (self) => setVisible(self.scroll() >= self.start - 1),
        onToggle: (self) => {
          setVisible(self.scroll() >= self.start - 1);
          if (self.isActive && self.direction > 0 && self.progress < 0.02) alignTitle();
        },
        onUpdate: (self) => {
          setVisible(self.scroll() >= self.start - 1);
          const t = self.progress * total;
          // Campo de Luz só no ato 1 (no ato 2 o carrossel cobre a tela: ele cede a vaga no gl-budget)
          const lf = t < A1 * 0.97;
          if (lf !== lfActive) {
            lfActive = lf;
            lightField({ active: lf });
          }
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

    /* Ato 1: entrada (Container Scroll + parallax) */
    const proxy = { a: 0 };
    tl.to(proxy, { a: 1, duration: A1, onUpdate: () => depth.setProgress(proxy.a) }, 0);
    tl.fromTo(
      palco,
      { y: () => vh(), scale: S0 * 1.05, rotateX: 20, borderRadius: 40 },
      { y: () => vh() * 0.2, scale: S0, rotateX: 0, borderRadius: 40, duration: 0.55 * A1 },
      0,
    ).to(palco, { y: 0, scale: 1, borderRadius: 0, duration: 0.45 * A1 }, 0.55 * A1);
    // O primeiro quadro precisa ser igual ao último do Hero (título sobre a cor lisa): a luz e os planos acendem aqui.
    const fundoLayers = Array.from(cena.querySelectorAll<HTMLElement>('[data-depth]')).filter((l) => l !== cena.querySelector('[data-solucoes-titulo]'));
    tl.fromTo(fundoLayers, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3 * A1 }, 0);
    if (tituloBox) tl.to(tituloBox, { autoAlpha: 0, duration: 0.3 * A1 }, 0.18 * A1);
    tl.fromTo(leitura, { '--leitura-veu': 0 }, { '--leitura-veu': 1, duration: 0.25 }, A1 - 0.25);
    tl.fromTo(indice, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2 }, A1 - 0.2);

    /* Ato 2: uma tela por frente; o texto entra parte por parte e sai antes da próxima */
    articles.forEach((art, i) => {
      const seg = A1 + i * S;
      const p = textParts(art);
      const enter = (el: HTMLElement | null, at: number, prof: number, dur = 0.12) => {
        if (el) tl.fromTo(el, { autoAlpha: 0, y: 26 + prof * 70 }, { autoAlpha: 1, y: 0, duration: dur }, seg + at);
      };
      enter(p.head, 0, p.prof(p.head));
      enter(p.linha, 0.06, p.prof(p.linha));
      enter(p.rotulo, 0.12, p.prof(p.corpo), 0.08);
      const span = 0.24;
      p.itens.forEach((it, k) => enter(it, 0.14 + (k * span) / Math.max(1, p.itens.length), p.prof(p.corpo), 0.1));
      enter(p.pe, 0.4, p.prof(p.pe), 0.1);
      // parallax do próprio texto: cada parte deriva na sua velocidade enquanto se lê
      [p.head, p.linha, p.corpo, p.pe].forEach((el) => {
        if (el) tl.to(el, { y: `-=${Math.round(p.prof(el) * 44)}`, duration: 0.34 }, seg + 0.52);
      });
      if (i < N - 1) tl.fromTo(art, { autoAlpha: 1, y: 0 }, { autoAlpha: 0, y: -48, duration: 0.1, immediateRender: false }, seg + 0.86);
    });

    /* Ato 3: o carrossel recua e escurece; o pin solta para a Platform */
    const fim = A1 + N * S;
    tl.to(palco, { scale: 0.92, rotateX: -8, duration: A3 * 0.9 }, fim)
      .to([leitura, indice, giganteLayer], { autoAlpha: 0, duration: A3 * 0.5 }, fim)
      .fromTo(saida, { opacity: 0 }, { opacity: 1, duration: A3 * 0.9 }, fim)
      .to({}, { duration: A3 * 0.1 }, fim + A3 * 0.9);

    // Índice e cliques no carrossel: a rolagem vai até o meio da frente escolhida.
    sol.setNavigator((i) => {
      if (!trigger) return;
      const y = trigger.start + ((A1 + (i + 0.55) * S) / total) * (trigger.end - trigger.start);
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
      depth.destroy();
      section.classList.remove('is-pin', 'is-sobre', 'is-oculta');
      const all = articles.flatMap((a) => [a, ...a.querySelectorAll<HTMLElement>('[data-parte], .frente__rotulo, [data-item]')]);
      gsap.set([palco, leitura, indice, saida, giganteLayer, ...fundoLayers, ...all], { clearProps: 'all' });
      if (tituloBox) {
        gsap.set(tituloBox, { clearProps: 'all' });
        tituloBox.style.translate = '';
      }
      barras.forEach((b) => (b.style.transform = ''));
      sol.setMode('pilha');
    };
  });

  /* ── Celular e tablet: empilhado, sem pin; entrada simples e no máximo 2 camadas ─ */
  mm.add('(max-width: 1023px)', () => {
    sol.setMode('pilha');
    const tweens = [
      gsap.fromTo(
        palco,
        { y: 60, scale: 0.9, rotateX: 8, transformPerspective: 900 },
        {
          y: 0,
          scale: 1,
          rotateX: 0,
          ease: 'none',
          scrollTrigger: { trigger: palco, start: 'top bottom', end: 'top 30%', scrub: true, onLeave: refit },
        },
      ),
      ...(plano ? [gsap.fromTo(plano, { yPercent: 0 }, { yPercent: -30, ease: 'none', scrollTrigger: { trigger: section, start: 'top bottom', end: 'bottom top', scrub: true } })] : []),
      gsap.fromTo(giganteLayer, { y: 40 }, { y: -60, ease: 'none', scrollTrigger: { trigger: section, start: 'top bottom', end: 'bottom top', scrub: true } }),
    ];
    requestRefresh();
    return () => {
      tweens.forEach((t) => {
        t.scrollTrigger?.kill();
        t.kill();
      });
      gsap.set([palco, giganteLayer, ...(plano ? [plano] : [])], { clearProps: 'all' });
    };
  });
  return () => mm.revert();
}
