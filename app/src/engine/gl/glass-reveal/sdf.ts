/*! Glass Reveal SDF — porte de zanwei/glass-icon-reveal (MIT, https://github.com/zanwei/glass-icon-reveal). Ver NOTICE.ts. */
/**
 * Logo → textura + campo de distância com sinal (método TinySDF). `tex` é o lado da textura: 512 no celular e em
 * B2/B3, 1024 no desktop B1. A construção (~100 ms em 1024) roda em requestIdleCallback e fica em cache por página.
 */
export const BOX = 0.75; // parte da textura ocupada pelo logo (o resto é folga para o SDF)

export interface LogoData {
  canvas: HTMLCanvasElement;
  sdf: Float32Array;
  tex: number;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('GlassReveal: o logo não carregou'));
    img.src = src;
  });
}

// Desenha a fonte num canvas tex×tex, recortada aos pixels visíveis e encaixada na caixa do logo.
// Imagens opacas (JPG, PNG chapado) têm a cor do canto removida para a marca virar a forma.
function fitToTexture(source: CanvasImageSource, sw: number, sh: number, TEX: number): HTMLCanvasElement {
  const tmp = document.createElement('canvas');
  tmp.width = tmp.height = TEX;
  const tc = tmp.getContext('2d', { willReadFrequently: true })!;
  const s0 = Math.min(TEX / sw, TEX / sh);
  const dx0 = (TEX - sw * s0) / 2;
  const dy0 = (TEX - sh * s0) / 2;
  tc.drawImage(source, dx0, dy0, sw * s0, sh * s0);
  const d = tc.getImageData(0, 0, TEX, TEX).data;

  let opaque = true;
  for (let i = 3; i < d.length; i += 4 * 97) if (d[i]! < 250) { opaque = false; break; }
  const key = [d[0]!, d[1]!, d[2]!];
  const keyAlpha = (r: number, g: number, b: number) =>
    Math.min(1, Math.max(0, (Math.hypot(r - key[0]!, g - key[1]!, b - key[2]!) / 441 - 0.08) / 0.2));

  let x0 = TEX, y0 = TEX, x1 = -1, y1 = -1;
  for (let y = 0; y < TEX; y++) {
    for (let x = 0; x < TEX; x++) {
      const i = (y * TEX + x) * 4;
      const a = opaque ? keyAlpha(d[i]!, d[i + 1]!, d[i + 2]!) * 255 : d[i + 3]!;
      if (a > 8) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) throw new Error('GlassReveal: o logo está vazio');
  const bw = x1 - x0 + 1;
  const bh = y1 - y0 + 1;
  const s = (TEX * BOX) / Math.max(bw, bh);

  const out = document.createElement('canvas');
  out.width = out.height = TEX;
  const oc = out.getContext('2d', { willReadFrequently: true })!;
  oc.imageSmoothingQuality = 'high';
  oc.drawImage(source, TEX / 2 - (x0 + bw / 2 - dx0) * s, TEX / 2 - (y0 + bh / 2 - dy0) * s, sw * s0 * s, sh * s0 * s);
  if (opaque) {
    const im = oc.getImageData(0, 0, TEX, TEX);
    const e = im.data;
    for (let i = 0; i < e.length; i += 4) e[i + 3] = Math.round(e[i + 3]! * keyAlpha(e[i]!, e[i + 1]!, e[i + 2]!));
    oc.putImageData(im, 0, 0);
  }
  return out;
}

// Campo de distância com sinal a partir do alfa (método TinySDF): + fora, − dentro, em unidades de textura.
function buildSdf(canvas: HTMLCanvasElement, TEX: number): Float32Array {
  const n = TEX * TEX;
  const alpha = canvas.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, TEX, TEX).data;
  const INF = 1e20;
  const outer = new Float64Array(n);
  const inner = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const a = alpha[i * 4 + 3]! / 255;
    // GAPCORE: alfa quase 0 ou quase 1 é ruído de compressão, não borda (cada ponto desses virava um grão no campo)
    if (a >= 0.97) { outer[i] = 0; inner[i] = INF; }
    else if (a <= 0.03) { outer[i] = INF; inner[i] = 0; }
    else {
      const dd = 0.5 - a;
      outer[i] = dd > 0 ? dd * dd : 0;
      inner[i] = dd < 0 ? dd * dd : 0;
    }
  }
  const f = new Float64Array(TEX);
  const z = new Float64Array(TEX + 1);
  const v = new Uint16Array(TEX);
  edt(outer, f, v, z, INF, TEX);
  edt(inner, f, v, z, INF, TEX);
  const sdf = new Float32Array(n);
  for (let i = 0; i < n; i++) sdf[i] = (Math.sqrt(outer[i]!) - Math.sqrt(inner[i]!)) / TEX;
  return sdf;
}

function edt(grid: Float64Array, f: Float64Array, v: Uint16Array, z: Float64Array, INF: number, TEX: number) {
  for (let x = 0; x < TEX; x++) edt1d(grid, x, TEX, f, v, z, INF, TEX);
  for (let y = 0; y < TEX; y++) edt1d(grid, y * TEX, 1, f, v, z, INF, TEX);
}

function edt1d(grid: Float64Array, offset: number, stride: number, f: Float64Array, v: Uint16Array, z: Float64Array, INF: number, TEX: number) {
  v[0] = 0;
  z[0] = -INF;
  z[1] = INF;
  f[0] = grid[offset]!;
  for (let q = 1, k = 0, s = 0; q < TEX; q++) {
    f[q] = grid[offset + q * stride]!;
    const q2 = q * q;
    do {
      const r = v[k]!;
      s = (f[q]! - f[r]! + q2 - r * r) / (q - r) / 2;
    } while (s <= z[k]! && --k > -1);
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = INF;
  }
  for (let q = 0, k = 0; q < TEX; q++) {
    while (z[k + 1]! < q) k++;
    const r = v[k]!;
    const qr = q - r;
    grid[offset + q * stride] = f[r]! + qr * qr;
  }
}

const idle = (): Promise<void> =>
  new Promise((r) => ('requestIdleCallback' in window ? requestIdleCallback(() => r(), { timeout: 1200 }) : setTimeout(r, 60)));

// Um SDF por logo e tamanho na página inteira: remontagens reaproveitam.
const cache = new Map<string, Promise<LogoData>>();

export function loadLogo(url: string, tex: number): Promise<LogoData> {
  const key = `${url}@${tex}`;
  let job = cache.get(key);
  if (!job) {
    job = loadImage(url).then(async (img) => {
      await idle();
      const canvas = fitToTexture(img, img.naturalWidth || tex, img.naturalHeight || tex, tex);
      await idle();
      return { canvas, sdf: buildSdf(canvas, tex), tex };
    });
    cache.set(key, job);
    job.catch(() => cache.delete(key));
  }
  return job;
}
