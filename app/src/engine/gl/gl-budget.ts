import { qualityTier } from './tier';

/**
 * Orçamento de cenas WebGL da página inteira (Fase 5.5, seção 5.5).
 *
 * - Toda cena WebGL se registra aqui, inclusive os motores preservados (Particle Agent, Warp Carousel, luz).
 * - No máximo MAX_HEAVY cenas pesadas animando ao mesmo tempo, contando os motores preservados.
 * - Motores preservados entram por adaptador externo (engine/gl/adapters), sem mudar o código deles:
 *   são "não preemptíveis" e só informam se estão de fato renderizando (modo b: autopausa própria).
 * - Cenas novas (Campo de Luz, Vidro, globo Three.js) sempre cedem: ao ceder mostram o fallback estático.
 * - Só cenas visíveis ou a ~25% da tela renderizam; com a aba oculta, tudo para.
 */

export type Integration = 'a' | 'b' | 'c' | 'd' | 'nova';
export type SceneState = 'ativa' | 'pausada' | 'fallback';

export interface SceneSpec {
  id: string;
  el: HTMLElement;
  /** Maior = mais importante quando há disputa por vaga. */
  priority: number;
  /** Cena pesada (rAF contínuo). Cenas leves (desenho sob demanda) só entram na contabilidade. */
  heavy?: boolean;
  /** false: motor preservado que se pausa sozinho; o orçamento observa e conta, mas não o para. */
  preemptible: boolean;
  integration: Integration;
  /** Pode renderizar (cena preemptível). */
  start?(): void;
  /** Para o rAF (cena preemptível). */
  stop?(): void;
  /** Mostra (true) ou tira (false) o fallback estático equivalente. */
  fallback?(on: boolean): void;
  /** Outra cena está no momento principal (ex.: o Vidro no Contato): reduz a intensidade. */
  duck?(on: boolean): void;
}

export interface SceneHandle {
  /** Cenas não preemptíveis: informam se estão renderizando agora. */
  setRunning(on: boolean): void;
  /** A cena está no momento principal da seção: as outras ativas com duck() reduzem a intensidade. */
  setBusy(on: boolean): void;
  /** Cena nova coberta de propósito (ex.: o Campo de Luz atrás do carrossel em tela cheia): pausa sem fallback. */
  setSuppressed(on: boolean): void;
  readonly state: SceneState;
  unregister(): void;
}

export const MAX_HEAVY = 2;

interface Entry {
  spec: SceneSpec;
  near: boolean;
  running: boolean;
  suppressed: boolean;
  busy: boolean;
  state: SceneState;
  ducked: boolean;
  fallbackOn: boolean;
}

const entries = new Map<string, Entry>();
let io: IntersectionObserver | null = null;
let peak = 0;
let pending = 0;
const history: { t: number; ativas: string[] }[] = [];

function observer(): IntersectionObserver {
  io ??= new IntersectionObserver(
    (list) => {
      for (const e of list) {
        for (const entry of entries.values()) if (entry.spec.el === e.target) entry.near = e.isIntersecting;
      }
      schedule();
    },
    { rootMargin: '25% 0px' },
  );
  return io;
}

function schedule(): void {
  if (pending) return;
  pending = requestAnimationFrame(() => {
    pending = 0;
    evaluate();
  });
}

function setState(e: Entry, state: SceneState): void {
  if (e.state === state) return;
  e.state = state;
  e.spec.el.dataset.gl = state;
}

function setFallback(e: Entry, on: boolean): void {
  if (e.fallbackOn === on) return;
  e.fallbackOn = on;
  e.spec.fallback?.(on);
}

