import type { LightRevealOptions } from './light-reveal';

/** Paleta da diretriz (seção 3): o violeta é a borda da luz; o fundo final é preto violáceo. */
export const LIGHT_COLORS = {
  before: '#000000',
  gradient: ['#e9dcff', '#b880ff', '#7b2cbf', '#2a0e4a'],
  after: '#0a0612',
} as const;

const base: Omit<LightRevealOptions, 'mode'> = {
  beforeColor: LIGHT_COLORS.before,
  gradient: [...LIGHT_COLORS.gradient],
  afterColor: LIGHT_COLORS.after,
  waveHeight: 0.55,
  waveWidth: 0.25,
  wavePosition: 0.5,
  softness: 0.38,
  grain: 4,
  arc: 0,
  dprMax: 1.5,
};

/** Hero → Soluções: o momento principal. A colina nasce sob a figura. */
export const HERO_LIGHT = {
  options: { ...base, waveHeight: 0.6, waveWidth: 0.24, softness: 0.4 },
  desktop: { wavePosition: 0.75, waveWidth: 0.24, waveHeight: 0.6, scrollLength: 2.2 },
  // Em retrato o sino fica estreito (o shader só alarga até 1,9×): no celular a colina é mais larga e mais baixa.
  mobile: { wavePosition: 0.5, waveWidth: 0.34, waveHeight: 0.5, scrollLength: 1.6 },
  /** Partes da linha do tempo (0–1): revelação nos primeiros 85%, depois a pausa na cor final. */
  reveal: 0.85,
  beforeOut: [0.12, 0.45],
  afterIn: [0.78, 1.0],
} as const;

/** Abertura da Platform (diretriz, seção 4): colina curta, nascendo do lado da moldura. */
export const PLATFORM_LIGHT = {
  options: { ...base, waveHeight: 0.5, waveWidth: 0.28, softness: 0.38 },
  desktop: { wavePosition: 0.32, waveWidth: 0.28, waveHeight: 0.5, lightLength: 1.5, stepLength: 0.9 },
  mobile: { wavePosition: 0.5, waveWidth: 0.34, waveHeight: 0.45, lightLength: 1.2, stepLength: 0.75 },
  reveal: 0.85,
  beforeOut: [0.12, 0.45],
  afterIn: [0.78, 1.0],
} as const;

/**
 * Abertura do World (diretriz, seção 4): a luz nasce em ARCO, como o horizonte de um planeta, e o globo ilustrado
 * sobe de dentro dela. Depois, o pin dos 6 passos (pesos em content/world.ts) com o fundo parado.
 */
export const WORLD_LIGHT = {
  options: { ...base, waveHeight: 0.42, waveWidth: 0.42, softness: 0.4, arc: 0.5 },
  desktop: { wavePosition: 0.36, waveWidth: 0.42, waveHeight: 0.42, lightLength: 1.4, stepLength: 0.95 },
  mobile: { wavePosition: 0.5, waveWidth: 0.5, waveHeight: 0.4, lightLength: 1.1, stepLength: 0.8 },
  reveal: 0.85,
  beforeOut: [0.12, 0.45],
  afterIn: [0.7, 1.0],
} as const;
