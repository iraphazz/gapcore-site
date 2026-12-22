// PROJEÇÃO FULL HD DO CRM — o holograma do terminal [03] expandido numa interface de trabalho
// Interface HTML/CSS real (textos, controles e gráficos nativos) sobre o mesmo estado do holograma
// (state.js): nada é copiado nem reiniciado; o motion do funil continua aberto ou fechado.
//   palco     → 1920 × 1080 lógicos, escalado para a área útil; tela pequena (.is-compact): o
//               palco é a tela e o layout reflui com rolagem
//   abrir     → o palco nasce EXATAMENTE sobre a face do holograma (homografia em matrix3d,
//               recalculada a cada quadro pelos cantos da face na tela), desprende-se e abre até o
//               retângulo final. No caminho: um retrato vivo do holograma se dissolve, cada
//               componente HTML parte do lugar correspondente no layout compacto e se reorganiza
//               (FLIP), e um campo de pixels corre do terminal para a projeção. A face fica como eco.
//   fechar    → o mesmo caminho ao contrário (X, Esc ou o início de uma viagem — esta, seca)
//   interação → indicadores escolhem o gráfico; período; filtros por origem; grade/lista; cards
//               (detalhes, avançar, arquivar, arrastar e soltar entre etapas, ⋯); adicionar
//               negociação; busca; notificações; ajustes (motion automático); atividades;
//               navegação Visão geral / Negociações / Atividades. Tudo local e de demonstração.
// Movimento reduzido: abre e fecha com um esmaecimento curto, sem voo nem partículas.

import { STAGES, ORIGINS, MOVE, brl } from "./state.js";
import { LW, LH } from "./dashboard.js";

const DESIGN = { w: 1920, h: 1080 };
const OPEN = 1.85;           // s
const CLOSE = 1.45;          // s
const GOAL = 30000;          // meta mensal de demonstração (R$)
const ORIGIN_COLORS = ["#45e3ff", "#4f7dff", "#9d6bff", "#e05bff", "#8a7bb0"];
const STAGE_ICONS = ["target", "phone", "file", "check"];

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const span = (t, a, b) => clamp((t - a) / (b - a));
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const lerp = (a, b, t) => a + (b - a) * t;
const hash = (n) => {
    const s = Math.sin(n * 127.1) * 43758.5453;
    return s - Math.floor(s);
};
const esc = (text) => String(text).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" }[c]));

const ICONS = {
    home: "<path d='M3 11l9-7 9 7'/><path d='M5 10v10h14V10'/>",
    deals: "<path d='M4 12l4-4 4 3 4-4 4 4'/><path d='M4 18h16'/>",
    activity: "<path d='M3 12h4l3-8 4 16 3-8h4'/>",
    search: "<circle cx='11' cy='11' r='7'/><path d='M20 20l-4-4'/>",
    bell: "<path d='M6 16V11a6 6 0 0112 0v5l2 2H4z'/><path d='M10 20h4'/>",
    help: "<circle cx='12' cy='12' r='9'/><path d='M9.5 9.5a2.5 2.5 0 015 .5c0 1.5-2.5 2-2.5 3.5'/><path d='M12 17h.01'/>",
    settings: "<circle cx='12' cy='12' r='3'/><path d='M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1'/>",
    close: "<path d='M6 6l12 12M18 6L6 18'/>",
    plus: "<path d='M12 5v14M5 12h14'/>",
    grid: "<rect x='4' y='4' width='7' height='7' rx='1.5'/><rect x='13' y='4' width='7' height='7' rx='1.5'/><rect x='4' y='13' width='7' height='7' rx='1.5'/><rect x='13' y='13' width='7' height='7' rx='1.5'/>",
    list: "<path d='M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01'/>",
    dots: "<path d='M5 12h.01M12 12h.01M19 12h.01'/>",
    check: "<path d='M5 12l5 5 9-10'/>",
    money: "<circle cx='12' cy='12' r='9'/><path d='M15 9a3 3 0 00-3-1.5c-1.7 0-3 .8-3 2.2 0 3 6 1.6 6 4.6 0 1.4-1.3 2.2-3 2.2a3.3 3.3 0 01-3-1.6M12 6v12'/>",
    user: "<circle cx='12' cy='8' r='4'/><path d='M4 21a8 8 0 0116 0'/>",
    percent: "<path d='M5 19L19 5'/><circle cx='7' cy='7' r='2'/><circle cx='17' cy='17' r='2'/>",
    trophy: "<path d='M8 4h8v5a4 4 0 01-8 0z'/><path d='M8 6H5a3 3 0 003 4M16 6h3a3 3 0 01-3 4M12 13v4M8 20h8'/>",
    target: "<circle cx='12' cy='12' r='8'/><circle cx='12' cy='12' r='3'/>",
    phone: "<path d='M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z'/>",
    file: "<path d='M7 3h7l5 5v13H7z'/><path d='M14 3v5h5M10 13h6M10 17h6'/>",
    bolt: "<path d='M13 2L4 14h7l-1 8 9-12h-7z'/>",
    archive: "<rect x='3' y='4' width='18' height='4' rx='1'/><path d='M5 8v12h14V8M10 12h4'/>",
    arrow: "<path d='M5 12h14M13 6l6 6-6 6'/>",
    logo: "<circle cx='12' cy='12' r='9'/><path d='M8 16L16 8'/>",
    cursor: "<path d='M5 3l14 8-6 2-2 6z' fill='currentColor'/>"
};
const icon = (name) => `<svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.9' stroke-linecap='round' stroke-linejoin='round' aria-hidden='true'>${ICONS[name]}</svg>`;

// homografia: retângulo w × h → quadrilátero p (sup. esq., sup. dir., inf. dir., inf. esq.) em matrix3d
function homography(w, h, p){
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = p;
    const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3;
    const dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
    let a, b, c, d, e, f, g, k;
    if(Math.abs(dx3) < 1e-9 && Math.abs(dy3) < 1e-9){
        a = x1 - x0; b = x3 - x0; c = x0; d = y1 - y0; e = y3 - y0; f = y0; g = 0; k = 0;
    }else{
        const den = dx1 * dy2 - dx2 * dy1;
        g = (dx3 * dy2 - dx2 * dy3) / den;
        k = (dx1 * dy3 - dx3 * dy1) / den;
        a = x1 - x0 + g * x1; b = x3 - x0 + k * x3; c = x0;
        d = y1 - y0 + g * y1; e = y3 - y0 + k * y3; f = y0;
    }
    const m = { a: a / w, b: b / h, c, d: d / w, e: e / h, f, g: g / w, k: k / h };
    m.apply = (X, Y) => {
        const z = m.g * X + m.k * Y + 1;
        return [(m.a * X + m.b * Y + m.c) / z, (m.d * X + m.e * Y + m.f) / z];
    };
    m.css = `matrix3d(${m.a},${m.d},0,${m.g},${m.b},${m.e},0,${m.k},0,0,1,0,${m.c},${m.f},0,1)`;
    return m;
}

// de onde cada componente sai no layout compacto do holograma (coordenadas lógicas LW × LH)
const ORIGINS_IN_HOLO = [
    [".crmx-side", [16, 30, 210, 870]],
    [".crmx-goal", [26, 760, 190, 140]],
    [".crmx-head", [480, 110, 880, 76]],
    [".crmx-close", [1170, 44, 176, 40]],
    [".crmx-titlebar", [286, 200, 760, 70]],
    [".crmx-kpi:nth-child(1)", [286, 300, 340, 170]],
    [".crmx-kpi:nth-child(2)", [656, 300, 340, 170]],
    [".crmx-kpi:nth-child(3)", [1026, 300, 340, 170]],
    [".crmx-kpi:nth-child(4)", [1250, 300, 116, 170]],
    [".crmx-section-head", [286, 500, 600, 44]],
    [".crmx-col:nth-child(1)", [286, 556, 255, 276]],
    [".crmx-col:nth-child(2)", [561, 556, 255, 276]],
    [".crmx-col:nth-child(3)", [836, 556, 255, 276]],
    [".crmx-col:nth-child(4)", [1111, 556, 255, 276]],
    [".crmx-panel:nth-child(1)", [520, 836, 360, 60]],
    [".crmx-panel:nth-child(2)", [880, 836, 240, 60]],
    [".crmx-panel:nth-child(3)", [1120, 836, 250, 60]]
];

