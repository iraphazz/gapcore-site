/** Evento da transição Hero → Soluções, para quem acompanha a luz sem depender do ScrollTrigger (ex.: a figura). */
export const HERO_LIGHT_EVENT = 'gapcore:hero-light';

export interface HeroLightDetail {
  /** Progresso da revelação da luz (0–1). */
  p: number;
  /** A figura já saiu de cena (pode parar de desenhar). */
  figureOff: boolean;
}
