/** Converte qualquer cor CSS (inclusive var() já resolvida) em RGB 0–1, pelo próprio navegador. */
let ctx: CanvasRenderingContext2D | null = null;
export function cssColorToRgb(color: string, fallback: [number, number, number] = [0.616, 0.306, 0.867]): [number, number, number] {
  ctx ??= document.createElement('canvas').getContext('2d');
  if (!ctx || !color) return fallback;
  ctx.fillStyle = '#000';
  ctx.fillStyle = color.trim();
  const v = ctx.fillStyle;
  const hex = /^#([0-9a-f]{6})$/i.exec(v);
  if (hex) {
    const n = parseInt(hex[1]!, 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }
  const m = /rgba?\(([^)]+)\)/.exec(v);
  if (m) {
    const [r, g, b] = m[1]!.split(',').map((x) => parseFloat(x) / 255);
    return [r ?? fallback[0], g ?? fallback[1], b ?? fallback[2]];
  }
  return fallback;
}

/** Lê uma propriedade CSS personalizada já resolvida no elemento e converte para RGB. */
export function cssVarRgb(el: Element, prop: string, fallback?: [number, number, number]): [number, number, number] {
  return cssColorToRgb(getComputedStyle(el).getPropertyValue(prop), fallback);
}
