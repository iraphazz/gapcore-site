// GAPCORE — laboratório da figura de partículas.
// Compara o motor original (Particle Agent, @movin, MIT) com a versão enxuta
// GAPCORE em vários níveis de qualidade e estados, e mede o custo por quadro.

import { createFigure as createOriginal } from "./original-engine";
import { createGapcoreFigure, GAPCORE_VIOLET, type GapcoreFigure } from "./gapcore-figure";

type AnyState =
  | "idle" | "listening" | "thinking" | "research" | "review" | "analyse" | "voice"
  | "reading" | "halo" | "speaking" | "error" | "asleep" | "streaming";

interface Scenario {
  id: string;
  label: string;
  engine: "original" | "gapcore";
  surface?: number;
  eyes?: number;
  rings?: number;
  dprMax?: number;
}

const SCENARIOS: Scenario[] = [
  { id: "A", label: "Original (como publicado)", engine: "original" },
  { id: "B1", label: "GAPCORE completo · 70k · DPR≤2", engine: "gapcore", surface: 70000, eyes: 0, rings: 6000, dprMax: 2 },
  { id: "B2", label: "GAPCORE médio · 35k · DPR≤1,5", engine: "gapcore", surface: 35000, eyes: 0, rings: 0, dprMax: 1.5 },
  { id: "B3", label: "GAPCORE leve · 15k · DPR 1", engine: "gapcore", surface: 15000, eyes: 0, rings: 0, dprMax: 1 },
];

const BATTERY_STATES: AnyState[] = ["idle", "thinking", "analyse", "streaming", "research", "review"];
const ALL_STATES: AnyState[] = ["idle", "listening", "thinking", "research", "review", "analyse", "voice", "reading", "speaking", "streaming", "error", "asleep", "halo"];

interface Driver {
  setState(s: AnyState): void;
  setPointer(x: number, y: number, on: boolean): void;
  setTint(a: number): void;
  ripple(s: number): void;
  pulse(): void;
  setLevel(l: number): void;
  setFrame(w: number, h: number, cx: number, cy: number, unit: number): void;
  stats(): { count: number; stepMs: number; drawMs: number; settled?: boolean };
  destroy(): void;
}

const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T;
const stage = $("#stage");
let canvas: HTMLCanvasElement;
let driver: Driver | null = null;
let current: Scenario = SCENARIOS[1];
let tintOn = true;

function makeDriver(sc: Scenario): Driver | null {
  canvas?.remove();
  canvas = document.createElement("canvas");
  canvas.className = "figure";
  stage.prepend(canvas);
  if (sc.engine === "original") {
    (globalThis as any).__paOriginalStats = undefined;
    const pointer = { current: { x: 0, y: 0, on: false } };
    const level = { current: 0 };
    const fig = createOriginal(canvas, { reduced: false, pointer, level });
    if (!fig) return null;
    return {
      setState: (s) => fig.setState(s as any),
      setPointer: (x, y, on) => { pointer.current = { x, y, on }; },
      setTint: () => {},
      ripple: (s) => fig.ripple(s),
      pulse: () => fig.pulse(),
      setLevel: (l) => { level.current = l; },
      setFrame: (w, h, cx, cy, u) => fig.setFrame(w, h, cx, cy, u),
      stats: () => {
        const st = (globalThis as any).__paOriginalStats ?? { stepMs: 0, drawMs: 0, count: 0 };
        return { count: st.count, stepMs: st.stepMs, drawMs: st.drawMs, settled: false };
      },
      destroy: () => fig.destroy(),
    };
  }
  const fig: GapcoreFigure | null = createGapcoreFigure(canvas, {
    surface: sc.surface, eyes: sc.eyes, rings: sc.rings, dprMax: sc.dprMax,
    tint: GAPCORE_VIOLET, tintAmount: tintOn ? 1 : 0, autoGaze: matchMedia("(pointer: coarse)").matches,
  });
  if (!fig) return null;
  fig.setHaloStyle(3); // "coroa": a proposta para o GAPCORE MAX
  return {
    setState: (s) => fig.setState(s),
    setPointer: (x, y, on) => fig.setPointer(x, y, on),
    setTint: (a) => fig.setTint(a),
    ripple: (s) => fig.ripple(s),
    pulse: () => fig.pulse(),
    setLevel: (l) => fig.setLevel(l),
    setFrame: (w, h, cx, cy, u) => fig.setFrame(w, h, cx, cy, u),
    stats: () => fig.stats(),
    destroy: () => fig.destroy(),
  };
}

