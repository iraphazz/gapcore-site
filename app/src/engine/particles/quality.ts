import type { Capabilities } from '../device/capabilities';

/** Níveis da figura (seção 8 do prompt). Anéis do halo: 0 na landing. */
export type Level = 'B1' | 'B2' | 'B3';
export const LEVELS: Record<Level, { surface: number; dprMax: number }> = {
  B1: { surface: 70000, dprMax: 2 },
  B2: { surface: 35000, dprMax: 1.5 },
  B3: { surface: 15000, dprMax: 1 },
};
const ORDER: Level[] = ['B1', 'B2', 'B3'];
const DPR_STEPS = [2, 1.5, 1];

export interface Quality {
  level: Level;
  /** Teto de densidade de pixels passado ao motor (dprMax). */
  dpr: number;
}

export type Choice = Quality | 'static';

const STORAGE_KEY = 'gapcore:figura-nivel';

const deviceDpr = (): number => window.devicePixelRatio || 1;
export const effectiveDpr = (q: Quality): number => Math.min(deviceDpr(), q.dpr);
const atLevel = (level: Level): Quality => ({ level, dpr: LEVELS[level].dprMax });

function readStored(): Quality | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<Quality>;
    if (v.level && v.level in LEVELS && typeof v.dpr === 'number' && DPR_STEPS.includes(v.dpr)) {
      return { level: v.level, dpr: Math.min(v.dpr, LEVELS[v.level].dprMax) };
    }
  } catch {
    /* armazenamento indisponível: segue sem */
  }
  return null;
}

export function storeQuality(q: Quality): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(q));
  } catch {
    /* modo privado ou cota cheia */
  }
}

/** Seleção automática (ordem da seção 8): estático → B3 → B1 → B2. */
export function initialQuality(c: Capabilities): Choice {
  if (!c.webgl || c.reducedMotion || (c.software && c.largeScreen)) return 'static';
  const lowEnd =
    c.software ||
    (c.deviceMemory !== null && c.deviceMemory <= 2) ||
    (c.cores !== null && c.cores <= 4 && c.coarse) ||
    c.saveData;
  if (lowEnd) return atLevel('B3');
  // Último nível estável desta máquina (visita anterior).
  const stored = readStored();
  if (stored) return stored;
  if (c.dedicated && c.deviceMemory !== null && c.deviceMemory >= 8 && !c.phone) return atLevel('B1');
  return atLevel('B2');
}

/** Um degrau abaixo: primeiro o DPR (2 → 1,5 → 1), depois o nível (B1 → B2 → B3). */
export function stepDown(q: Quality): Quality | null {
  const eff = effectiveDpr(q);
  const dpr = DPR_STEPS.find((d) => d < q.dpr && Math.min(deviceDpr(), d) < eff);
  if (dpr !== undefined) return { level: q.level, dpr };
  const next = ORDER[ORDER.indexOf(q.level) + 1];
  return next ? { level: next, dpr: Math.min(q.dpr, LEVELS[next].dprMax) } : null;
}

/** Um degrau acima (inverso de stepDown). */
export function stepUp(q: Quality): Quality | null {
  const eff = effectiveDpr(q);
  const dpr = [...DPR_STEPS]
    .reverse()
    .find((d) => d > q.dpr && d <= LEVELS[q.level].dprMax && Math.min(deviceDpr(), d) > eff);
  if (dpr !== undefined) return { level: q.level, dpr };
  const prev = ORDER[ORDER.indexOf(q.level) - 1];
  return prev ? { level: prev, dpr: q.dpr } : null;
}

const isLevelChange = (a: Quality, b: Quality): boolean => a.level !== b.level;

/* ───────────────────────── Adaptação dinâmica ───────────────────────── */

export const GOVERNOR = {
  windowMs: 2000,
  /** p95 acima disto × alvo, em duas janelas seguidas → desce um degrau. */
  slow: 1.5,
  badWindows: 2,
  /** p95 abaixo disto × alvo, por upMs → sobe um degrau (uma vez por sessão). */
  fast: 0.7,
  upMs: 12000,
  /** Intervalo mínimo entre trocas de nível e entre trocas de DPR. */
  levelGapMs: 20000,
  dprGapMs: 4000,
  /** Depois de tantas quedas de nível, o nível fica fixo. */
  maxLevelDrops: 2,
  /** Tempo sem trocas para gravar o nível como estável. */
  stableMs: 10000,
  /** Medições descartadas logo depois de redimensionar, trocar de aba ou trocar de nível. */
  quietMs: 1000,
} as const;

const REFRESH_HZ = [240, 165, 144, 120, 90, 75, 60];

function percentile(values: number[], p: number): number {
  const s = [...values].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(p * (s.length - 1)))] ?? 0;
}

