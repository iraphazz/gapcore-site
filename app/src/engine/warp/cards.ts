import type { WarpCard, WarpCardDetail } from './warp-carousel';
import type { Servico } from '../../content/servicos';

/**
 * Os 4 cards GAPCORE (seção 6.2 do prompt). Nenhuma métrica: o numeral é o índice da frente ("01" a "04").
 * Malhas em preto, violeta e índigo, com um acento por frente. Cores próprias (não as do original).
 */

type RGB = [number, number, number];
const hex = (c: string): RGB => {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const toHex = ([r, g, b]: RGB) =>
  '#' + [r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');

interface Spot {
  x: number;
  y: number;
  r: number;
  color: string;
  /** Força máxima da mancha (0–1). */
  k?: number;
}

/** Grade 6 × 7 (42 cores, lida por linhas a partir do topo esquerdo), como o pintor do carrossel espera. */
function mesh(base: string, spots: Spot[]): string[] {
  const out: string[] = [];
  const b = hex(base);
  for (let j = 0; j < 7; j++)
    for (let i = 0; i < 6; i++) {
      let c: RGB = [...b];
      for (const s of spots) {
        const dx = i / 5 - s.x;
        const dy = j / 6 - s.y;
        const w = (s.k ?? 1) * Math.exp(-(dx * dx + dy * dy) / (s.r * s.r));
        const sc = hex(s.color);
        c = [c[0] + (sc[0] - c[0]) * w, c[1] + (sc[1] - c[1]) * w, c[2] + (sc[2] - c[2]) * w];
      }
      out.push(toHex(c));
    }
  return out;
}

const BASE = '#04030a';
const INDIGO = '#1b1260';
const VIOLET = '#5b23b8';
const VIOLET_LIGHT = '#9d4edd';

interface Look {
  accent: string;
  numeral: [string, string];
  glow: string;
  mesh: string[];
  labels?: string[];
}

/** O canto superior esquerdo (título) e a base (rodapé) ficam escuros para o texto branco. */
const LOOKS: Record<Servico['id'], Look> = {
  coreflow: {
    accent: '#7fe8ff',
    numeral: ['#c9b2ff', '#9ff3ff'],
    glow: '#8a6bff',
    mesh: mesh(BASE, [
      { x: 0.85, y: 0.35, r: 0.42, color: INDIGO },
      { x: 0.7, y: 0.62, r: 0.32, color: VIOLET },
      { x: 0.92, y: 0.78, r: 0.2, color: '#2fc6e6', k: 0.85 },
      { x: 0.5, y: 0.55, r: 0.16, color: VIOLET_LIGHT, k: 0.5 },
    ]),
  },
  coremedia: {
    accent: '#ff8ae6',
    numeral: ['#e2b8ff', '#ffd2f4'],
    glow: '#b25cff',
    mesh: mesh(BASE, [
      { x: 0.2, y: 0.6, r: 0.45, color: INDIGO },
      { x: 0.75, y: 0.5, r: 0.36, color: VIOLET },
      { x: 0.55, y: 0.78, r: 0.22, color: '#d23fae', k: 0.85 },
      { x: 0.85, y: 0.3, r: 0.16, color: VIOLET_LIGHT, k: 0.55 },
    ]),
  },
  web: {
    accent: '#9db8ff',
    numeral: ['#c3b6ff', '#b9d2ff'],
    glow: '#7a6cff',
    mesh: mesh(BASE, [
      { x: 0.65, y: 0.4, r: 0.45, color: INDIGO },
      { x: 0.35, y: 0.7, r: 0.3, color: VIOLET },
      { x: 0.8, y: 0.68, r: 0.22, color: '#3d6dff', k: 0.85 },
      { x: 0.6, y: 0.85, r: 0.15, color: VIOLET_LIGHT, k: 0.5 },
    ]),
    labels: ['Sob medida'],
  },
  trafego: {
    accent: '#ffc46b',
    numeral: ['#cdb3ff', '#ffe0a8'],
    glow: '#a07aff',
    mesh: mesh(BASE, [
      { x: 0.3, y: 0.45, r: 0.42, color: INDIGO },
      { x: 0.72, y: 0.55, r: 0.34, color: VIOLET },
      { x: 0.88, y: 0.82, r: 0.2, color: '#e59a2a', k: 0.8 },
      { x: 0.45, y: 0.8, r: 0.15, color: VIOLET_LIGHT, k: 0.5 },
    ]),
    labels: ['Meta Ads', 'Google Ads'],
  },
};

export function cardsFrom(servicos: Servico[]): WarpCard[] {
  return servicos.map((s) => {
    const look = LOOKS[s.id];
    return {
      title: `${s.nome}\n${s.linhaCurta}`,
      value: s.indice,
      footer: s.condicao,
      detail: s.detalhe as WarpCardDetail,
      numeral: look.numeral,
      accent: look.accent,
      glow: look.glow,
      mesh: look.mesh,
      labels: look.labels,
    };
  });
}