function layout() {
  if (!driver) return;
  const r = stage.getBoundingClientRect();
  // Mesma regra do componente: a figura ocupa ~80% da altura do palco.
  driver.setFrame(r.width, r.height, r.width / 2, r.height / 2, (r.height * 0.8) / 2.25);
}

function load(sc: Scenario) {
  driver?.destroy();
  current = sc;
  driver = makeDriver(sc);
  if (!driver) {
    $("#status").textContent = "WebGL indisponível neste navegador.";
    return;
  }
  layout();
  driver.setState(($("#state") as HTMLSelectElement).value as AnyState);
  $("#status").textContent = `${sc.label}`;
}

// Voz inventada, como no componente original, para o estado "voice".
let voiceT = 0;
function fakeVoice(dt: number) {
  voiceT += dt;
  const phrase = Math.max(0, Math.sin(voiceT * 1.3)) ** 0.4;
  const syllable = 0.5 + 0.5 * Math.sin(voiceT * 17 + Math.sin(voiceT * 5.3) * 2);
  driver?.setLevel(0.12 + 0.55 * phrase * syllable);
}

// ─── Medição contínua de quadros ───
let frameTimes: number[] = [];
let lastT = 0;
let recording = false;
function frameLoop(t: number) {
  if (lastT) {
    const dt = t - lastT;
    if (recording) frameTimes.push(dt);
    fakeVoice(dt / 1000);
    hud(dt);
  }
  lastT = t;
  requestAnimationFrame(frameLoop);
}
let hudAcc = 0, hudN = 0, hudLast = 0;
function hud(dt: number) {
  hudAcc += dt; hudN++;
  const now = performance.now();
  if (now - hudLast < 500 || !driver) return;
  const s = driver.stats();
  $("#hud").textContent =
    `${(1000 / (hudAcc / hudN)).toFixed(0)} fps · ${s.count.toLocaleString("pt-BR")} partículas · ` +
    `CPU motor ${s.stepMs.toFixed(2)} ms · envio ${s.drawMs.toFixed(2)} ms` + (s.settled ? " · assentada" : "");
  hudAcc = 0; hudN = 0; hudLast = now;
}

function summarize(times: number[]) {
  const sorted = [...times].sort((a, b) => a - b);
  const mean = times.reduce((a, b) => a + b, 0) / Math.max(1, times.length);
  const p95 = sorted[Math.floor(sorted.length * 0.95)] ?? 0;
  const long = times.filter((t) => t > 25).length / Math.max(1, times.length);
  return { frames: times.length, fps: 1000 / mean, meanMs: mean, p95Ms: p95, longPct: long * 100 };
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function deviceInfo() {
  const c = document.createElement("canvas");
  const gl = c.getContext("webgl");
  const dbg = gl?.getExtension("WEBGL_debug_renderer_info");
  return {
    userAgent: navigator.userAgent,
    dpr: devicePixelRatio,
    viewport: `${innerWidth}×${innerHeight}`,
    stage: `${Math.round(stage.clientWidth)}×${Math.round(stage.clientHeight)}`,
    cores: navigator.hardwareConcurrency,
    memoryGB: (navigator as any).deviceMemory ?? null,
    gpu: gl ? (dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)) : "sem WebGL",
    visibility: document.visibilityState,
  };
}

