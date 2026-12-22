/**
 * Globo ILUSTRADO da landing (passos 1 e 2 do World). Não é a tela do produto: é a ideia, no estilo GAPCORE —
 * pontos e contornos brancos, luz violeta. Canvas 2D com projeção ortográfica, sem dependências.
 *
 * Dados (public/media/world/globo.json, gerado por tools/world/build_globe.py, sem rede): pontos de terra e costa do
 * Natural Earth 1:110m, contorno do Brasil (Natural Earth) e dos estados (IBGE).
 * O desenho é sob demanda: `draw(view)` só quando a vista muda; o giro ocioso é um rAF que para fora da tela.
 */

export interface GlobeView {
  /** Centro (px CSS, relativo ao canvas) e raio (px CSS). */
  cx: number;
  cy: number;
  r: number;
  /** Longitude e latitude no centro do disco (graus). */
  lon: number;
  lat: number;
  /** 0–1: opacidade geral. */
  alpha: number;
  /** 0–1: destaque do Brasil (pontos violeta, contorno, estados). */
  brasil: number;
  /** 0–1: ponto de Florianópolis. */
  cidade: number;
  /** 0–1: borda de luz violeta do planeta (o horizonte da passagem). */
  borda?: number;
  /** 0–1: brilho dos pontos e contornos (o disco continua opaco). Baixa quando há um título na frente. */
  pontos?: number;
  /**
   * A tela da moldura, no encaixe com a captura real. Fora dela o globo tem a opacidade `fora`, que vai a zero: o limite
   * nunca anda, fica sempre na borda da moldura (antes o recorte vinha de fora para dentro e aparecia como corte reto).
   */
  clip?: { x: number; y: number; w: number; h: number; fora: number } | null;
}

interface GlobeData {
  dots: number[];
  coast: number[][];
  brasil: number[][];
  ufs: { uf: string; l: number[] }[];
}

const RAD = Math.PI / 180;
const BANDS = 6;
const FLORIPA = { lon: -48.55, lat: -27.6 };

/** Lado do ponto (px): cresce com o globo, para a terra não ficar rala quando ele está enorme. */
export const dotSize = (r: number) => Math.max(1, r < 608 ? r / 230 : 2.64 + (r - 608) / 360);

/** Polilinhas em radianos, com seno/cosseno da latitude já calculados. */
interface Lines {
  lon: Float32Array;
  sinLat: Float32Array;
  cosLat: Float32Array;
  starts: Uint32Array;
}

function toLines(list: number[][]): Lines {
  const n = list.reduce((a, l) => a + l.length / 2, 0);
  const lon = new Float32Array(n);
  const sinLat = new Float32Array(n);
  const cosLat = new Float32Array(n);
  const starts = new Uint32Array(list.length + 1);
  let k = 0;
  list.forEach((l, i) => {
    starts[i] = k;
    for (let j = 0; j < l.length; j += 2) {
      const la = (l[j + 1]! / 100) * RAD;
      lon[k] = (l[j]! / 100) * RAD;
      sinLat[k] = Math.sin(la);
      cosLat[k] = Math.cos(la);
      k++;
    }
  });
  starts[list.length] = k;
  return { lon, sinLat, cosLat, starts };
}

export interface Globe {
  draw: (v: GlobeView) => void;
  resize: () => void;
  destroy: () => void;
  readonly ready: boolean;
}

let dataPromise: Promise<GlobeData> | null = null;
export function loadGlobeData(): Promise<GlobeData> {
  dataPromise ??= fetch('/media/world/globo.json').then((r) => {
    if (!r.ok) throw new Error(`globo.json ${r.status}`);
    return r.json() as Promise<GlobeData>;
  });
  return dataPromise;
}

