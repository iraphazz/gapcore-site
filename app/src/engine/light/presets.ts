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

/**
 * Hero → Soluções: o momento principal. A colina nasce sob a figura; o visual da luz é o aprovado, e o Ajuste 5.5.2
 * mexeu só nos tempos. Medidas em alturas de tela a partir do início do pin:
 *   scrollLength  duração do pin do Hero
 *   luz           trecho em que a luz vai de 0 a 1 (o mesmo ritmo de antes)
 *   sobre         quanto a seção Soluções começa ANTES do fim do pin do Hero. No desktop o pin dela roda por cima do
 *                 Hero; abaixo de 1024 px (0) ela sobe em fluxo normal durante a última tela do pin.
 *   ancora        parada de #solucoes: título formado e o carrossel já entrando
 */
export const HERO_LIGHT = {
  options: { ...base, waveHeight: 0.6, waveWidth: 0.24, softness: 0.4 },
  desktop: { wavePosition: 0.75, waveWidth: 0.24, waveHeight: 0.6, scrollLength: 2.5, luz: 1.87, sobre: 1.5, ancora: 1.6 },
  tablet: { wavePosition: 0.75, waveWidth: 0.24, waveHeight: 0.6, scrollLength: 2.05, luz: 1.87, sobre: 0, ancora: 1.42 },
  // Em retrato o sino fica estreito (o shader só alarga até 1,9×): no celular a colina é mais larga e mais baixa.
  mobile: { wavePosition: 0.5, waveWidth: 0.34, waveHeight: 0.5, scrollLength: 1.68, luz: 1.36, sobre: 0, ancora: 1.08 },
  /** Partes da subida da luz (0–1). O título se forma dentro dela, assim que a borda clara passa do centro. */
  textoSai: [0.12, 0.45],
  figuraSai: [0.36, 0.54],
  titulo: [0.54, 0.72],
  lead: [0.6, 0.78],
} as const;

/**
 * Soluções → Platform (Ajuste 5.5.3): a colina sobe por cima do carrossel que recua. A cor de antes é a mesma do fim de
 * Soluções (nada de preto). No desktop, medidas em alturas de tela a partir do início do pin da Platform:
 *   sobre     quanto o pin começa ANTES do fim do pin de Soluções (é também a duração da saída de Soluções)
 *   luz       trecho em que a luz vai de 0 a 1
 *   titulo, lead   entrada do título e da linha de apoio
 *   tela      começa a subir, desacelera para a leitura do título, volta a subir (assenta em `entrada`)
 *   entrada, passo, saida   duração dos três atos (passo = um tema)
 *   ancora    parada de #platform: título legível e a tela já entrando
 */
export const PLATFORM_LIGHT = {
  options: { ...base, beforeColor: LIGHT_COLORS.after, waveHeight: 0.5, waveWidth: 0.28, softness: 0.38 },
  desktop: {
    wavePosition: 0.32, waveWidth: 0.28, waveHeight: 0.5,
    sobre: 1, luz: 1.15, titulo: [0.62, 0.86], lead: [0.7, 0.98], tela: [0.5, 0.88, 1.34],
    entrada: 1.95, passo: 0.9, saida: 1, ancora: 1.15,
  },
  /** Sem pin: a luz sobe enquanto a seção entra na tela. */
  mobile: { wavePosition: 0.5, waveWidth: 0.34, waveHeight: 0.45 },
} as const;

/**
 * World (Ajuste 5.5.4): tempos da cena, em alturas de tela. Não há luz em arco: ela competia com a borda luminosa do
 * globo, que agora é o horizonte. `sobre` é a passagem por cima do fim da Platform (igual a PLATFORM_LIGHT.desktop.saida).
 */
export const WORLD_LIGHT = {
  desktop: {
    sobre: 1,
    /** Globo: a curva entra, sobe e, a partir de `afasta`, a câmera recua até ele caber inteiro. */
    afasta: [0.28, 1.2],
    /** "GAPCORE World": volta em anel, para, sai em anel. */
    titulo: [0.7, 1.2, 1.85, 1.97],
    /** Começo do passo 1 e duração de cada passo. */
    abertura: 1.9,
    passos: [1.2, 2, 1.1, 1, 1.1, 1.5],
    /** Fim do passo 2: o globo se encaixa na tela real. */
    encaixe: 0.42,
    /** Depois do passo 6: a tela recua e sobe junto com a página; o rodapé do World vem logo abaixo dela. */
    saida: 0.75,
    /** Onda atrás do globo: quando ela cresce, e a força na abertura, nos passos 1 e 2 e com as telas reais. */
    onda: { abre: [0.85, 1.4], abertura: 0.68, passos: [0.4, 0.3], telas: 0.16 },
    ancora: 1.5,
  },
} as const;
