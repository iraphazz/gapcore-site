/** Curvas de 0 a 1 usadas no final da página. */
export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
/** 0 → 1 enquanto t vai de a até b. */
export const lin = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
export const ease = (t: number, a: number, b: number) => {
  const v = lin(t, a, b);
  return v * v * (3 - 2 * v);
};
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