function evaluate(): void {
  const hidden = document.hidden;
  const staticTier = qualityTier() === 'static' || qualityTier() === 'B3';
  const all = Array.from(entries.values());

  // 1. Motores preservados: contam quando renderizam de fato.
  let used = 0;
  for (const e of all) {
    if (e.spec.preemptible) continue;
    const on = e.running && !hidden;
    setState(e, on ? 'ativa' : 'pausada');
    if (on && e.spec.heavy !== false) used++;
  }

  // 2. Cenas novas: ganham as vagas que sobram, por prioridade.
  const fresh = all.filter((e) => e.spec.preemptible).sort((a, b) => b.spec.priority - a.spec.priority);
  for (const e of fresh) {
    const heavy = e.spec.heavy !== false;
    if (staticTier) {
      // B3 / estático: nenhuma cena nova anima; o fallback CSS fica no lugar.
      if (e.state === 'ativa') e.spec.stop?.();
      setFallback(e, true);
      setState(e, 'fallback');
      continue;
    }
    const wants = e.near && !hidden && !e.suppressed;
    const fits = !heavy || used < MAX_HEAVY;
    if (wants && fits) {
      if (heavy) used++;
      setFallback(e, false);
      if (e.state !== 'ativa') e.spec.start?.();
      setState(e, 'ativa');
    } else {
      if (e.state === 'ativa') e.spec.stop?.();
      // Sem vaga mas à vista: fallback estático equivalente, nunca um vazio.
      const showFallback = wants && !fits;
      setFallback(e, showFallback);
      setState(e, showFallback ? 'fallback' : 'pausada');
    }
  }

  // 3. Momento principal (ex.: o Vidro animando): as outras cenas ativas reduzem a intensidade.
  const busy = all.some((e) => e.busy && e.state === 'ativa');
  for (const e of all) {
    const duck = busy && !e.busy && e.state === 'ativa';
    if (duck !== e.ducked) {
      e.ducked = duck;
      e.spec.duck?.(duck);
    }
  }

  const ativas = all.filter((e) => e.state === 'ativa' && e.spec.heavy !== false).map((e) => e.spec.id);
  if (ativas.length > peak) peak = ativas.length;
  if (import.meta.env.DEV) {
    history.push({ t: Math.round(performance.now()), ativas });
    if (history.length > 200) history.shift();
  }
}

let listening = false;
function listen(): void {
  if (listening) return;
  listening = true;
  document.addEventListener('visibilitychange', schedule);
  if (import.meta.env.DEV) {
    (window as unknown as { __glBudget: unknown }).__glBudget = {
      get cenas() {
        return Array.from(entries.values()).map((e) => ({
          id: e.spec.id,
          estado: e.state,
          modo: e.spec.integration,
          pesada: e.spec.heavy !== false,
          preemptivel: e.spec.preemptible,
          perto: e.near,
          renderizando: e.spec.preemptible ? e.state === 'ativa' : e.running,
          reduzida: e.ducked,
        }));
      },
      get pico() {
        return peak;
      },
      get historico() {
        return history.slice();
      },
      maximo: MAX_HEAVY,
      nivel: qualityTier(),
      reavaliar: evaluate,
    };
  }
}

export function registerScene(spec: SceneSpec): SceneHandle {
  listen();
  const prev = entries.get(spec.id);
  if (prev) unregisterEntry(prev);
  const entry: Entry = { spec, near: false, running: false, suppressed: false, busy: false, state: 'pausada', ducked: false, fallbackOn: false };
  spec.el.dataset.gl = 'pausada';
  entries.set(spec.id, entry);
  observer().observe(spec.el);
  schedule();
  return {
    setRunning(on) {
      if (entry.running === on) return;
      entry.running = on;
      schedule();
    },
    setBusy(on) {
      if (entry.busy === on) return;
      entry.busy = on;
      schedule();
    },
    setSuppressed(on) {
      if (entry.suppressed === on) return;
      entry.suppressed = on;
      schedule();
    },
    get state() {
      return entry.state;
    },
    unregister: () => unregisterEntry(entry),
  };
}

function unregisterEntry(entry: Entry): void {
  if (entries.get(entry.spec.id) !== entry) return;
  entries.delete(entry.spec.id);
  if (entry.state === 'ativa') entry.spec.stop?.();
  if (entry.ducked) entry.spec.duck?.(false);
  if (![...entries.values()].some((e) => e.spec.el === entry.spec.el)) io?.unobserve(entry.spec.el);
  delete entry.spec.el.dataset.gl;
  schedule();
}

/** Pico de cenas pesadas ativas ao mesmo tempo desde o carregamento. */
export const glPeak = (): number => peak;