export interface GovernorEvents {
  /** Pede a troca. Devolve false se agora não é um bom momento (a figura tenta de novo na próxima janela). */
  apply(next: Quality, direction: 'down' | 'up'): Promise<boolean>;
  log?(message: string, data?: unknown): void;
}

/**
 * Mede o tempo entre quadros em janelas de ~2 s, só com a figura assentada e visível,
 * e decide descer ou subir de nível. Alvo = intervalo da taxa de atualização da tela.
 */
export class QualityGovernor {
  current: Quality;
  targetMs = 0;
  private samples: number[] = [];
  private windowStart = 0;
  private quietUntil = 0;
  private badStreak = 0;
  private goodSince = 0;
  private lastLevelChange = -Infinity;
  private lastDprChange = -Infinity;
  private lastChange = 0;
  private levelDrops = 0;
  private upgrades = 0;
  private busy = false;
  private storedKey = '';
  lastP95 = 0;

  constructor(
    initial: Quality,
    private events: GovernorEvents,
  ) {
    this.current = initial;
    this.lastChange = performance.now();
  }

  get locked(): boolean {
    return this.levelDrops >= GOVERNOR.maxLevelDrops;
  }

  /** Descarta a janela atual (redimensionamento, aba oculta, troca de nível). */
  invalidate(now = performance.now()): void {
    this.samples = [];
    this.windowStart = 0;
    this.quietUntil = now + GOVERNOR.quietMs;
    this.goodSince = 0;
  }

  sample(dt: number, now: number): void {
    if (this.busy || now < this.quietUntil) return;
    if (dt > 250) return this.invalidate(now); // engasgo de aba/sistema, não do desenho
    if (!this.windowStart) this.windowStart = now;
    this.samples.push(dt);
    if (now - this.windowStart >= GOVERNOR.windowMs) this.closeWindow(now);
  }

  private closeWindow(now: number): void {
    const samples = this.samples;
    this.samples = [];
    this.windowStart = 0;
    if (samples.length < 20) return;

    // Alvo: o intervalo mais curto observado, arredondado para uma taxa comum (no máximo 16,7 ms).
    const shortest = percentile(samples, 0.1);
    const hz = REFRESH_HZ.reduce((best, h) => (Math.abs(1000 / h - shortest) < Math.abs(1000 / best - shortest) ? h : best), 60);
    const target = Math.min(1000 / 60, 1000 / hz);
    this.targetMs = this.targetMs ? Math.min(this.targetMs, target) : target;

    const p95 = percentile(samples, 0.95);
    this.lastP95 = p95;
    const bad = p95 > GOVERNOR.slow * this.targetMs;
    const good = p95 < GOVERNOR.fast * this.targetMs;
    this.events.log?.('janela', { p95: +p95.toFixed(2), alvo: +this.targetMs.toFixed(2), bad, good, q: this.current });

    this.badStreak = bad ? this.badStreak + 1 : 0;
    this.goodSince = good ? this.goodSince || now - GOVERNOR.windowMs : 0;

    if (!bad && now - this.lastChange >= GOVERNOR.stableMs) this.store();

    if (this.badStreak >= GOVERNOR.badWindows) {
      const next = stepDown(this.current);
      if (next && this.allowed(next, now)) void this.change(next, 'down', now);
      return;
    }
    if (this.goodSince && now - this.goodSince >= GOVERNOR.upMs && this.upgrades === 0 && !this.locked) {
      const next = stepUp(this.current);
      if (next && this.allowed(next, now)) void this.change(next, 'up', now);
    }
  }

  private allowed(next: Quality, now: number): boolean {
    if (isLevelChange(this.current, next)) {
      if (this.locked) return false;
      return now - this.lastLevelChange >= GOVERNOR.levelGapMs;
    }
    return now - this.lastDprChange >= GOVERNOR.dprGapMs;
  }

  private async change(next: Quality, direction: 'down' | 'up', now: number): Promise<boolean> {
    this.busy = true;
    const prev = this.current;
    let ok = false;
    try {
      ok = await this.events.apply(next, direction);
    } finally {
      this.busy = false;
    }
    if (!ok) return false;
    this.current = next;
    const t = performance.now();
    if (isLevelChange(prev, next)) {
      this.lastLevelChange = t;
      if (direction === 'down') this.levelDrops++;
    } else this.lastDprChange = t;
    if (direction === 'up') this.upgrades++;
    this.lastChange = t;
    this.badStreak = 0;
    this.invalidate(t);
    this.events.log?.('troca', { de: prev, para: next, direction, quedas: this.levelDrops, desde: Math.round(t - now) });
    return true;
  }

  private store(): void {
    const key = `${this.current.level}@${this.current.dpr}`;
    if (key === this.storedKey) return;
    this.storedKey = key;
    storeQuality(this.current);
  }
}
