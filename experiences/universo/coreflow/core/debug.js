// PAINEL DE PERFORMANCE (?debug-performance)
// Carregado sob demanda (import dinâmico): sem o parâmetro, este arquivo nem é baixado.
// Mede por quadro: intervalo real (fps), custo de CPU (updates + envio do render) e, quando o
// navegador expõe EXT_disjoint_timer_query_webgl2, o tempo de GPU do render. O DOM do painel
// só é reescrito 2x por segundo.

const SAMPLES = 120;
const REFRESH_MS = 500;

function stats(values){
    if(!values.length) return null;
    const sorted = [...values].sort((a, b) => a - b);
    const avg = values.reduce((a, b) => a + b, 0) / values.length;
    return { avg, p95: sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))], max: sorted[sorted.length - 1] };
}

function createGpuTimer(renderer){
    const gl = renderer.getContext();
    const ext = gl.getExtension("EXT_disjoint_timer_query_webgl2");
    if(!ext) return null;

    const pending = [];
    const pool = [];
    const samples = [];
    const render = renderer.render.bind(renderer);

    renderer.render = (scene, camera) => {
        const query = pool.pop() || gl.createQuery();
        gl.beginQuery(ext.TIME_ELAPSED_EXT, query);
        render(scene, camera);
        gl.endQuery(ext.TIME_ELAPSED_EXT);
        pending.push(query);
    };

    return {
        samples,
        // resultados chegam alguns quadros depois; consulta sem bloquear
        poll(){
            const disjoint = gl.getParameter(ext.GPU_DISJOINT_EXT);
            while(pending.length && gl.getQueryParameter(pending[0], gl.QUERY_RESULT_AVAILABLE)){
                const query = pending.shift();
                if(!disjoint){
                    samples.push(gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6);
                    if(samples.length > SAMPLES) samples.shift();
                }
                pool.push(query);
            }
        }
    };
}

export function createDebugPanel({ renderer, display, quality, loop, governor }){

    const style = document.createElement("style");
    style.textContent = `
        .cf-debug{position:fixed;top:12px;right:12px;z-index:50;min-width:260px;max-width:340px;padding:10px 12px;
            font:11px/1.5 ui-monospace,SFMono-Regular,Consolas,monospace;color:#e6e1f5;background:rgba(6,4,14,.82);
            border:1px solid rgba(196,160,255,.35);border-radius:6px;pointer-events:none;white-space:pre-wrap;letter-spacing:0;text-transform:none}
        .cf-debug b{color:#7ef0ff;font-weight:600}
        .cf-debug .warn{color:#ffb86b}
        .cf-debug .bad{color:#ff6b8a}`;
    document.head.appendChild(style);

    const panel = document.createElement("div");
    panel.className = "cf-debug";
    panel.setAttribute("aria-hidden", "true");
    document.body.appendChild(panel);

    const gl = renderer.getContext();
    const attributes = gl.getContextAttributes();
    const samplesMsaa = attributes.antialias ? gl.getParameter(gl.SAMPLES) : 0;
    const gpuTimer = createGpuTimer(renderer);
    const frames = [];
    const cpu = [];
    let last = 0;

    const hw = quality.hardware;
    const fmt = (value, digits = 1) => (value === null || value === undefined || Number.isNaN(value) ? "—" : value.toFixed(digits));
    const grade = (ms) => (ms > governor.budgetMs * 1.5 ? "bad" : ms > governor.budgetMs ? "warn" : "");

    loop.onFrame((deltaMs, cpuMs) => {
        frames.push(deltaMs);
        cpu.push(cpuMs);
        if(frames.length > SAMPLES){ frames.shift(); cpu.shift(); }
        if(gpuTimer) gpuTimer.poll();

        const now = performance.now();
        if(now - last < REFRESH_MS) return;
        last = now;

        const f = stats(frames);
        const c = stats(cpu);
        const g = gpuTimer ? stats(gpuTimer.samples) : null;
        const info = renderer.info;
        const { floor, ceiling } = display.range;
        const memory = performance.memory ? `${(performance.memory.usedJSHeapSize / 1048576).toFixed(0)} MB` : "—";

        panel.innerHTML = [
            `<b>COREFLOW · PERFORMANCE</b>`,
            `fps        <span class="${grade(f.avg)}">${fmt(1000 / f.avg, 0)}</span>   (orçamento ${fmt(1000 / governor.budgetMs, 0)})`,
            `quadro     ${fmt(f.avg)} ms  p95 <span class="${grade(f.p95)}">${fmt(f.p95)}</span>  máx ${fmt(f.max)}`,
            `cpu        ${fmt(c.avg, 2)} ms  p95 ${fmt(c.p95, 2)}`,
            `gpu        ${g ? `${fmt(g.avg, 2)} ms  p95 ${fmt(g.p95, 2)}` : "n/d (timer query indisponível)"}`,
            `draw calls ${info.render.calls}   triângulos ${info.render.triangles.toLocaleString("pt-BR")}`,
            `pontos     ${info.render.points.toLocaleString("pt-BR")}   linhas ${info.render.lines}`,
            `programas  ${info.programs.length}   texturas ${info.memory.textures}   geometrias ${info.memory.geometries}`,
            `DPR        ${display.dpr}  (faixa ${floor}–${ceiling}, aparelho ${fmt(window.devicePixelRatio, 2)})`,
            `buffer     ${gl.drawingBufferWidth}×${gl.drawingBufferHeight}   MSAA ${attributes.antialias ? `${samplesMsaa}×` : "não"}`,
            `tier       <b>${quality.tier.toUpperCase()}</b>  ${quality.reason}`,
            `aparelho   ${hw.kind}  ·  ${hw.memory ?? "?"} GB  ·  ${hw.cores ?? "?"} núcleos  ·  heap ${memory}`,
            `GPU        ${hw.renderer || "não exposta"}${hw.software ? `  <span class="bad">SOFTWARE</span>` : ""}`,
            governor.history.length ? `regulador  ${governor.history.map((h) => `${h.at}s ${h.action}`).join("\n           ")}` : `regulador  estável`
        ].join("\n");
    });

    console.info(`[CoreFlow] debug-performance ativo · tier ${quality.tier} (${quality.reason}) · GPU: ${hw.renderer || "não exposta"}${gpuTimer ? "" : " · timer de GPU indisponível"}`);
}
