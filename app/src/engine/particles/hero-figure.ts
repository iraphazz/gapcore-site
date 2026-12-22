/**
 * Figura do Hero: escolhe o nível, monta o canvas sobre o poster, liga os estados à página
 * e adapta a qualidade enquanto roda. Carregado sob demanda, depois do primeiro desenho.
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createGapcoreFigure, GAPCORE_VIOLET, type GapcoreFigure } from './gapcore-figure';
import { figureBox } from './framing';
import { detectCapabilities, type Capabilities } from '../device/capabilities';
import { initialQuality, LEVELS, QualityGovernor, type Choice, type Level, type Quality } from './quality';
import { FigureDirector } from './states';

import { HERO_LIGHT_EVENT, type HeroLightDetail } from '../light/events';

gsap.registerPlugin(ScrollTrigger);

interface Layer {
  canvas: HTMLCanvasElement;
  fig: GapcoreFigure;
  q: Quality;
}

export interface HeroFigureHandle {
  choice: Choice;
  director: FigureDirector;
  caps: Capabilities;
  governor: QualityGovernor | null;
  current(): { q: Quality; stats: ReturnType<GapcoreFigure['stats']> } | null;
  destroy(): void;
}

const FADE_MS = 300;
const SETTLE_WAIT_MS = 2500;

/** Só em desenvolvimento: ?figura=B1|B2|B3|static força o nível, para validar. */
function forcedChoice(): Choice | null {
  if (!import.meta.env.DEV) return null;
  const v = new URLSearchParams(location.search).get('figura');
  if (v === 'static') return 'static';
  if (v === 'B1' || v === 'B2' || v === 'B3') return { level: v as Level, dpr: LEVELS[v as Level].dprMax };
  return null;
}

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export function startHeroFigure(stage: HTMLElement): HeroFigureHandle {
  const caps = detectCapabilities();
  const choice = forcedChoice() ?? initialQuality(caps);
  const director = new FigureDirector();
  const cleanups: (() => void)[] = [];
  let layer: Layer | null = null;
  const log = import.meta.env.DEV ? (m: string, d?: unknown) => console.info('[figura]', m, d ?? '') : undefined;

  const handle: HeroFigureHandle = {
    choice,
    director,
    caps,
    governor: null,
    current: () => (layer ? { q: layer.q, stats: layer.fig.stats() } : null),
    destroy: () => cleanups.splice(0).forEach((fn) => fn()),
  };
  stage.dataset.figure = choice === 'static' ? 'static' : choice.level;
  log?.('escolha', { choice, gpu: caps.gpu, memoria: caps.deviceMemory, nucleos: caps.cores });
  if (choice === 'static') return handle;

  let visible = true;
  let losses = 0;

  const layout = (target: Layer) => {
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    if (!w || !h) return;
    const b = figureBox(w, h);
    target.fig.setFrame(w, h, b.cx, b.cy, b.unit);
  };

  const build = (q: Quality): Layer | null => {
    const canvas = document.createElement('canvas');
    canvas.className = 'hero__canvas';
    canvas.setAttribute('aria-hidden', 'true');
    stage.appendChild(canvas);
    const fig = createGapcoreFigure(canvas, {
      surface: LEVELS[q.level].surface,
      eyes: 0,
      rings: 0,
      dprMax: q.dpr,
      tint: GAPCORE_VIOLET,
      tintAmount: 1,
      settle: true,
      autoGaze: caps.coarse,
      reduced: false,
      onContextLost: () => onLost(created),
    });
    if (!fig) {
      canvas.remove();
      return null;
    }
    const created: Layer = { canvas, fig, q };
    layout(created);
    return created;
  };

  const retire = (old: Layer) => {
    old.canvas.classList.remove('is-live');
    setTimeout(() => {
      old.fig.destroy();
      old.canvas.remove();
    }, FADE_MS + 50);
  };

  const onLost = (lost: Layer) => {
    if (lost !== layer) return;
    layer = null;
    director.attach(null);
    stage.classList.remove('is-live'); // o poster volta
    retire(lost);
    if (++losses > 1) {
      stage.dataset.figure = 'static';
      return;
    }
    setTimeout(() => {
      const again = build(lost.q);
      if (again) show(again);
    }, 1000);
  };

  const show = (next: Layer) => {
    layer = next;
    director.attach(next.fig);
    requestAnimationFrame(() => {
      next.canvas.classList.add('is-live');
      stage.classList.add('is-live');
    });
  };

  /** Troca de nível: a nova figura assenta escondida e entra com um fade curto. */
  const rebuild = async (q: Quality): Promise<boolean> => {
    const old = layer;
    if (!old || !visible || document.hidden || director.busy || !old.fig.stats().settled) return false;
    const next = build(q);
    if (!next) return false;
    const t0 = performance.now();
    while (!next.fig.stats().settled && performance.now() - t0 < SETTLE_WAIT_MS) await wait(100);
    layer = next;
    director.attach(next.fig);
    next.canvas.classList.add('is-live');
    retire(old);
    return true;
  };

  const first = build(choice);
  if (!first) {
    stage.dataset.figure = 'static';
    return handle;
  }
  show(first);

  /* Adaptação dinâmica */
  const governor = new QualityGovernor(choice, { apply: (q) => rebuild(q), log });
  handle.governor = governor;
  let raf = 0;
  let last = 0;
  /** A figura já saiu na transição de luz (Hero → Soluções): motor e amostragem parados. */
  let lightOff = false;
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    const settled = layer?.fig.stats().settled ?? false;
    if (last && settled) governor.sample(now - last, now);
    last = now;
  };
  const run = () => {
    if (!raf && visible && !lightOff && !document.hidden) {
      last = 0;
      raf = requestAnimationFrame(loop);
    }
  };
  const halt = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    governor.invalidate();
  };

  const io = new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? false;
    if (visible) run();
    else halt();
  });
  io.observe(stage);

  const onVisibility = () => (document.hidden ? halt() : (governor.invalidate(), run()));
  document.addEventListener('visibilitychange', onVisibility);

  const ro = new ResizeObserver(() => {
    if (layer) layout(layer);
    governor.invalidate();
  });
  ro.observe(stage);

  /* Cabeça segue o cursor (mouse); no toque o olhar é autônomo (autoGaze). */
  const onMove = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    layer?.fig.setPointer(e.clientX, e.clientY, true);
  };
  const onOut = (e: MouseEvent) => {
    if (!e.relatedTarget) layer?.fig.setPointer(0, 0, false);
  };
  if (!caps.coarse) {
    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('mouseout', onOut);
  }

  /* Estados ligados à página */
  // Com a transição fixa (engine/light/hero-transition.ts) o progresso vem do evento da luz:
  // a figura pensa enquanto a luz sobe e para por completo quando já saiu de cena.
  const onLight = (e: Event) => {
    const { p, figureOff } = (e as CustomEvent<HeroLightDetail>).detail;
    director.setBase(p > 0.04 ? 'thinking' : 'idle');
    if (figureOff === lightOff) return;
    lightOff = figureOff;
    // display:none tira o canvas da tela; o observador do próprio motor então o pausa.
    stage.classList.toggle('is-off', figureOff);
    if (figureOff) halt();
    else (governor.invalidate(), run());
  };
  const pinned = !!document.querySelector('[data-hero-pin]') && document.documentElement.classList.contains('has-hero-light');
  window.addEventListener(HERO_LIGHT_EVENT, onLight);
  const hero = stage.closest('section');
  const st = hero && !pinned
    ? ScrollTrigger.create({
        trigger: hero,
        start: 'top top',
        end: 'bottom top',
        onUpdate: (self) => director.setBase(self.progress > 0.12 ? 'thinking' : 'idle'),
        onLeaveBack: () => director.setBase('idle'),
      })
    : null;

  const listenEls = Array.from(document.querySelectorAll<HTMLElement>('[data-figure-listen]'));
  const listenOff: (() => void)[] = listenEls.map((el, i) => {
    const id = `cta-${i}`;
    const on = () => director.listen(id, true);
    const off = () => director.listen(id, false);
    el.addEventListener('pointerenter', on);
    el.addEventListener('pointerleave', off);
    el.addEventListener('focus', on);
    el.addEventListener('blur', off);
    return () => {
      el.removeEventListener('pointerenter', on);
      el.removeEventListener('pointerleave', off);
      el.removeEventListener('focus', on);
      el.removeEventListener('blur', off);
    };
  });
  const onFocusIn = (e: FocusEvent) => {
    if ((e.target as HTMLElement | null)?.closest('[data-figure-listen-focus]')) director.listen('form', true);
  };
  const onFocusOut = (e: FocusEvent) => {
    if ((e.target as HTMLElement | null)?.closest('[data-figure-listen-focus]')) director.listen('form', false);
  };
  document.addEventListener('focusin', onFocusIn);
  document.addEventListener('focusout', onFocusOut);

  const onClick = (e: MouseEvent) => {
    if ((e.target as HTMLElement | null)?.closest('[data-cta="whatsapp"]')) director.pulse();
  };
  document.addEventListener('click', onClick);

  cleanups.push(() => {
    halt();
    io.disconnect();
    ro.disconnect();
    st?.kill();
    window.removeEventListener(HERO_LIGHT_EVENT, onLight);
    listenOff.forEach((fn) => fn());
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pointermove', onMove);
    document.removeEventListener('mouseout', onOut);
    document.removeEventListener('focusin', onFocusIn);
    document.removeEventListener('focusout', onFocusOut);
    document.removeEventListener('click', onClick);
    if (layer) {
      layer.fig.destroy();
      layer.canvas.remove();
      layer = null;
    }
  });

  return handle;
}
