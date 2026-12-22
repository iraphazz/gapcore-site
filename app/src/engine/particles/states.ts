import type { GapcoreFigure, GapcoreFigureState } from './gapcore-figure';

/** A landing nunca usa olhos nem boca: "reading" e "speaking" ficam fora do tipo. */
export type PageState = Exclude<GapcoreFigureState, 'reading' | 'speaking'>;

/** Estado de cada frente de Soluções (usado na Fase 3). */
export const FRENTE_STATE = {
  coreflow: 'analyse',
  coremedia: 'streaming',
  web: 'review',
  trafego: 'research',
} as const satisfies Record<string, PageState>;

/**
 * Decide o estado da figura a partir da página.
 * - base: contexto da rolagem (idle no Hero, thinking saindo dele, estados das frentes na Fase 3);
 * - listening: mouse sobre um CTA ou foco no formulário, só por cima de idle/thinking.
 */
export class FigureDirector {
  private base: PageState = 'idle';
  private listeners = new Set<string>();
  private lastPulse = -Infinity;
  private figure: GapcoreFigure | null = null;

  attach(figure: GapcoreFigure | null): void {
    this.figure = figure;
    figure?.setState(this.state);
  }

  get state(): PageState {
    const canListen = this.base === 'idle' || this.base === 'thinking';
    return this.listeners.size > 0 && canListen ? 'listening' : this.base;
  }

  setBase(next: PageState): void {
    if (next === this.base) return;
    const before = this.state;
    this.base = next;
    if (this.state !== before) this.figure?.setState(this.state);
  }

  /** Liga/desliga a escuta para uma fonte (id do CTA ou do formulário). */
  listen(source: string, on: boolean): void {
    const before = this.state;
    if (on) this.listeners.add(source);
    else this.listeners.delete(source);
    if (this.state !== before) {
      this.figure?.setState(this.state);
      if (on) this.figure?.ripple(1);
    }
  }

  pulse(): void {
    this.lastPulse = performance.now();
    this.figure?.pulse();
  }

  /** Há algo acontecendo (escuta ou pulso recente)? Trocas de nível esperam isso passar. */
  get busy(): boolean {
    return this.listeners.size > 0 || performance.now() - this.lastPulse < 2500;
  }
}
