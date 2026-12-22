/**
 * Enquadramento único da figura do Hero. O poster (tools/poster) e o canvas usam esta mesma conta,
 * para que a troca poster → canvas não desloque a figura.
 * O CSS do poster espelha FRAME.boxW e FRAME.boxH (ver styles/sections/hero.css, --fig-box).
 */
export const FRAME = {
  /** O quadrado da figura ocupa no máximo esta fração da largura e da altura do palco. */
  boxW: 0.95,
  boxH: 0.92,
  /** Uma "unidade" do motor (altura de uma cabeça), em frações do lado do quadrado. */
  unit: 0.36,
  /** Centro vertical da figura dentro do quadrado (0 = topo, 1 = base). */
  cy: 0.58,
} as const;

/** Centro e unidade da figura num quadrado de lado `size` (coordenadas do próprio quadrado). */
export function boxFrame(size: number): { cx: number; cy: number; unit: number } {
  return { cx: size / 2, cy: size * FRAME.cy, unit: size * FRAME.unit };
}

/** Quadrado da figura centrado num palco width×height, com centro e unidade em coordenadas do palco. */
export function figureBox(width: number, height: number) {
  const size = Math.min(width * FRAME.boxW, height * FRAME.boxH);
  const left = (width - size) / 2;
  const top = (height - size) / 2;
  const f = boxFrame(size);
  return { size, left, top, cx: left + f.cx, cy: top + f.cy, unit: f.unit };
}