export function createCrmProjection({ state, holo, reducedMotion }){

    const gsap = window.gsap;
    const dashboard = holo.dashboard;

    // estilos da camada (arquivo próprio, ao lado deste módulo)
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = new URL("./projection.css", import.meta.url).href;
    const styled = new Promise((resolve) => {
        link.addEventListener("load", resolve, { once: true });
        link.addEventListener("error", resolve, { once: true });
    });
    document.head.appendChild(link);

    // ---- marcação (uma vez) ----
    const root = document.createElement("div");
    root.className = "crmx";
    root.hidden = true;
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-labelledby", "crmx-title");
    root.innerHTML = `
        <div class="crmx-backdrop"></div>
        <canvas class="crmx-particles" aria-hidden="true"></canvas>
        <div class="crmx-stage">
            <div class="crmx-glass" aria-hidden="true"></div>
            <canvas class="crmx-snapshot" aria-hidden="true"></canvas>
            <div class="crmx-ui">
                <aside class="crmx-side">
                    <div class="crmx-brand"><b>[03]</b><strong>CRM</strong><span>ONLINE</span></div>
                    <nav class="crmx-nav" aria-label="Seções do CRM">
                        <div class="crmx-logo">${icon("logo")}GapCore</div>
                        <button type="button" data-view="overview" aria-current="page">${icon("home")}Visão geral</button>
                        <button type="button" data-view="deals">${icon("deals")}Negociações</button>
                        <button type="button" data-view="activity">${icon("activity")}Atividades<span class="crmx-badge" data-role="activity-badge" hidden></span></button>
                    </nav>
                    <section class="crmx-goal" aria-label="Meta mensal (demonstração)">
                        <h3>Meta mensal</h3>
                        <div class="crmx-goal-row">
                            <div class="crmx-goal-ring"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="none" stroke="rgba(180,140,255,.18)" stroke-width="10"/><circle data-role="goal-arc" cx="50" cy="50" r="42" fill="none" stroke="url(#crmx-goal-grad)" stroke-width="10" stroke-linecap="round" stroke-dasharray="0 264"/><defs><linearGradient id="crmx-goal-grad"><stop offset="0" stop-color="#45e3ff"/><stop offset="1" stop-color="#9d6bff"/></linearGradient></defs></svg><b data-role="goal-pct">0%</b></div>
                            <div><strong data-role="goal-value">R$ 0</strong><small>de ${brl(GOAL)} (demonstração)</small></div>
                        </div>
                    </section>
                </aside>
                <div class="crmx-main">
                    <header class="crmx-head">
                        <div class="crmx-search">
                            ${icon("search")}
                            <input type="search" placeholder="Buscar negociações por número, origem ou etapa..." aria-label="Buscar negociações" autocomplete="off">
                            <kbd>Ctrl</kbd><kbd>K</kbd>
                            <div class="crmx-results" role="listbox" hidden></div>
                        </div>
                        <div class="crmx-tools">
                            <button class="crmx-icon" type="button" data-pop="notes" aria-label="Notificações" aria-expanded="false">${icon("bell")}<span class="crmx-badge" data-role="notes-badge" hidden></span></button>
                            <button class="crmx-icon" type="button" data-pop="help" aria-label="Sobre esta demonstração" aria-expanded="false">${icon("help")}</button>
                            <button class="crmx-icon" type="button" data-pop="settings" aria-label="Ajustes" aria-expanded="false">${icon("settings")}</button>
                        </div>
                        <button class="crmx-icon crmx-close" type="button" aria-label="Fechar e voltar ao holograma">${icon("close")}</button>
                    </header>
                    <section class="crmx-titlebar">
                        <div>
                            <h1 id="crmx-title" tabindex="-1">Pipeline Comercial <span class="crmx-demo">DEMONSTRAÇÃO</span></h1>
                            <p>Visão completa das negociações, indicadores e atividades do funil.</p>
                        </div>
                        <div class="crmx-actions">
                            <label class="crmx-select"><span hidden>Período do gráfico</span><select data-role="period" aria-label="Período do gráfico"><option value="7">Últimos 7 dias</option><option value="14" selected>Últimos 14 dias</option><option value="30">Últimos 30 dias</option></select></label>
                            <button class="crmx-primary" type="button" data-role="new">${icon("plus")}Nova negociação</button>
                        </div>
                    </section>
                    <div class="crmx-view" data-view-panel="overview">
                        <div class="crmx-kpis"></div>
                        <div class="crmx-section-head">
                            <h2>Funil de negociações</h2>
                            <label class="crmx-select"><select data-role="origin" aria-label="Filtrar por origem"><option value="">Origem: todas</option>${ORIGINS.map((o) => `<option value="${o}">Origem: ${o}</option>`).join("")}</select></label>
                            <div class="crmx-toggle" role="group" aria-label="Visualização do funil">
                                <button type="button" data-layout="grid" aria-pressed="true" aria-label="Colunas">${icon("grid")}</button>
                                <button type="button" data-layout="list" aria-pressed="false" aria-label="Lista">${icon("list")}</button>
                            </div>
                        </div>
                        <div class="crmx-funnel"></div>
                        <div class="crmx-bottom">
                            <section class="crmx-panel"><h2 data-role="chart-title">Evolução</h2><div class="crmx-chart"><svg data-role="chart" role="img" aria-label="Gráfico de evolução"></svg><div class="crmx-tip" hidden></div></div></section>
                            <section class="crmx-panel"><h2>Origem das negociações</h2><div class="crmx-donut"><div class="crmx-donut-ring"><svg viewBox="0 0 120 120" data-role="donut"></svg><b><span data-role="donut-total">0</span><small>negociações</small></b></div><ul class="crmx-legend" data-role="legend"></ul></div></section>
                            <section class="crmx-panel"><h2>${icon("bolt")}Atividades recentes</h2><ul class="crmx-activity" data-role="recent"></ul></section>
                        </div>
                    </div>
                    <div class="crmx-view" data-view-panel="deals" hidden><div class="crmx-scroll" data-role="deals-table"></div></div>
                    <div class="crmx-view" data-view-panel="activity" hidden><div class="crmx-scroll"><ul class="crmx-activity" data-role="all-activity"></ul></div></div>
                    <div class="crmx-pop" hidden></div>
                </div>
            </div>
        </div>`;
    document.body.appendChild(root);

    const $ = (selector, scope = root) => scope.querySelector(selector);
    const $$ = (selector, scope = root) => [...scope.querySelectorAll(selector)];
    const stage = $(".crmx-stage");
    const backdrop = $(".crmx-backdrop");
    const particles = $(".crmx-particles");
    const pctx = particles.getContext("2d");
    const snapshot = $(".crmx-snapshot");
    snapshot.width = dashboard.canvas.width;
    snapshot.height = dashboard.canvas.height;
    const sctx = snapshot.getContext("2d");
    const glass = $(".crmx-glass");
    const ui = $(".crmx-ui");
    const funnel = $(".crmx-funnel");
    const pop = $(".crmx-pop");
    const results = $(".crmx-results");
    const search = $(".crmx-search input");
    const chartSvg = $("[data-role=chart]");
    const tip = $(".crmx-tip");

    // ---- estado da interface ----
    const view = { page: "overview", metric: 0, period: 14, origin: "", layout: "grid", seenActivity: state.activities.length ? state.activities[0].id : 0 };
    let phase = "closed";        // closed | opening | open | closing
    let timeline = null;
    let size = { w: DESIGN.w, h: DESIGN.h };
    let fit = { x: 0, y: 0, s: 1 };
    let flips = [];              // { el, from } da reorganização
    let animations = [];
    let returnFocus = null;
    let session = null;          // ouvintes globais com a projeção aberta
    let dirty = { columns: true, side: true, chart: true, kpis: true, activity: true };
    let lastSecond = -1;
    let ghost = null;            // negociação em movimento automático
    const cardEls = new Map();

    // ---- glass (moldura chanfrada com brilho) ----
    const paintGlass = () => {
        const { w, h } = size;
        const c = 46;
        const path = `M${c} 0 H${w * 0.42} L${w * 0.42 + 26} 18 H${w - c - 120} L${w - c - 94} 0 H${w - c} L${w} ${c} V${h - c} L${w - c} ${h} H${w * 0.6} L${w * 0.6 - 26} ${h - 16} H${c + 160} L${c + 134} ${h} H${c} L0 ${h - c} V${c} Z`;
        glass.innerHTML = `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">
            <defs>
                <linearGradient id="crmx-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="rgba(18,10,38,.93)"/><stop offset=".6" stop-color="rgba(9,5,22,.94)"/><stop offset="1" stop-color="rgba(14,7,32,.95)"/></linearGradient>
                <linearGradient id="crmx-edge" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#a066ff"/><stop offset=".55" stop-color="#b48cff"/><stop offset="1" stop-color="#8fe9ff"/></linearGradient>
                <pattern id="crmx-grid" width="48" height="48" patternUnits="userSpaceOnUse"><path d="M48 0H0V48" fill="none" stroke="rgba(150,120,255,.05)"/></pattern>
            </defs>
            <path d="${path}" fill="url(#crmx-fill)"/>
            <path d="${path}" fill="url(#crmx-grid)"/>
            <path d="${path}" fill="none" stroke="url(#crmx-edge)" stroke-width="16" opacity=".12"/>
            <path d="${path}" fill="none" stroke="url(#crmx-edge)" stroke-width="7" opacity=".28"/>
            <path d="${path}" fill="none" stroke="url(#crmx-edge)" stroke-width="2.4"/>
            <path d="M0 ${c + 70} V${c} L${c} 0 H${c + 70} M${w - c - 70} ${h} H${w - c} L${w} ${h - c} V${h - c - 70}" fill="none" stroke="#efe4ff" stroke-width="4" stroke-linecap="round"/>
            <path d="M${w * 0.42 + 40} 6 H${w * 0.42 + 220}" stroke="rgba(126,240,255,.85)" stroke-width="2"/>
        </svg>`;
    };

    // ---- composição: palco e encaixe na tela ----
    const layout = () => {
        const vw = window.innerWidth, vh = window.innerHeight;
        const compact = vw < 1000 || vh < 620;
        root.classList.toggle("is-compact", compact);
        size = compact ? { w: vw, h: vh } : { ...DESIGN };
        stage.style.width = `${size.w}px`;
        stage.style.height = `${size.h}px`;
        const s = compact ? 1 : Math.min((vw * 0.965) / size.w, (vh * 0.95) / size.h);
        fit = { s, x: (vw - size.w * s) / 2, y: (vh - size.h * s) / 2 };
        particles.width = Math.round(vw * Math.min(1.5, window.devicePixelRatio || 1));
        particles.height = Math.round(vh * Math.min(1.5, window.devicePixelRatio || 1));
        paintGlass();
    };
    const finalQuad = () => {
        const { x, y, s } = fit;
        const W = size.w * s, H = size.h * s;
        return [[x, y], [x + W, y], [x + W, y + H], [x, y + H]];
    };
    const settleTransform = () => {
        stage.style.transform = `translate(${fit.x}px, ${fit.y}px) scale(${fit.s})`;
    };

    // ---- dados → DOM ----
    const kpiEls = [];
    const buildKpis = () => {
        const box = $(".crmx-kpis");
        box.innerHTML = state.kpis.map((k, i) => `
            <button class="crmx-kpi" type="button" data-kpi="${i}" aria-pressed="${i === view.metric}">
                <span class="crmx-kpi-head"><i style="background:linear-gradient(135deg, ${k.tint[0]}, ${k.tint[1]})">${icon(k.icon)}</i>${esc(k.label)}</span>
                <span class="crmx-kpi-value"><strong></strong><em>${esc(k.delta)}</em></span>
                <svg class="crmx-spark" viewBox="0 0 300 38" preserveAspectRatio="none" aria-hidden="true"></svg>
            </button>`).join("");
        kpiEls.length = 0;
        $$(".crmx-kpi", box).forEach((el, i) => kpiEls.push({ el, value: $("strong", el), spark: $("svg", el), text: "" }));
    };
    const sparkPath = (series, w, h, pad = 4) => {
        const lo = Math.min(...series), hi = Math.max(...series);
        const step = w / (series.length - 1);
        const pts = series.map((v, i) => [i * step, h - pad - ((v - lo) / (hi - lo || 1)) * (h - 2 * pad)]);
        return { line: pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" "), pts };
    };
    const renderSparks = () => {
        state.kpis.forEach((k, i) => {
            const { line } = sparkPath(k.history.slice(-14), 300, 38);
            const color = i === 3 ? "#46e3a0" : "#c89bff";
            kpiEls[i].spark.innerHTML = `<defs><linearGradient id="crmx-sg${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".45"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs><path d="${line} L300 38 L0 38 Z" fill="url(#crmx-sg${i})"/><path d="${line}" fill="none" stroke="${color}" stroke-width="2.4" vector-effect="non-scaling-stroke"/>`;
            kpiEls[i].el.setAttribute("aria-pressed", String(i === view.metric));
        });
    };
    buildKpis();
    const renderKpiValues = () => {
        state.kpis.forEach((k, i) => {
            const text = k.fmt(k.shown);
            if(kpiEls[i] && kpiEls[i].text !== text){
                kpiEls[i].text = text;
                kpiEls[i].value.textContent = text;
            }
        });
    };

    const age = (card) => {
        const s = state.clock - card.created;
        if(s < 60) return "agora";
        if(s < 3600) return `há ${Math.floor(s / 60)} min`;
        return `há ${Math.floor(s / 3600)} h`;
    };
    const visible = (card) => !view.origin || card.origin === view.origin;
    const cardHtml = (card) => `
        <div><b>Negociação #${card.number}</b><small>${brl(card.value)} · ${esc(card.origin)} · ${age(card)}</small></div>
        ${card.won ? `<span class="crmx-check" aria-label="Ganha">${icon("check")}</span>` : `<button class="crmx-dots" type="button" aria-label="Ações da negociação #${card.number}">${icon("dots")}</button>`}`;
    const cardEl = (card) => {
        let el = cardEls.get(card.id);
        if(!el){
            el = document.createElement("div");
            el.className = "crmx-card";
            el.tabIndex = 0;
            el.setAttribute("role", "button");
            el.dataset.card = card.id;
            cardEls.set(card.id, el);
        }
        const won = card.won;
        el.classList.toggle("is-won", won);
        const html = cardHtml(card);
        if(el._html !== html){
            el._html = html;
            el.innerHTML = html;
        }
        el.setAttribute("aria-label", `Negociação #${card.number}, ${brl(card.value)}, ${STAGES[card.stage]}${won ? ", ganha" : ""}`);
        return el;
    };

    const buildFunnel = () => {
        funnel.innerHTML = STAGES.map((name, i) => `
            <section class="crmx-col" data-stage="${i}" aria-label="${name}">
                <div class="crmx-col-head"><i>${icon(STAGE_ICONS[i])}</i><h3></h3><span></span></div>
                <div class="crmx-list"></div>
                <button class="crmx-add" type="button" data-add="${i}">${icon("plus")}Adicionar negociação</button>
            </section>`).join("");
    };

    const renderColumns = () => {
        if(view.layout === "list"){
            renderTable(funnel);
            return;
        }
        if(!$(".crmx-col", funnel)) buildFunnel();
        // FLIP: posições antes
        const before = new Map();
        for(const [id, el] of cardEls) if(el.isConnected) before.set(id, el.getBoundingClientRect());
        const keep = new Set();
        $$(".crmx-col", funnel).forEach((col, i) => {
            const list = state.columns[i].filter(visible);
            $("h3", col).textContent = `${STAGES[i]} (${view.origin ? `${list.length} de ${state.columns[i].length}` : list.length})`;
            $(".crmx-col-head span", col).textContent = brl(list.reduce((s, c) => s + c.value, 0));
            const box = $(".crmx-list", col);
            list.forEach((card, k) => {
                const el = cardEl(card);
                keep.add(card.id);
                if(box.children[k] !== el) box.insertBefore(el, box.children[k] || null);
            });
            while(box.children.length > list.length) box.lastElementChild.remove();
        });
        for(const [id, el] of cardEls){
            if(!keep.has(id)){
                el.remove();
                if(!state.find(id)) cardEls.delete(id);
            }
        }
        if(reducedMotion || phase !== "open") return;
        const scale = fit.s || 1;
        for(const id of keep){
            const el = cardEls.get(id);
            const prev = before.get(id);
            const next = el.getBoundingClientRect();
            if(!prev){
                el.animate([{ opacity: 0, transform: "translateY(-10px)" }, { opacity: 1, transform: "none" }], { duration: 380, easing: "cubic-bezier(.2,.7,.2,1)" });
                continue;
            }
            const dx = (prev.left - next.left) / scale, dy = (prev.top - next.top) / scale;
            if(Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5){
                el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(.2,.7,.2,1)" });
            }
        }
    };

    const renderTable = (box) => {
        const rows = state.columns.flatMap((list) => list.filter(visible));
        box.innerHTML = `<table class="crmx-table"><thead><tr><th>Negociação</th><th>Etapa</th><th>Valor</th><th>Origem</th><th>Criada</th><th>Ação</th></tr></thead><tbody>${rows.map((card) => `
            <tr><td>#${card.number}</td><td><span class="crmx-pill${card.won ? " is-won" : ""}">${STAGES[card.stage]}${card.won ? " · ganha" : ""}</span></td><td>${brl(card.value)}</td><td>${esc(card.origin)}</td><td>${age(card)}</td>
            <td>${card.stage < 3 ? `<button type="button" data-advance="${card.id}">Avançar</button>` : `<button type="button" data-archive="${card.id}">Arquivar</button>`}</td></tr>`).join("")}</tbody></table>`;
    };

    const renderChart = () => {
        const box = chartSvg.parentElement;
        const w = Math.max(200, box.clientWidth), h = Math.max(120, box.clientHeight);
        const kpi = state.kpis[view.metric];
        const series = kpi.history.slice(-view.period);
        const padL = 46, padB = 26, padT = 10, padR = 12;
        const lo = Math.min(...series), hi = Math.max(...series);
        const range = hi - lo || 1;
        const x = (i) => padL + (i / (series.length - 1)) * (w - padL - padR);
        const y = (v) => padT + (1 - (v - lo) / range) * (h - padT - padB);
        const line = series.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
        const fmtAxis = (v) => (kpi.unit > 1 ? `${(v).toFixed(0)}k` : view.metric === 2 ? `${v.toFixed(0)}%` : v.toFixed(0));
        const ticks = [0, 0.5, 1].map((t) => lo + t * range);
        const labels = series.map((_, i) => i).filter((i) => i === series.length - 1 || (series.length - 1 - i) % Math.ceil(series.length / 5) === 0);
        chartSvg.setAttribute("viewBox", `0 0 ${w} ${h}`);
        chartSvg.innerHTML = `
            <defs><linearGradient id="crmx-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b06bff" stop-opacity=".5"/><stop offset="1" stop-color="#b06bff" stop-opacity="0"/></linearGradient></defs>
            ${ticks.map((v) => `<line x1="${padL}" x2="${w - padR}" y1="${y(v)}" y2="${y(v)}" stroke="rgba(180,150,255,.12)"/><text x="${padL - 8}" y="${y(v) + 4}" text-anchor="end">${fmtAxis(v)}</text>`).join("")}
            ${labels.map((i) => `<text x="${x(i)}" y="${h - 6}" text-anchor="middle">${series.length - 1 - i === 0 ? "hoje" : `-${series.length - 1 - i}d`}</text>`).join("")}
            <path d="${line} L${x(series.length - 1)} ${h - padB} L${padL} ${h - padB} Z" fill="url(#crmx-area)"/>
            <path d="${line}" fill="none" stroke="#c89bff" stroke-width="3" stroke-linejoin="round"/>
            ${series.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="${i === series.length - 1 ? 5 : 3}" fill="${i === series.length - 1 ? "#7ef0ff" : "#c89bff"}"/>`).join("")}
            <line data-role="cross" x1="0" x2="0" y1="${padT}" y2="${h - padB}" stroke="rgba(126,240,255,.7)" stroke-dasharray="4 4" visibility="hidden"/>`;
        chartSvg._geom = { x, y, series, kpi };
        $("[data-role=chart-title]").textContent = `Evolução — ${kpi.label}`;
    };

    const renderDonut = () => {
        const all = state.columns.flat();
        const counts = ORIGINS.map((o) => all.filter((c) => c.origin === o).length);
        const total = all.length || 1;
        const r = 48, len = 2 * Math.PI * r;
        let acc = 0;
        $("[data-role=donut]").innerHTML = counts.map((n, i) => {
            const part = (n / total) * len;
            const seg = `<circle data-origin="${ORIGINS[i]}" cx="60" cy="60" r="${r}" fill="none" stroke="${ORIGIN_COLORS[i]}" stroke-width="${view.origin === ORIGINS[i] ? 18 : 13}" stroke-dasharray="${Math.max(0, part - 2)} ${len}" stroke-dashoffset="${-acc}" opacity="${view.origin && view.origin !== ORIGINS[i] ? 0.35 : 1}"><title>${ORIGINS[i]}: ${n}</title></circle>`;
            acc += part;
            return seg;
        }).join("");
        $("[data-role=donut-total]").textContent = String(all.length);
        $("[data-role=legend]").innerHTML = counts.map((n, i) => `<li><button type="button" data-origin="${ORIGINS[i]}" aria-pressed="${view.origin === ORIGINS[i]}"><i style="background:${ORIGIN_COLORS[i]}"></i>${ORIGINS[i]}<span>${Math.round((n / total) * 100)}%</span></button></li>`).join("");
    };

    const ACT_ICON = { won: "check", lead: "user", proposal: "file", advance: "arrow", archive: "archive" };
    const relTime = (time) => {
        const s = state.clock - time;
        if(s < 45) return "agora";
        if(s < 3600) return `há ${Math.max(1, Math.round(s / 60))} min`;
        return `há ${Math.round(s / 3600)} h`;
    };
    const activityHtml = (a, fresh) => `<li data-type="${a.type}"${fresh ? " class=\"is-new\"" : ""}><button type="button" data-goto="${a.card || ""}"><i>${icon(ACT_ICON[a.type] || "bolt")}</i><span><b>${esc(a.text)}</b><small>${esc(a.detail)}</small></span><time>${relTime(a.time)}</time></button></li>`;
    let lastActivityTop = 0;
    const renderActivity = () => {
        const top = state.activities[0] ? state.activities[0].id : 0;
        const fresh = (a) => a.id > lastActivityTop && lastActivityTop !== 0;
        $("[data-role=recent]").innerHTML = state.activities.slice(0, 6).map((a) => activityHtml(a, fresh(a))).join("");
        $("[data-role=all-activity]").innerHTML = state.activities.map((a) => activityHtml(a, false)).join("");
        lastActivityTop = top;
        const unseen = state.activities.filter((a) => a.id > view.seenActivity).length;
        for(const badge of $$("[data-role=notes-badge], [data-role=activity-badge]")){
            badge.hidden = unseen === 0;
            badge.textContent = String(unseen);
        }
    };

    const renderSide = () => {
        const pct = clamp(state.wonTotal / GOAL, 0, 1);
        $("[data-role=goal-arc]").setAttribute("stroke-dasharray", `${(pct * 264).toFixed(1)} 264`);
        $("[data-role=goal-pct]").textContent = `${Math.round(pct * 100)}%`;
        $("[data-role=goal-value]").textContent = brl(state.wonTotal);
    };

    const renderAll = () => {
        renderSparks();
        renderKpiValues();
        renderColumns();
        renderDonut();
        renderActivity();
        renderSide();
        if(view.page === "deals") renderTable($("[data-role=deals-table]"));
        renderChart();
        dirty = { columns: false, side: false, chart: false, kpis: false, activity: false };
    };

    // ---- negociação em movimento automático (arraste com rastro e cursor, como no holograma) ----
    const stageRect = (el) => {
        const s = stage.getBoundingClientRect();
        const r = el.getBoundingClientRect();
        const k = fit.s || 1;
        return { x: (r.left - s.left) / k, y: (r.top - s.top) / k, w: r.width / k, h: r.height / k };
    };
    const startGhost = (card, index) => {
        endGhost();
        // só com a projeção aberta: no voo o palco está em perspectiva (posições não valem)
        if(phase !== "open" || view.page !== "overview" || view.layout !== "grid") return;
        const source = cardEls.get(card.id);
        const from = source && source.isConnected ? stageRect(source) : null;
        const col = $(`.crmx-col[data-stage="${card.stage}"] .crmx-list`, funnel);
        const fallback = col ? stageRect(col) : null;
        const start = from || (fallback && { x: fallback.x, y: fallback.y + Math.min(index, 3) * 66, w: fallback.w - 8, h: 58 });
        if(!start) return;
        const el = document.createElement("div");
        el.className = "crmx-card crmx-ghost";
        el.innerHTML = `<div><b>Negociação #${card.number}</b><small>${brl(card.value)} · ${esc(card.origin)}</small></div><span style="position:absolute;right:-6px;bottom:-16px;width:26px;height:26px;color:#fff;filter:drop-shadow(0 2px 3px rgba(40,10,90,.8))">${icon("cursor")}</span>`;
        el.style.width = `${start.w}px`;
        const trail = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        trail.setAttribute("class", "crmx-trail");
        ui.append(trail, el);
        ghost = { card, start, el, trail };
    };
    const endGhost = () => {
        if(!ghost) return;
        ghost.el.remove();
        ghost.trail.remove();
        ghost = null;
    };
    const updateGhost = () => {
        const moving = state.moving;
        if(!ghost || !moving || moving.card !== ghost.card) return;
        const col = $(`.crmx-col[data-stage="${moving.to}"] .crmx-list`, funnel);
        if(!col) return;
        const target = stageRect(col);
        const ui0 = stageRect(ui);
        const sx = ui.scrollLeft, sy = ui.scrollTop;
        const t = easeInOut(clamp(moving.t / MOVE));
        const x0 = ghost.start.x - ui0.x + sx, y0 = ghost.start.y - ui0.y + sy;
        const x1 = target.x - ui0.x + 2 + sx, y1 = target.y - ui0.y + 2 + sy;
        const cx = (x0 + x1) / 2, cy = Math.min(y0, y1) - 90;
        const q = (u, a, b, c) => (1 - u) * (1 - u) * a + 2 * (1 - u) * u * b + u * u * c;
        const X = q(t, x0, cx, x1), Y = q(t, y0, cy, y1);
        const lift = Math.sin(Math.PI * t);
        ghost.el.style.transform = `translate(${X}px, ${Y}px) rotate(${(-4 * lift).toFixed(2)}deg) scale(${1 + 0.05 * lift})`;
        const pts = [];
        for(let u = 0; u <= t; u += 0.04) pts.push(`${(q(u, x0, cx, x1) + ghost.start.w).toFixed(1)},${(q(u, y0, cy, y1) + 29).toFixed(1)}`);
        ghost.trail.innerHTML = pts.length > 1 ? `<polyline points="${pts.join(" ")}" fill="none" stroke="rgba(220,200,255,.8)" stroke-width="2.4" stroke-dasharray="7 8"/>` : "";
    };

    // ---- popover ----
    let popFor = null;
    const closePop = () => {
        if(pop.hidden) return;
        pop.hidden = true;
        if(popFor && popFor.setAttribute) popFor.setAttribute("aria-expanded", "false");
        popFor = null;
    };
    const openPop = (anchor, html) => {
        pop.innerHTML = html;
        pop.hidden = false;
        const main = $(".crmx-main");
        const a = anchor.getBoundingClientRect(), m = main.getBoundingClientRect();
        const k = fit.s || 1;
        let left = (a.left - m.left) / k + a.width / k / 2 - 180;
        let top = (a.bottom - m.top) / k + 10;
        const maxLeft = main.clientWidth - 370;
        left = clamp(left, 0, Math.max(0, maxLeft));
        if(top + pop.offsetHeight > main.clientHeight) top = Math.max(0, (a.top - m.top) / k - pop.offsetHeight - 10);
        pop.style.left = `${left}px`;
        pop.style.top = `${top}px`;
        popFor = anchor;
        if(anchor.hasAttribute("aria-expanded")) anchor.setAttribute("aria-expanded", "true");
        const first = pop.querySelector("button, input");
        if(first) first.focus({ preventScroll: true });
    };
    const showDetails = (card, anchor) => {
        const el = anchor || cardEls.get(card.id);
        if(!el) return;
        openPop(el, `
            <h3>Negociação #${card.number}</h3>
            <dl><dt>Etapa</dt><dd>${STAGES[card.stage]}${card.won ? " · ganha" : ""}</dd><dt>Valor</dt><dd>${brl(card.value)}</dd><dt>Origem</dt><dd>${esc(card.origin)}</dd><dt>Criada</dt><dd>${age(card)}</dd></dl>
            <div class="crmx-pop-actions">
                ${card.stage < 3 ? `<button type="button" data-advance="${card.id}">Avançar para ${STAGES[card.stage + 1]}</button>` : `<button type="button" data-archive="${card.id}">Arquivar</button>`}
                <button type="button" data-close-pop>Fechar</button>
            </div>`);
    };
    const highlight = (card) => {
        if(!card) return;
        setPage("overview");
        if(view.origin && card.origin !== view.origin){
            view.origin = "";
            $("[data-role=origin]").value = "";
            renderColumns();
            renderDonut();
        }
        if(!cardEls.get(card.id) || !cardEls.get(card.id).isConnected){
            dirty.columns = false;
            renderColumns();
        }
        const el = cardEls.get(card.id);
        if(!el) return;
        el.scrollIntoView({ block: "nearest" });
        el.classList.remove("is-hit");
        void el.offsetWidth;
        el.classList.add("is-hit");
        showDetails(card, el);
    };

    const setPage = (page) => {
        view.page = page;
        $$(".crmx-nav button").forEach((b) => {
            if(b.dataset.view === page) b.setAttribute("aria-current", "page");
            else b.removeAttribute("aria-current");
        });
        $$("[data-view-panel]").forEach((p) => { p.hidden = p.dataset.viewPanel !== page; });
        if(page === "deals") renderTable($("[data-role=deals-table]"));
        if(page === "activity"){
            view.seenActivity = state.activities[0] ? state.activities[0].id : 0;
            renderActivity();
        }
        if(page === "overview") requestAnimationFrame(renderChart);
        closePop();
    };

    // ---- busca ----
    const runSearch = () => {
        const q = search.value.trim().toLowerCase().replace(/^#/, "");
        if(!q){
            results.hidden = true;
            return;
        }
        const found = state.columns.flat().filter((c) => String(c.number).includes(q) || c.origin.toLowerCase().includes(q) || STAGES[c.stage].toLowerCase().includes(q) || String(c.value).includes(q.replace(/\D/g, "") || "§")).slice(0, 8);
        results.innerHTML = found.length
            ? found.map((c) => `<button type="button" role="option" data-goto="${c.id}"><span>Negociação #${c.number} · ${brl(c.value)}</span><small>${STAGES[c.stage]} · ${esc(c.origin)}</small></button>`).join("")
            : "<p>Nenhuma negociação encontrada.</p>";
        results.hidden = false;
    };

    // ---- interação (delegada) ----
    let drag = null;
    const onClick = (event) => {
        const t = event.target.closest("button, [data-card]");
        if(!t || !root.contains(t)) {
            if(!event.target.closest(".crmx-pop")) closePop();
            if(!event.target.closest(".crmx-search")) results.hidden = true;
            return;
        }
        if(t.matches(".crmx-close")){ close(); return; }
        if(t.dataset.view){ setPage(t.dataset.view); return; }
        if(t.dataset.kpi !== undefined){
            view.metric = Number(t.dataset.kpi);
            renderSparks();
            renderChart();
            return;
        }
        if(t.dataset.layout){
            view.layout = t.dataset.layout;
            $$(".crmx-toggle button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.layout === view.layout)));
            funnel.classList.toggle("is-list", view.layout === "list");
            funnel.innerHTML = "";
            cardEls.clear();
            renderColumns();
            return;
        }
        if(t.dataset.add !== undefined){
            const card = state.addDeal(Number(t.dataset.add));
            if(card) requestAnimationFrame(() => highlight(card));
            return;
        }
        if(t.dataset.role === "new"){
            const card = state.addDeal(0);
            if(card) requestAnimationFrame(() => highlight(card));
            return;
        }
        if(t.dataset.advance){ state.advance(t.dataset.advance); closePop(); return; }
        if(t.dataset.archive){ state.archive(t.dataset.archive); closePop(); return; }
        if(t.hasAttribute("data-close-pop")){ closePop(); return; }
        if(t.dataset.goto !== undefined){
            results.hidden = true;
            const card = state.find(t.dataset.goto);
            if(card) highlight(card);
            return;
        }
        if(t.dataset.origin !== undefined && t.closest(".crmx-legend")){
            setOrigin(view.origin === t.dataset.origin ? "" : t.dataset.origin);
            return;
        }
        if(t.dataset.pop){
            if(popFor === t){ closePop(); return; }
            if(t.dataset.pop === "notes"){
                view.seenActivity = state.activities[0] ? state.activities[0].id : 0;
                openPop(t, `<h3>Notificações</h3><ul class="crmx-activity">${state.activities.slice(0, 6).map((a) => activityHtml(a, false)).join("")}</ul>`);
                renderActivity();
            }else if(t.dataset.pop === "help"){
                openPop(t, "<h3>Sobre esta demonstração</h3><p>Este é o CRM do terminal [03] em modo de demonstração: as negociações, indicadores e atividades são simulados localmente, no navegador, e o funil se movimenta sozinho.</p><p>Arraste cards entre as etapas, avance negociações, filtre por origem e use a busca. Nada é enviado a nenhum servidor.</p><div class=\"crmx-pop-actions\"><button type=\"button\" data-close-pop>Entendi</button></div>");
            }else{
                openPop(t, `<h3>Ajustes</h3><label class="crmx-switch"><input type="checkbox" data-role="auto" ${state.settings.auto ? "checked" : ""}>Movimento automático do funil</label><p style="margin-top:10px">Com o movimento automático desligado, o funil só muda pelas suas ações.</p>`);
            }
            return;
        }
        if(t.matches(".crmx-dots")){
            const card = state.find(t.closest("[data-card]").dataset.card);
            if(card) showDetails(card, t.closest("[data-card]"));
            return;
        }
        if(t.dataset.card && !drag){
            const card = state.find(t.dataset.card);
            if(card) showDetails(card, t);
        }
    };
    const setOrigin = (origin) => {
        view.origin = origin;
        $("[data-role=origin]").value = origin;
        renderColumns();
        renderDonut();
    };
    const onChange = (event) => {
        const role = event.target.dataset.role;
        if(role === "period"){ view.period = Number(event.target.value); renderChart(); }
        else if(role === "origin") setOrigin(event.target.value);
        else if(role === "auto") state.setAuto(event.target.checked);
    };
    const onKey = (event) => {
        if(phase !== "open") return;
        if(event.key === "Escape"){
            event.preventDefault();
            if(!pop.hidden){ const back = popFor; closePop(); if(back && back.focus) back.focus(); return; }
            if(!results.hidden){ results.hidden = true; return; }
            close();
            return;
        }
        if((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k"){
            event.preventDefault();
            search.focus();
            return;
        }
        if(event.key === "Enter" && event.target.matches && event.target.matches(".crmx-card")){
            event.preventDefault();
            const card = state.find(event.target.dataset.card);
            if(card) showDetails(card, event.target);
            return;
        }
        if(event.key === "Enter" && event.target === search){
            // sem preventDefault o Enter seguiria para o botão que recebe o foco (avançaria a negociação)
            event.preventDefault();
            const first = $("button", results);
            if(first) first.click();
            return;
        }
        // foco preso na projeção
        if(event.key === "Tab"){
            const items = $$("button, input, select, [tabindex='0']").filter((el) => el.offsetParent !== null && !el.closest("[hidden]"));
            if(!items.length) return;
            const first = items[0], last = items[items.length - 1];
            if(event.shiftKey && document.activeElement === first){ event.preventDefault(); last.focus(); }
            else if(!event.shiftKey && document.activeElement === last){ event.preventDefault(); first.focus(); }
        }
    };

    // arrastar e soltar cards entre etapas
    const onPointerDown = (event) => {
        const el = event.target.closest(".crmx-card:not(.crmx-ghost)");
        if(!el || event.target.closest(".crmx-dots") || event.button !== 0 || view.layout !== "grid") return;
        drag = { el, id: el.dataset.card, x: event.clientX, y: event.clientY, active: false, pointer: event.pointerId };
    };
    const onPointerMove = (event) => {
        if(!drag || event.pointerId !== drag.pointer) return;
        const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
        if(!drag.active && Math.hypot(dx, dy) > 8){
            drag.active = true;
            drag.el.classList.add("is-dragging");
            const r = stageRect(drag.el);
            const g = drag.el.cloneNode(true);
            g.classList.remove("is-dragging");
            g.classList.add("crmx-ghost");
            g.style.width = `${r.w}px`;
            ui.appendChild(g);
            drag.ghost = g;
            drag.origin = r;
            closePop();
        }
        if(!drag.active) return;
        const k = fit.s || 1, ui0 = stageRect(ui);
        drag.ghost.style.transform = `translate(${drag.origin.x - ui0.x + ui.scrollLeft + dx / k}px, ${drag.origin.y - ui0.y + ui.scrollTop + dy / k}px) rotate(-2deg)`;
        const over = document.elementFromPoint(event.clientX, event.clientY);
        const col = over && over.closest(".crmx-col");
        $$(".crmx-col", funnel).forEach((c) => c.classList.toggle("is-drop", c === col));
    };
    const onPointerUp = (event) => {
        if(!drag || event.pointerId !== drag.pointer) return;
        const d = drag;
        drag = null;
        if(!d.active) return;
        d.ghost.remove();
        d.el.classList.remove("is-dragging");
        $$(".crmx-col", funnel).forEach((c) => c.classList.remove("is-drop"));
        const over = document.elementFromPoint(event.clientX, event.clientY);
        const col = over && over.closest(".crmx-col");
        if(col) state.moveTo(d.id, Number(col.dataset.stage));
        // o clique que segue o arraste não abre detalhes
        const swallow = (e) => { e.stopPropagation(); };
        root.addEventListener("click", swallow, { capture: true, once: true });
        setTimeout(() => root.removeEventListener("click", swallow, { capture: true }), 0);
    };
    const onChartMove = (event) => {
        const g = chartSvg._geom;
        if(!g) return;
        const r = chartSvg.getBoundingClientRect();
        const k = r.width / chartSvg.viewBox.baseVal.width || 1;
        const X = (event.clientX - r.left) / k;
        let best = 0;
        g.series.forEach((_, i) => { if(Math.abs(g.x(i) - X) < Math.abs(g.x(best) - X)) best = i; });
        const v = g.series[best];
        const cross = $("[data-role=cross]", chartSvg);
        cross.setAttribute("x1", g.x(best));
        cross.setAttribute("x2", g.x(best));
        cross.setAttribute("visibility", "visible");
        const value = g.kpi.unit > 1 ? brl(v * g.kpi.unit) : view.metric === 2 ? `${v.toFixed(1)}%` : `${Math.round(v)}`;
        const days = g.series.length - 1 - best;
        tip.innerHTML = `<b>${value}</b>${days === 0 ? "hoje" : `há ${days} dia${days > 1 ? "s" : ""}`}`;
        tip.style.left = `${g.x(best)}px`;
        tip.style.top = `${g.y(v)}px`;
        tip.hidden = false;
    };
    const onChartLeave = () => {
        tip.hidden = true;
        const cross = $("[data-role=cross]", chartSvg);
        if(cross) cross.setAttribute("visibility", "hidden");
    };
    const onDonutClick = (event) => {
        const seg = event.target.closest("circle[data-origin]");
        if(seg) setOrigin(view.origin === seg.dataset.origin ? "" : seg.dataset.origin);
    };

    root.addEventListener("click", onClick);
    root.addEventListener("change", onChange);
    root.addEventListener("pointerdown", onPointerDown);
    root.addEventListener("pointermove", onPointerMove);
    root.addEventListener("pointerup", onPointerUp);
    root.addEventListener("pointercancel", onPointerUp);
    search.addEventListener("input", runSearch);
    chartSvg.addEventListener("pointermove", onChartMove);
    chartSvg.addEventListener("pointerleave", onChartLeave);
    $("[data-role=donut]").addEventListener("click", onDonutClick);

    // eventos do estado → o que precisa redesenhar (no próximo quadro)
    const offState = [
        state.on("move-start", ({ card, index }) => { if(phase !== "closed"){ startGhost(card, index); dirty.columns = true; } }),
        state.on("move-end", ({ to }) => {
            endGhost();
            dirty.columns = dirty.side = dirty.chart = dirty.kpis = dirty.activity = true;
            if(phase === "open"){
                const col = $(`.crmx-col[data-stage="${to}"]`, funnel);
                if(col){ col.classList.add("is-flash"); setTimeout(() => col.classList.remove("is-flash"), 900); }
            }
        }),
        state.on("change", () => { dirty.columns = dirty.side = dirty.chart = dirty.kpis = dirty.activity = true; })
    ];

    // ---- transição ----
    // tela pequena: a interface inteira se revela sobre o retrato (uma camada só, promovida na
    // pré-rolagem) — reorganizar componentes dentro do contêiner de rolagem em perspectiva custa caro
    const compact = () => root.classList.contains("is-compact");
    const measureFlips = () => {
        stage.style.transform = "none";
        const base = stage.getBoundingClientRect();
        flips = [];
        if(compact()) return;
        for(const [selector, [hx, hy, hw, hh]] of ORIGINS_IN_HOLO){
            const el = $(selector, stage);
            if(!el || el.offsetParent === null) continue;
            const r = el.getBoundingClientRect();
            const fx = (hx / LW) * size.w, fy = (hy / LH) * size.h, fw = (hw / LW) * size.w, fh = (hh / LH) * size.h;
            const x = r.left - base.left, y = r.top - base.top;
            flips.push({ el, from: `translate(${(fx - x).toFixed(1)}px, ${(fy - y).toFixed(1)}px) scale(${(fw / r.width).toFixed(4)}, ${(fh / r.height).toFixed(4)})` });
        }
    };
    const promote = (on) => {
        for(const { el } of flips) el.style.willChange = on ? "transform, opacity" : "";
    };
    const runFlips = (forward, total) => {
        for(const a of animations) a.cancel();
        promote(true);
        animations = flips.map(({ el, from }, i) => {
            const order = forward ? i : flips.length - 1 - i;
            const delay = forward ? total * (0.34 + order * 0.018) : total * order * 0.012;
            const duration = forward ? total * 0.46 : total * 0.36;
            // 0,01 (não 0): uma camada transparente perde a rasterização e teria de ser refeita no voo
            const frames = [{ transform: from, opacity: 0.01, transformOrigin: "0 0" }, { transform: "none", opacity: 1, transformOrigin: "0 0" }];
            return el.animate(forward ? frames : frames.slice().reverse(), { duration: duration * 1000, delay: delay * 1000, easing: forward ? "cubic-bezier(.16,.84,.24,1)" : "cubic-bezier(.6,0,.8,.4)", fill: "both" });
        });
    };
    const clearFlips = () => {
        for(const a of animations) a.cancel();
        animations = [];
        promote(false);
    };

    // campo de pixels: uma célula por bloco do palco, do terminal até o seu lugar na projeção
    const CELLS = { cols: 40, rows: 22 };
    const cells = [];
    for(let r = 0; r < CELLS.rows; r++){
        for(let c = 0; c < CELLS.cols; c++){
            const u = (c + 0.5) / CELLS.cols, v = (r + 0.5) / CELLS.rows;
            cells.push({ u, v, delay: 0.62 * u + 0.25 * hash(c * 31 + r * 7) + 0.13 * Math.abs(v - 0.5), tint: hash(c * 13 + r * 17) > 0.5 });
        }
    }
    const drawParticles = (k, from, to, forward, final = to) => {
        const dpr = particles.width / window.innerWidth;
        pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        pctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        if(k <= 0 || k >= 1) return;
        pctx.globalCompositeOperation = "lighter";
        const { w, h } = size;
        for(const cell of cells){
            const d = forward ? cell.delay : 1 - cell.delay;
            const lp = clamp((k - d * 0.55) / 0.45);
            if(lp <= 0 || lp >= 1) continue;
            const e = easeInOut(lp);
            const [sx, sy] = from.apply(cell.u * w, cell.v * h);
            const [ax, ay] = to.apply(cell.u * w, cell.v * h);
            const [fx, fy] = final.apply(cell.u * w, cell.v * h);
            const tx = lerp(ax, fx, 0.45), ty = lerp(ay, fy, 0.45);
            const a = forward ? e : 1 - e;
            const x = lerp(sx, tx, a), y = lerp(sy, ty, a) - Math.sin(Math.PI * lp) * 14 * (cell.v - 0.5);
            const back = clamp(lp - 0.09);
            const ab = forward ? easeInOut(back) : 1 - easeInOut(back);
            const px = lerp(sx, tx, ab), py = lerp(sy, ty, ab);
            const alpha = Math.sin(Math.PI * lp) * 0.85;
            const sz = lerp(3, 8, Math.sin(Math.PI * lp));
            const color = cell.tint ? "126,240,255" : "190,140,255";
            pctx.strokeStyle = `rgba(${color},${alpha * 0.35})`;
            pctx.lineWidth = sz * 0.5;
            pctx.beginPath();
            pctx.moveTo(px, py);
            pctx.lineTo(x, y);
            pctx.stroke();
            pctx.fillStyle = `rgba(${color},${alpha})`;
            pctx.fillRect(x - sz / 2, y - sz / 2, sz, sz);
        }
        pctx.globalCompositeOperation = "source-over";
    };

    // um quadro da transição: t 0 (sobre a face) … 1 (projeção completa)
    let lastForward = true;
    const frameTransition = (t, forward) => {
        lastForward = forward;
        const face = holo.quad();
        const target = finalQuad();
        const k = easeInOut(span(t, 0.05, 0.84));
        // desprendimento: a face sai levemente para a frente antes de abrir
        const lift = Math.sin(Math.PI * span(t, 0, 0.32)) * 0.06;
        const cx = face.reduce((s, p) => s + p[0], 0) / 4, cy = face.reduce((s, p) => s + p[1], 0) / 4;
        const quad = face.map(([x, y], i) => {
            const lx = cx + (x - cx) * (1 + lift), ly = cy + (y - cy) * (1 + lift);
            return [lerp(lx, target[i][0], k), lerp(ly, target[i][1], k)];
        });
        const m = homography(size.w, size.h, quad);
        stage.style.transform = m.css;
        // retrato do holograma: entra no desprendimento, se dissolve na reorganização
        sctx.drawImage(dashboard.canvas, 0, 0);
        snapshot.style.opacity = String(span(t, 0.01, 0.1) * (1 - span(t, 0.3, 0.5)));
        // mínimo de 1%: transparente de todo, a camada perderia a rasterização feita na pré-rolagem
        glass.style.opacity = String(Math.max(0.01, span(t, 0.12, 0.46)));
        if(compact()) ui.style.opacity = String(Math.max(0.01, span(t, 0.3, 0.62)));
        backdrop.style.opacity = String(easeOut(span(t, 0.08, 0.62)));
        holo.setDetach(easeOut(span(t, 0.03, 0.34)));
        // os pixels saem da face e pousam na superfície que está se formando (o palco neste quadro)
        drawParticles(span(t, 0.0, 0.78), homography(size.w, size.h, face), m, forward, homography(size.w, size.h, target));
    };

    const open = async () => {
        if(phase === "open" || phase === "opening") return;
        await styled;
        if(phase === "open" || phase === "opening") return;
        const wasClosing = phase === "closing";
        if(timeline) timeline.kill();
        phase = "opening";
        holo.setExpanded(true);
        returnFocus = document.activeElement;
        if(!wasClosing){
            root.hidden = false;
            root.classList.remove("is-settled");
            root.style.visibility = "hidden";
            layout();
            renderAll();
            measureFlips();
            root.style.visibility = "";
        }
        session = new AbortController();
        document.addEventListener("keydown", onKey, { signal: session.signal });
        window.addEventListener("resize", onResize, { signal: session.signal });
        if(reducedMotion){
            settleTransform();
            snapshot.style.opacity = "0";
            glass.style.opacity = "1";
            backdrop.style.opacity = "1";
            holo.setDetach(1);
            root.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220 });
            settle();
            return;
        }
        const proxy = { t: wasClosing ? progress : 0 };
        // pré-rolagem: a interface é rasterizada uma vez NA ESCALA FINAL, invisível (0,4%), com tudo
        // parado (a onda do clique ainda corre no holograma); o voo reaproveita essa rasterização.
        // Só então o palco vai para a face e o relógio da expansão começa
        if(!wasClosing){
            settleTransform();
            stage.style.opacity = "0.004";
            promote(true);
            await nextFrames(2);
            if(phase !== "opening") return;
            promoteNow();
            stage.style.opacity = "";
            frameTransition(0, true);
            runFlips(true, OPEN);
        }else{
            for(const a of animations){ a.reverse(); }
        }
        timeline = gsap.to(proxy, {
            t: 1,
            duration: OPEN * (1 - proxy.t),
            ease: "none",
            onUpdate: () => { progress = proxy.t; frameTransition(proxy.t, true); },
            onComplete: settle
        });
    };
    let progress = 0;
    const nextFrames = (n) => new Promise((resolve) => {
        const step = () => (--n <= 0 ? resolve() : requestAnimationFrame(step));
        requestAnimationFrame(step);
    });
    // componentes no estado de partida (quase transparentes, no lugar do layout compacto)
    const promoteNow = () => {
        for(const { el, from } of flips){
            el.style.transformOrigin = "0 0";
            el.style.transform = from;
            el.style.opacity = "0.01";
        }
    };
    const releaseStart = () => {
        for(const { el } of flips){
            el.style.transform = "";
            el.style.opacity = "";
            el.style.transformOrigin = "";
        }
    };
    const settle = () => {
        timeline = null;
        ui.style.opacity = "";
        progress = 1;
        phase = "open";
        settleTransform();
        snapshot.style.opacity = "0";
        drawParticles(0, null, null, true);
        root.classList.add("is-settled");
        clearFlips();
        releaseStart();
        // só o que mudou durante o voo (renderAll inteiro custaria um quadro longo no pouso)
        dirty.columns = dirty.kpis = dirty.chart = dirty.side = dirty.activity = true;
        const title = $("#crmx-title");
        title.focus({ preventScroll: true });
    };

    const close = ({ quick = false } = {}) => {
        if(phase === "closed") return;
        closePop();
        results.hidden = true;
        endGhost();
        if(timeline) timeline.kill();
        const finish = () => {
            timeline = null;
            phase = "closed";
            progress = 0;
            clearFlips();
            releaseStart();
            ui.style.opacity = "";
            drawParticles(0, null, null, true);
            root.hidden = true;
            root.classList.remove("is-settled");
            holo.setDetach(0);
            holo.setExpanded(false);
            if(session){ session.abort(); session = null; }
            const back = returnFocus;
            returnFocus = null;
            if(back && back.focus && document.contains(back)) back.focus({ preventScroll: true });
        };
        if(quick || reducedMotion){
            if(reducedMotion && !quick){
                phase = "closing";
                root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200 }).onfinish = finish;
                return;
            }
            finish();
            return;
        }
        const from = phase === "open" ? 1 : progress;
        if(phase === "open"){
            root.classList.remove("is-settled");
            measureFlips();
            runFlips(false, CLOSE);
        }else{
            for(const a of animations) a.reverse();
        }
        phase = "closing";
        const proxy = { t: from };
        frameTransition(from, false);
        timeline = gsap.to(proxy, {
            t: 0,
            duration: CLOSE * from,
            ease: "none",
            onUpdate: () => { progress = proxy.t; frameTransition(proxy.t, false); },
            onComplete: finish
        });
    };

    const onResize = () => {
        layout();
        if(phase === "open"){
            settleTransform();
            renderChart();
        }
    };

    // viagem começando: a projeção some na hora (o holograma segue o standby normal)
    const onTravel = () => close({ quick: true });
    window.addEventListener("coreflow:travelstart", onTravel);

    return {
        get phase(){ return phase; },
        get progress(){ return progress; },
        get view(){ return { ...view }; },
        root,
        open,
        close,

        // a cada quadro (holo.js, depois do estado): valores animados, negociação em movimento
        // e o que os eventos marcaram para redesenhar
        frame(){
            if(phase === "closed") return;
            renderKpiValues();
            updateGhost();
            if(phase === "opening" || phase === "closing") return;
            if(dirty.columns){ dirty.columns = false; renderColumns(); if(view.page === "deals") renderTable($("[data-role=deals-table]")); }
            if(dirty.kpis){ dirty.kpis = false; renderSparks(); }
            if(dirty.chart){ dirty.chart = false; renderChart(); }
            if(dirty.side){ dirty.side = false; renderSide(); renderDonut(); }
            if(dirty.activity){ dirty.activity = false; renderActivity(); }
            const second = Math.floor(state.clock);
            if(second !== lastSecond && second % 15 === 0){
                lastSecond = second;
                renderActivity();
            }
        },

        dispose(){
            close({ quick: true });
            window.removeEventListener("coreflow:travelstart", onTravel);
            for(const fn of offState) fn();
            root.remove();
            link.remove();
        }
    };
}