export async function createGlobe(canvas: HTMLCanvasElement, opts: { dprMax?: number } = {}): Promise<Globe> {
  const data = await loadGlobeData();
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas 2d');

  // Pontos de terra
  const nd = data.dots.length / 2;
  const dLon = new Float32Array(nd);
  const dSin = new Float32Array(nd);
  const dCos = new Float32Array(nd);
  const dBr = new Uint8Array(nd);
  for (let i = 0; i < nd; i++) {
    const lo = data.dots[i * 2]! / 100;
    const la = data.dots[i * 2 + 1]! / 100;
    dLon[i] = lo * RAD;
    dSin[i] = Math.sin(la * RAD);
    dCos[i] = Math.cos(la * RAD);
  }
  const coast = toLines(data.coast);
  const brasil = toLines(data.brasil);
  const ufs = toLines(data.ufs.map((u) => u.l));
  // Pontos dentro do Brasil (teste no contorno do Natural Earth, uma vez)
  const rings = data.brasil.map((r) => {
    const pts: [number, number][] = [];
    for (let j = 0; j < r.length; j += 2) pts.push([r[j]! / 100, r[j + 1]! / 100]);
    return pts;
  });
  for (let i = 0; i < nd; i++) {
    const lo = data.dots[i * 2]! / 100;
    const la = data.dots[i * 2 + 1]! / 100;
    if (lo < -75 || lo > -28 || la < -35 || la > 6) continue;
    let c = false;
    for (const ring of rings)
      for (let a = 0, b = ring.length - 1; a < ring.length; b = a++) {
        const [xa, ya] = ring[a]!;
        const [xb, yb] = ring[b]!;
        if (ya > la !== yb > la && lo < ((xb - xa) * (la - ya)) / (yb - ya) + xa) c = !c;
      }
    dBr[i] = c ? 1 : 0;
  }

  // Projeção por faixa: [x, y, tamanho] por ponto, um bloco de nd pontos por faixa.
  const buf = new Float32Array(BANDS * 2 * nd * 3);
  const counts = new Uint32Array(BANDS * 2);

  let w = 0;
  let h = 0;
  let dpr = 1;
  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, opts.dprMax ?? 2);
    const rect = canvas.getBoundingClientRect();
    w = Math.max(1, rect.width);
    h = Math.max(1, rect.height);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  };
  resize();

  const strokeLines = (L: Lines, v: GlobeView, sl0: number, cl0: number) => {
    for (let i = 0; i < L.starts.length - 1; i++) {
      let pen = false;
      for (let k = L.starts[i]!; k < L.starts[i + 1]!; k++) {
        const dl = L.lon[k]! - v.lon * RAD;
        const cosc = sl0 * L.sinLat[k]! + cl0 * L.cosLat[k]! * Math.cos(dl);
        if (cosc < 0) {
          pen = false;
          continue;
        }
        const x = v.cx + v.r * L.cosLat[k]! * Math.sin(dl);
        const y = v.cy - v.r * (cl0 * L.sinLat[k]! - sl0 * L.cosLat[k]! * Math.cos(dl));
        if (pen) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
        pen = true;
      }
    }
  };

  const draw = (v: GlobeView) => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const c = v.clip;
    if (!c) return paint(v);
    if (c.fora > 0.001) paint({ ...v, alpha: v.alpha * c.fora });
    ctx.save();
    ctx.beginPath();
    ctx.rect(c.x, c.y, c.w, c.h);
    ctx.clip();
    ctx.clearRect(c.x, c.y, c.w, c.h);
    paint(v);
    ctx.restore();
  };

  const paint = (v: GlobeView) => {
    if (v.alpha <= 0.001 || v.r <= 1) return;
    ctx.save();
    ctx.globalAlpha = v.alpha;
    const { cx, cy, r } = v;
    const sl0 = Math.sin(v.lat * RAD);
    const cl0 = Math.cos(v.lat * RAD);

    // atmosfera violeta e o disco escuro
    const halo = ctx.createRadialGradient(cx, cy, r * 0.92, cx, cy, r * 1.24);
    halo.addColorStop(0, 'rgba(184,128,255,0.32)');
    halo.addColorStop(0.35, 'rgba(123,44,191,0.14)');
    halo.addColorStop(1, 'rgba(42,14,74,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(cx - r * 1.4, cy - r * 1.4, r * 2.8, r * 2.8);
    const disk = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
    disk.addColorStop(0, '#120a20');
    disk.addColorStop(1, '#050309');
    ctx.fillStyle = disk;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    const borda = v.borda ?? 0;
    if (borda > 0.01) {
      // luz por dentro do limbo, mais forte no alto
      const luz = ctx.createRadialGradient(cx, cy + r * 0.05, r * 0.8, cx, cy + r * 0.05, r * 1.05);
      luz.addColorStop(0, 'rgba(123,44,191,0)');
      luz.addColorStop(1, `rgba(184,128,255,${0.6 * borda})`);
      ctx.fillStyle = luz;
      ctx.fill();
    }
    ctx.strokeStyle = `rgba(233,220,255,${0.28 + 0.6 * borda})`;
    ctx.lineWidth = 1 + borda;
    ctx.stroke();

    // Pontos de terra (mais brilho no centro do disco). Uma passada projeta e separa por faixa de brilho
    // (BANDS faixas × branco/Brasil); depois, um fill por faixa: poucas trocas de fillStyle.
    ctx.globalAlpha = v.alpha * (v.pontos ?? 1);
    const size = dotSize(r);
    const l0 = v.lon * RAD;
    const tint = v.brasil;
    counts.fill(0);
    for (let i = 0; i < nd; i++) {
      const dl = dLon[i]! - l0;
      const cd = Math.cos(dl);
      const cosc = sl0 * dSin[i]! + cl0 * dCos[i]! * cd;
      if (cosc < 0.02) continue;
      const g = (dBr[i]! && tint > 0.001 ? BANDS : 0) + Math.min(BANDS - 1, Math.floor(cosc * BANDS));
      const o = (g * nd + counts[g]!++) * 3;
      buf[o] = cx + r * dCos[i]! * Math.sin(dl);
      buf[o + 1] = cy - r * (cl0 * dSin[i]! - sl0 * dCos[i]! * cd);
      buf[o + 2] = size * (0.6 + 0.4 * cosc) * (g >= BANDS ? 1 + 0.25 * tint : 1);
    }
    for (let g = 0; g < BANDS * 2; g++) {
      const n = counts[g]!;
      if (!n) continue;
      ctx.beginPath();
      for (let k = 0; k < n; k++) {
        const o = (g * nd + k) * 3;
        const s = buf[o + 2]!;
        ctx.rect(buf[o]! - s / 2, buf[o + 1]! - s / 2, s, s);
      }
      const a = 0.18 + 0.72 * (((g % BANDS) + 0.5) / BANDS);
      ctx.fillStyle = g >= BANDS
        ? `rgba(${Math.round(255 - 71 * tint)},${Math.round(255 - 127 * tint)},255,${a})`
        : `rgba(255,255,255,${a * 0.85})`;
      ctx.fill();
    }

    // costa
    ctx.beginPath();
    strokeLines(coast, v, sl0, cl0);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    if (v.brasil > 0.01) {
      ctx.beginPath();
      strokeLines(ufs, v, sl0, cl0);
      ctx.strokeStyle = `rgba(184,128,255,${0.55 * v.brasil})`;
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.beginPath();
      strokeLines(brasil, v, sl0, cl0);
      ctx.strokeStyle = `rgba(233,220,255,${0.85 * v.brasil})`;
      ctx.lineWidth = 1.4;
      ctx.shadowColor = 'rgba(184,128,255,0.9)';
      ctx.shadowBlur = 10;
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    if (v.cidade > 0.01) {
      const dl = (FLORIPA.lon - v.lon) * RAD;
      const la = FLORIPA.lat * RAD;
      const x = cx + r * Math.cos(la) * Math.sin(dl);
      const y = cy - r * (cl0 * Math.sin(la) - sl0 * Math.cos(la) * Math.cos(dl));
      const g = ctx.createRadialGradient(x, y, 0, x, y, 18);
      g.addColorStop(0, `rgba(233,220,255,${v.cidade})`);
      g.addColorStop(0.3, `rgba(184,128,255,${0.7 * v.cidade})`);
      g.addColorStop(1, 'rgba(123,44,191,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - 18, y - 18, 36, 36);
    }
    ctx.restore();
  };

  return {
    draw,
    resize,
    destroy: () => {
      canvas.width = canvas.height = 0;
    },
    ready: true,
  };
}