async function battery(measureMs = 3000, warmMs = 1000) {
  const results: any[] = [];
  const btn = $("#run") as HTMLButtonElement;
  btn.disabled = true;
  const out = $("#out");
  out.textContent = "Rodando… mantenha esta aba visível e não mexa no mouse.";
  for (const sc of SCENARIOS) {
    ($("#scenario") as HTMLSelectElement).value = sc.id;
    ($("#state") as HTMLSelectElement).value = "idle";
    load(sc);
    if (!driver) continue;
    // Montagem: as partículas chegam como poeira (molas ativas).
    frameTimes = []; recording = true;
    await wait(2000);
    recording = false;
    const s0 = driver.stats();
    results.push({ scenario: sc.id, label: sc.label, state: "montagem (0–2 s)", particles: s0.count, ...summarize(frameTimes), cpuMs: s0.stepMs, submitMs: s0.drawMs });
    for (const st of BATTERY_STATES) {
      driver.setState(st);
      $("#status").textContent = `${sc.label} — ${st}`;
      await wait(warmMs);
      frameTimes = []; recording = true;
      await wait(measureMs);
      recording = false;
      const s = driver.stats();
      results.push({ scenario: sc.id, label: sc.label, state: st, particles: s.count, ...summarize(frameTimes), cpuMs: s.stepMs, submitMs: s.drawMs, settled: s.settled });
    }
  }
  const report = { when: new Date().toISOString(), device: deviceInfo(), measureMs, warmMs, results };
  (window as any).__labReport = report;
  render(report);
  btn.disabled = false;
  $("#status").textContent = "Bateria concluída.";
  return report;
}

function render(report: any) {
  const rows = report.results.map((r: any) =>
    `<tr><td>${r.scenario}</td><td>${r.state}</td><td>${r.particles.toLocaleString("pt-BR")}</td>` +
    `<td>${r.fps.toFixed(1)}</td><td>${r.meanMs.toFixed(1)}</td><td>${r.p95Ms.toFixed(1)}</td>` +
    `<td>${r.longPct.toFixed(1)}%</td><td>${r.cpuMs.toFixed(2)}</td><td>${r.submitMs.toFixed(2)}</td></tr>`).join("");
  $("#out").innerHTML =
    `<p class="dev">${report.device.gpu} · ${report.device.cores} núcleos · memória ${report.device.memoryGB ?? "?"} GB · DPR ${report.device.dpr} · palco ${report.device.stage} · aba ${report.device.visibility}</p>` +
    `<table><thead><tr><th>Cenário</th><th>Estado</th><th>Partículas</th><th>fps</th><th>Quadro médio (ms)</th><th>p95 (ms)</th><th>&gt;25 ms</th><th>CPU motor (ms)</th><th>Envio (ms)</th></tr></thead><tbody>${rows}</tbody></table>` +
    `<details><summary>JSON</summary><pre id="json">${JSON.stringify(report, null, 1)}</pre></details>`;
}

// ─── Interface ───
function init() {
  const scSel = $("#scenario") as HTMLSelectElement;
  SCENARIOS.forEach((s) => scSel.add(new Option(`${s.id} — ${s.label}`, s.id)));
  scSel.value = "B1";
  const stSel = $("#state") as HTMLSelectElement;
  ALL_STATES.forEach((s) => stSel.add(new Option(s, s)));
  scSel.onchange = () => load(SCENARIOS.find((s) => s.id === scSel.value)!);
  stSel.onchange = () => driver?.setState(stSel.value as AnyState);
  ($("#tint") as HTMLInputElement).onchange = (e) => { tintOn = (e.target as HTMLInputElement).checked; driver?.setTint(tintOn ? 1 : 0); };
  $("#ripple").onclick = () => driver?.ripple(1.5);
  $("#pulse").onclick = () => driver?.pulse();
  $("#run").onclick = () => battery();
  stage.addEventListener("pointermove", (e) => { if (e.pointerType !== "touch") driver?.setPointer(e.clientX, e.clientY, true); });
  stage.addEventListener("pointerleave", () => driver?.setPointer(0, 0, false));
  new ResizeObserver(layout).observe(stage);
  load(SCENARIOS[1]);
  requestAnimationFrame(frameLoop);
  (window as any).__lab = { battery, load: (id: string) => load(SCENARIOS.find((s) => s.id === id)!), setState: (s: AnyState) => driver?.setState(s), stats: () => driver?.stats() };
  if (new URLSearchParams(location.search).has("auto")) battery();
}
init();
