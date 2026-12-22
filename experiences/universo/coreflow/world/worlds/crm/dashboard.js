// DASHBOARD DO CRM — interface reconstruída em Canvas 2D (nada de vídeo)
// Composição da referência aprovada: coluna à esquerda ([03] CRM · ONLINE, marca e navegação),
// painel principal com recorte em aba no topo, cabeçalho (busca, ícones), título neutro, três
// indicadores com gráfico, funil de negociações em quatro etapas e o relevo de dados embaixo.
// Dados e motion vêm do estado compartilhado (state.js) — o mesmo CRM da projeção Full HD; aqui
// fica só o que é visual:
//   boot      → montagem em sequência (moldura → coluna → cabeçalho → indicadores → funil)
//   indicadores → valores animados do estado; gráficos desenham e recebem pontos novos
//   funil     → as quatro primeiras negociações de cada etapa; a que o estado move é arrastada em
//               arco com rastro; contadores e indicadores acompanham
//   interação → hover realça (elevação, borda luminosa, detalhe); clique/toque num card avança a
//               negociação; em qualquer outro ponto da face, expande a projeção (holo.js); o
//               cursor projeta um brilho discreto
// Canvas em software (willReadFrequently): a rasterização em GPU compila um programa por tipo de
// desenho na primeira vez (dezenas de ms cada no ANGLE/D3D11 com o cache frio) — travava a montagem.
// Em software não há compilação; o envio à textura é uma cópia previsível.
// Coordenadas lógicas LW × LH (a textura usa `scale` px por unidade). Valores e cards são de
// demonstração (sem nomes de pessoas). Movimento reduzido: sem ciclo automático nem deslocamentos;
// o hover e o clique continuam (troca seca).

export const LW = 1400;
export const LH = 920;

const C = {
    text: "#f3eeff",
    soft: "rgba(226,216,255,0.72)",
    faint: "rgba(210,196,255,0.42)",
    violet: "#9d4edd",
    purple: "#b48cff",
    lavender: "#dcc2ff",
    cyan: "#7ef0ff",
    green: "#46e3a0",
    card: ["rgba(52,30,92,0.78)", "rgba(20,12,40,0.82)"],
    line: "rgba(186,150,255,0.30)"
};
const FONT = "Inter, 'Segoe UI', system-ui, sans-serif";
import { STAGES, MOVE, brl } from "./state.js";

export const FONTS = ["700 58px Inter", "700 48px Inter", "600 28px Inter", "500 22px Inter", "600 20px Inter"];

const COL = { x0: 286, y: 556, w: 255, h: 276, gap: 20 };
const CARD = { h: 46, step: 54, top: 62, inset: 16 };
const KPI = { y: 300, w: 340, h: 170, gap: 30, x0: 286 };

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t) => 1 - Math.pow(1 - clamp(t), 3);
const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const colX = (i) => COL.x0 + i * (COL.w + COL.gap);
const kpiX = (i) => KPI.x0 + i * (KPI.w + KPI.gap);

function rr(ctx, x, y, w, h, r){
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}

// contorno do painel principal: aba elevada à direita do topo, cantos chanfrados
function mainShape(ctx){
    ctx.beginPath();
    ctx.moveTo(272, 84);
    ctx.lineTo(812, 84);
    ctx.lineTo(856, 26);
    ctx.lineTo(1356, 26);
    ctx.lineTo(1386, 56);
    ctx.lineTo(1386, 868);
    ctx.lineTo(1354, 900);
    ctx.lineTo(276, 900);
    ctx.lineTo(244, 868);
    ctx.lineTo(244, 112);
    ctx.closePath();
}

// ---- ícones de linha (centro x, y; tamanho s) ----
const ICON = {
    home(ctx, x, y, s){ ctx.moveTo(x - s, y); ctx.lineTo(x, y - s * 0.9); ctx.lineTo(x + s, y); ctx.moveTo(x - s * 0.7, y - s * 0.2); ctx.lineTo(x - s * 0.7, y + s * 0.8); ctx.lineTo(x + s * 0.7, y + s * 0.8); ctx.lineTo(x + s * 0.7, y - s * 0.2); },
    funnel(ctx, x, y, s){ ctx.moveTo(x - s, y - s * 0.8); ctx.lineTo(x + s, y - s * 0.8); ctx.lineTo(x + s * 0.2, y + s * 0.1); ctx.lineTo(x + s * 0.2, y + s * 0.9); ctx.lineTo(x - s * 0.2, y + s * 0.6); ctx.lineTo(x - s * 0.2, y + s * 0.1); ctx.closePath(); },
    megaphone(ctx, x, y, s){ ctx.moveTo(x - s, y - s * 0.35); ctx.lineTo(x + s * 0.6, y - s * 0.9); ctx.lineTo(x + s * 0.6, y + s * 0.9); ctx.lineTo(x - s, y + s * 0.35); ctx.closePath(); ctx.moveTo(x - s * 0.6, y + s * 0.4); ctx.lineTo(x - s * 0.4, y + s); },
    globe(ctx, x, y, s){ ctx.moveTo(x + s, y); ctx.arc(x, y, s, 0, Math.PI * 2); ctx.moveTo(x - s, y); ctx.lineTo(x + s, y); ctx.moveTo(x, y - s); ctx.ellipse(x, y, s * 0.45, s, 0, -Math.PI / 2, Math.PI * 1.5); },
    users(ctx, x, y, s){ ctx.moveTo(x - s * 0.15 + s * 0.42, y - s * 0.4); ctx.arc(x - s * 0.15, y - s * 0.4, s * 0.42, 0, Math.PI * 2); ctx.moveTo(x - s * 0.95, y + s * 0.9); ctx.quadraticCurveTo(x - s * 0.15, y - s * 0.3, x + s * 0.65, y + s * 0.9); ctx.moveTo(x + s * 0.55, y - s * 0.75); ctx.arc(x + s * 0.5, y - s * 0.45, s * 0.32, -1.2, 1.6); },
    plus(ctx, x, y, s){ ctx.moveTo(x - s * 0.7, y); ctx.lineTo(x + s * 0.7, y); ctx.moveTo(x, y - s * 0.7); ctx.lineTo(x, y + s * 0.7); },
    bell(ctx, x, y, s){ ctx.moveTo(x - s * 0.8, y + s * 0.5); ctx.quadraticCurveTo(x - s * 0.6, y + s * 0.2, x - s * 0.6, y - s * 0.2); ctx.quadraticCurveTo(x - s * 0.6, y - s * 0.9, x, y - s * 0.9); ctx.quadraticCurveTo(x + s * 0.6, y - s * 0.9, x + s * 0.6, y - s * 0.2); ctx.quadraticCurveTo(x + s * 0.6, y + s * 0.2, x + s * 0.8, y + s * 0.5); ctx.closePath(); ctx.moveTo(x - s * 0.22, y + s * 0.75); ctx.lineTo(x + s * 0.22, y + s * 0.75); },
    spark(ctx, x, y, s){ for(let i = 0; i < 4; i++){ const a = i * Math.PI / 2; ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s); } ctx.moveTo(x + s * 0.7, y - s * 0.7); ctx.lineTo(x + s * 0.95, y - s * 0.95); },
    search(ctx, x, y, s){ ctx.moveTo(x + s * 0.55, y - s * 0.1); ctx.arc(x - s * 0.1, y - s * 0.1, s * 0.65, 0, Math.PI * 2); ctx.moveTo(x + s * 0.35, y + s * 0.35); ctx.lineTo(x + s * 0.9, y + s * 0.9); },
    user(ctx, x, y, s){ ctx.moveTo(x + s * 0.42, y - s * 0.35); ctx.arc(x, y - s * 0.35, s * 0.42, 0, Math.PI * 2); ctx.moveTo(x - s * 0.8, y + s * 0.85); ctx.quadraticCurveTo(x, y - s * 0.15, x + s * 0.8, y + s * 0.85); },
    money(ctx, x, y, s){ ctx.moveTo(x + s * 0.85, y); ctx.arc(x, y, s * 0.85, 0, Math.PI * 2); ctx.moveTo(x + s * 0.35, y - s * 0.35); ctx.quadraticCurveTo(x, y - s * 0.55, x - s * 0.3, y - s * 0.3); ctx.quadraticCurveTo(x - s * 0.3, y, x, y); ctx.quadraticCurveTo(x + s * 0.32, y, x + s * 0.32, y + s * 0.28); ctx.quadraticCurveTo(x, y + s * 0.55, x - s * 0.38, y + s * 0.35); ctx.moveTo(x, y - s * 0.7); ctx.lineTo(x, y + s * 0.7); },
    percent(ctx, x, y, s){ ctx.moveTo(x - s * 0.7, y + s * 0.7); ctx.lineTo(x + s * 0.7, y - s * 0.7); ctx.moveTo(x - s * 0.25, y - s * 0.45); ctx.arc(x - s * 0.45, y - s * 0.45, s * 0.2, 0, Math.PI * 2); ctx.moveTo(x + s * 0.65, y + s * 0.45); ctx.arc(x + s * 0.45, y + s * 0.45, s * 0.2, 0, Math.PI * 2); },
    check(ctx, x, y, s){ ctx.moveTo(x - s * 0.55, y); ctx.lineTo(x - s * 0.12, y + s * 0.42); ctx.lineTo(x + s * 0.6, y - s * 0.4); },
    expand(ctx, x, y, s){ ctx.moveTo(x + s * 0.2, y - s); ctx.lineTo(x + s, y - s); ctx.lineTo(x + s, y - s * 0.2); ctx.moveTo(x + s, y - s); ctx.lineTo(x + s * 0.15, y - s * 0.15); ctx.moveTo(x - s * 0.2, y + s); ctx.lineTo(x - s, y + s); ctx.lineTo(x - s, y + s * 0.2); ctx.moveTo(x - s, y + s); ctx.lineTo(x - s * 0.15, y + s * 0.15); }
};

function icon(ctx, name, x, y, s, color, width = 2.4){
    ctx.beginPath();
    ICON[name](ctx, x, y, s);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.stroke();
}

function text(ctx, value, x, y, size, weight, color, { align = "left", spacing = 0 } = {}){
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = "alphabetic";
    if("letterSpacing" in ctx) ctx.letterSpacing = `${spacing}px`;
    ctx.fillText(value, x, y);
    if("letterSpacing" in ctx) ctx.letterSpacing = "0px";
}

export function createDashboard({ state, scale = 1, reducedMotion = false }){

    const canvas = document.createElement("canvas");
    canvas.width = Math.round(LW * scale);
    canvas.height = Math.round(LH * scale);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });

    // moldura (gradientes e brilhos com sombra: o mais caro) desenhada uma vez
    const frame = document.createElement("canvas");
    frame.width = canvas.width;
    frame.height = canvas.height;
    const paintFrame = () => {
        const f = frame.getContext("2d", { willReadFrequently: true });
        f.setTransform(scale, 0, 0, scale, 0, 0);
        f.clearRect(0, 0, LW, LH);
        // vidro escuro do painel principal e da coluna
        const glass = f.createLinearGradient(0, 26, 0, 900);
        glass.addColorStop(0, "rgba(16,9,34,0.90)");
        glass.addColorStop(0.55, "rgba(9,5,22,0.92)");
        glass.addColorStop(1, "rgba(13,6,30,0.94)");
        mainShape(f);
        f.fillStyle = glass;
        f.fill();
        rr(f, 26, 210, 190, 690, 26);
        f.fillStyle = "rgba(12,7,28,0.88)";
        f.fill();
        // grade fina de fundo (vidro técnico)
        f.save();
        mainShape(f);
        f.clip();
        f.strokeStyle = "rgba(150,120,255,0.05)";
        f.lineWidth = 1;
        for(let x = 244; x < 1390; x += 44){ f.beginPath(); f.moveTo(x, 26); f.lineTo(x, 900); f.stroke(); }
        for(let y = 26; y < 900; y += 44){ f.beginPath(); f.moveTo(244, y); f.lineTo(1390, y); f.stroke(); }
        // reflexo diagonal no vidro
        const sheen = f.createLinearGradient(244, 26, 900, 700);
        sheen.addColorStop(0, "rgba(190,160,255,0.07)");
        sheen.addColorStop(0.45, "rgba(190,160,255,0)");
        f.fillStyle = sheen;
        f.fillRect(244, 26, 1150, 880);
        f.restore();
        // bordas luminosas: violeta → ciano, com brilho
        const edge = f.createLinearGradient(244, 900, 1386, 26);
        edge.addColorStop(0, "#a066ff");
        edge.addColorStop(0.55, "#b48cff");
        edge.addColorStop(1, "#8fe9ff");
        f.save();
        f.shadowColor = "rgba(160,110,255,0.9)";
        f.shadowBlur = 18;
        mainShape(f);
        f.strokeStyle = edge;
        f.lineWidth = 3;
        f.stroke();
        rr(f, 26, 210, 190, 690, 26);
        f.lineWidth = 2.4;
        f.stroke();
        f.restore();
        // cantoneiras claras e traços técnicos
        f.strokeStyle = "#e9dcff";
        f.lineWidth = 4;
        f.lineCap = "round";
        const corner = (pts) => { f.beginPath(); f.moveTo(...pts[0]); for(const p of pts.slice(1)) f.lineTo(...p); f.stroke(); };
        corner([[1316, 26], [1356, 26], [1386, 56], [1386, 96]]);
        corner([[244, 828], [244, 868], [276, 900], [316, 900]]);
        corner([[1386, 828], [1386, 868], [1354, 900], [1314, 900]]);
        corner([[244, 152], [244, 112], [272, 84], [312, 84]]);
        f.strokeStyle = "rgba(126,240,255,0.75)";
        f.lineWidth = 2;
        for(const [x0, x1, y] of [[880, 1010, 14], [1040, 1080, 14], [560, 700, 912], [730, 760, 912], [1180, 1290, 912]]){
            f.beginPath(); f.moveTo(x0, y); f.lineTo(x1, y); f.stroke();
        }
        // linha de luz do topo da aba
        const top = f.createLinearGradient(856, 0, 1356, 0);
        top.addColorStop(0, "rgba(126,240,255,0)");
        top.addColorStop(0.5, "rgba(126,240,255,0.9)");
        top.addColorStop(1, "rgba(126,240,255,0)");
        f.strokeStyle = top;
        f.lineWidth = 2;
        f.beginPath(); f.moveTo(870, 36); f.lineTo(1340, 36); f.stroke();
    };
    paintFrame();

    // ---- estado visual (os dados são do estado compartilhado) ----
    let boot = 0;               // s desde o início da montagem
    let clock = 0;              // s do motion visual (pulsos, ondas)
    let pointer = null;         // { x, y } lógico sobre o painel
    let hovered = null;         // id da região sob o ponteiro
    let regions = [];           // regiões interativas do último quadro
    const hover = new Map();    // id → 0…1 (realce animado)
    let dirty = true;
    const kpis = state.kpis.slice(0, 3);
    const columns = state.columns;
    const flashes = [0, 0, 0, 0];   // contador da etapa acabou de mudar
    let drag = null;                // posição de partida da negociação em movimento

    // por negociação: posição animada no holograma (só as quatro primeiras de cada etapa)
    const views = new Map();
    const viewOf = (card) => {
        let v = views.get(card.id);
        if(!v){
            v = { y: 0, alpha: 1, pop: 0, flash: 0, target: 0, fresh: true };
            views.set(card.id, v);
        }
        return v;
    };
    const slotY = (i) => COL.y + CARD.top + i * CARD.step;
    const layoutColumns = (snap = false) => {
        columns.forEach((list) => list.slice(0, 4).forEach((card, i) => {
            const v = viewOf(card);
            v.target = slotY(i);
            if(snap || v.fresh){
                v.y = v.target;
                v.fresh = false;
            }
        }));
        dirty = true;
    };
    layoutColumns(true);

    // eventos do estado → animação do holograma
    const off = [
        state.on("move-start", ({ card, from }) => {
            const v = viewOf(card);
            drag = { x0: colX(from) + CARD.inset, y0: v.y };
            layoutColumns();
        }),
        state.on("move-end", ({ card, to }) => {
            const v = viewOf(card);
            v.y = slotY(0);
            v.flash = 1;
            if(to === 3) v.pop = 1;
            flashes[to] = 1;
            drag = null;
            layoutColumns();
        }),
        state.on("lead", ({ card }) => {
            const v = viewOf(card);
            v.fresh = false;
            v.y = slotY(0) - 40;
            v.alpha = reducedMotion ? 1 : 0;
            v.flash = 1;
            flashes[card.stage] = 1;
            layoutColumns();
        }),
        state.on("archive", ({ card }) => {
            views.delete(card.id);
            layoutColumns();
        }),
        state.on("change", () => { dirty = true; })
    ];

    // ---- interação ----
    const hit = (x, y) => {
        for(let i = regions.length - 1; i >= 0; i--){
            const r = regions[i];
            if(x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return r;
        }
        return null;
    };

    // ---- desenho ----
    const appear = (t0, dur = 0.45) => (reducedMotion ? 1 : ease((boot - t0) / dur));

    const drawSidebar = (a) => {
        if(a <= 0) return;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.translate(-14 * (1 - a), 0);
        text(ctx, "[03]", 34, 70, 22, 600, C.lavender, { spacing: 4 });
        text(ctx, "CRM", 30, 130, 58, 700, C.text, { spacing: 9 });
        const pulse = reducedMotion ? 1 : 0.65 + 0.35 * Math.sin(clock * 3);
        ctx.beginPath();
        ctx.arc(40, 165, 6, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(70,227,160,${pulse})`;
        ctx.fill();
        text(ctx, "ONLINE", 56, 172, 20, 600, "#8af5c8", { spacing: 5 });
        // marca
        ctx.beginPath();
        ctx.arc(64, 262, 16, 0, Math.PI * 2);
        ctx.strokeStyle = C.lavender;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.beginPath(); ctx.moveTo(56, 270); ctx.lineTo(72, 254); ctx.stroke();
        text(ctx, "GapCore", 90, 271, 26, 600, C.text);
        // navegação (módulos do produto)
        rr(ctx, 74, 312, 92, 540, 46);
        ctx.fillStyle = "rgba(30,16,56,0.72)";
        ctx.fill();
        ctx.strokeStyle = C.line;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        const nav = [["home", "Início"], ["funnel", "CRM"], ["megaphone", "Marketing"], ["globe", "World"], ["users", "Social"], ["plus", "Adicionar"]];
        nav.forEach(([name, label], i) => {
            const y = i < 5 ? 362 + i * 76 : 796;
            const id = `nav-${i}`;
            const h = hover.get(id) || 0;
            regions.push({ id, kind: "nav", x: 92, y: y - 30, w: 56, h: 60, label });
            ctx.beginPath();
            ctx.arc(120, y, 28, 0, Math.PI * 2);
            if(i === 0){
                const g = ctx.createLinearGradient(92, y - 28, 148, y + 28);
                g.addColorStop(0, "#c77dff");
                g.addColorStop(1, "#7b2cbf");
                ctx.fillStyle = g;
                ctx.fill();
            }else{
                ctx.fillStyle = `rgba(80,48,140,${0.35 + 0.35 * h})`;
                ctx.fill();
            }
            ctx.strokeStyle = `rgba(200,170,255,${0.25 + 0.6 * h})`;
            ctx.lineWidth = 1.5 + 1.5 * h;
            ctx.stroke();
            icon(ctx, name, 120, y, 13, i === 0 ? "#fff" : C.lavender);
        });
        ctx.restore();
    };

    const drawHeader = (a) => {
        if(a <= 0) return;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.translate(0, -10 * (1 - a));
        // expandir para a projeção Full HD
        const he = hover.get("expand") || 0;
        regions.push({ id: "expand", kind: "expand", x: 1170, y: 44, w: 176, h: 40 });
        rr(ctx, 1170, 44, 176, 40, 20);
        ctx.fillStyle = `rgba(20,40,60,${0.55 + 0.3 * he})`;
        ctx.fill();
        ctx.strokeStyle = `rgba(126,240,255,${0.5 + 0.45 * he})`;
        ctx.lineWidth = 1.5 + he;
        ctx.stroke();
        icon(ctx, "expand", 1196, 64, 9, C.cyan, 2.2);
        text(ctx, "EXPANDIR", 1216, 71, 16, 700, C.cyan, { spacing: 3 });
        // etiqueta de demonstração
        rr(ctx, 286, 128, 196, 38, 19);
        ctx.strokeStyle = "rgba(126,240,255,0.55)";
        ctx.lineWidth = 1.5;
        ctx.stroke();
        text(ctx, "DEMONSTRAÇÃO", 384, 154, 15, 600, C.cyan, { align: "center", spacing: 3 });
        // busca
        const hs = hover.get("search") || 0;
        regions.push({ id: "search", kind: "search", x: 510, y: 120, w: 500, h: 56 });
        rr(ctx, 510, 120, 500, 56, 28);
        ctx.fillStyle = `rgba(28,18,52,${0.8 + 0.1 * hs})`;
        ctx.fill();
        ctx.strokeStyle = `rgba(190,160,255,${0.28 + 0.5 * hs})`;
        ctx.lineWidth = 1.5 + hs;
        ctx.stroke();
        icon(ctx, "search", 548, 148, 11, C.soft);
        text(ctx, "Buscar contatos, leads...", 576, 156, 22, 400, C.faint);
        for(const [label, x, w] of [["Ctrl", 920, 50], ["K", 976, 26]]){
            rr(ctx, x - w / 2, 133, w, 30, 7);
            ctx.strokeStyle = "rgba(200,180,255,0.35)";
            ctx.lineWidth = 1.2;
            ctx.stroke();
            text(ctx, label, x, 154, 15, 600, C.soft, { align: "center" });
        }
        // ícones
        [["spark", 1110], ["bell", 1180]].forEach(([name, x], i) => {
            const id = `head-${i}`;
            const h = hover.get(id) || 0;
            regions.push({ id, kind: "icon", x: x - 28, y: 120, w: 56, h: 56, label: i ? "Notificações" : "Assistente" });
            ctx.beginPath();
            ctx.arc(x, 148, 27, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(40,26,72,${0.8 + 0.2 * h})`;
            ctx.fill();
            ctx.strokeStyle = `rgba(190,160,255,${0.3 + 0.5 * h})`;
            ctx.lineWidth = 1.5;
            ctx.stroke();
            icon(ctx, name, x, 148, 12, C.lavender);
        });
        if(!reducedMotion){
            const ping = 0.5 + 0.5 * Math.sin(clock * 2.4);
            ctx.beginPath();
            ctx.arc(1196, 132, 6 + ping * 2, 0, Math.PI * 2);
            ctx.fillStyle = "#e05bff";
            ctx.fill();
        }
        ctx.beginPath();
        ctx.arc(1262, 148, 29, 0, Math.PI * 2);
        const av = ctx.createLinearGradient(1233, 119, 1291, 177);
        av.addColorStop(0, "#2fbf8a");
        av.addColorStop(1, "#167a5a");
        ctx.fillStyle = av;
        ctx.fill();
        icon(ctx, "user", 1262, 150, 13, "#eafff6");
        // título neutro
        text(ctx, "Visão geral do", 286, 262, 48, 700, C.text);
        ctx.font = `700 48px ${FONT}`;
        const w = ctx.measureText("Visão geral do ").width;
        const g = ctx.createLinearGradient(286 + w, 0, 286 + w + 120, 0);
        g.addColorStop(0, "#c58bff");
        g.addColorStop(1, "#e3b8ff");
        text(ctx, "CRM", 286 + w, 262, 48, 700, g);
        ctx.restore();
    };

    const drawKpi = (kpi, i, a) => {
        if(a <= 0) return;
        const x = kpiX(i);
        const h = hover.get(kpi.id) || 0;
        const lift = reducedMotion ? 0 : -6 * h;
        const y = KPI.y + 18 * (1 - a) + lift;
        regions.push({ id: kpi.id, kind: "kpi", index: i, x, y: KPI.y, w: KPI.w, h: KPI.h });
        ctx.save();
        ctx.globalAlpha = a;
        rr(ctx, x, y, KPI.w, KPI.h, 20);
        const bg = ctx.createLinearGradient(x, y, x, y + KPI.h);
        bg.addColorStop(0, C.card[0]);
        bg.addColorStop(1, C.card[1]);
        ctx.fillStyle = bg;
        ctx.fill();
        ctx.strokeStyle = `rgba(196,160,255,${0.3 + 0.55 * h})`;
        ctx.lineWidth = 1.5 + 1.5 * h;
        ctx.stroke();
        if(h > 0.01){
            rr(ctx, x - 4, y - 4, KPI.w + 8, KPI.h + 8, 24);
            ctx.strokeStyle = `rgba(170,120,255,${0.22 * h})`;
            ctx.lineWidth = 6;
            ctx.stroke();
        }
        // ícone e rótulo
        rr(ctx, x + 22, y + 22, 42, 42, 11);
        const ig = ctx.createLinearGradient(x + 22, y + 22, x + 64, y + 64);
        ig.addColorStop(0, kpi.tint[0]);
        ig.addColorStop(1, kpi.tint[1]);
        ctx.fillStyle = ig;
        ctx.fill();
        icon(ctx, kpi.icon, x + 43, y + 43, 11, "#fff", 2.2);
        text(ctx, kpi.label, x + 76, y + 50, 22, 500, C.soft);
        // valor e variação
        text(ctx, kpi.fmt(kpi.shown), x + 22, y + 110, 42, 700, C.text);
        text(ctx, kpi.delta, x + KPI.w - 22, y + 108, 26, 700, C.green, { align: "right" });
        // gráfico de área: desenha na montagem, recebe pontos novos deslizando
        const gx = x + 22, gw = KPI.w - 44, gy = y + 122, gh = 36;
        const draw = reducedMotion ? 1 : clamp((boot - 1.0 - i * 0.18) / 0.9);
        const series = kpi.history.slice(-14);
        const lo = Math.min(...series), hi = Math.max(...series);
        const step = gw / (series.length - 1);
        const px = (k) => gx + (k + kpi.shift) * step - kpi.shift * step;
        const shiftX = kpi.shift * step;
        const py = (v) => gy + gh - ((v - lo) / (hi - lo || 1)) * gh;
        if(draw > 0){
            ctx.save();
            ctx.beginPath();
            ctx.rect(gx, gy - 8, gw * draw, gh + 16);
            ctx.clip();
            ctx.beginPath();
            series.forEach((v, k) => {
                const X = gx + k * step + shiftX;
                const Y = py(v);
                if(k === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
            });
            const area = ctx.createLinearGradient(0, gy, 0, gy + gh);
            area.addColorStop(0, "rgba(176,107,255,0.45)");
            area.addColorStop(1, "rgba(176,107,255,0)");
            ctx.lineTo(gx + gw + shiftX, gy + gh);
            ctx.lineTo(gx + shiftX, gy + gh);
            ctx.closePath();
            ctx.fillStyle = area;
            ctx.fill();
            ctx.beginPath();
            series.forEach((v, k) => {
                const X = gx + k * step + shiftX;
                if(k === 0) ctx.moveTo(X, py(v)); else ctx.lineTo(X, py(v));
            });
            ctx.strokeStyle = "#c89bff";
            ctx.lineWidth = 2.6;
            ctx.stroke();
            ctx.restore();
            // ponto vivo na ponta
            if(draw >= 1){
                const X = gx + (series.length - 1) * step + shiftX;
                const Y = py(series[series.length - 1]);
                const p = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(clock * 3 + i);
                ctx.beginPath();
                ctx.arc(Math.min(X, gx + gw), Y, 4 + 3 * p, 0, Math.PI * 2);
                ctx.fillStyle = `rgba(230,200,255,${0.5 + 0.4 * p})`;
                ctx.fill();
            }
        }
        // hover: linha de leitura no ponto mais próximo do cursor
        if(h > 0.05 && pointer && hovered === kpi.id){
            const k = clamp(Math.round((pointer.x - gx) / step), 0, series.length - 1);
            const X = gx + k * step, Y = py(series[k]);
            ctx.globalAlpha = a * h;
            ctx.strokeStyle = "rgba(126,240,255,0.7)";
            ctx.lineWidth = 1.5;
            ctx.setLineDash([4, 4]);
            ctx.beginPath(); ctx.moveTo(X, gy - 6); ctx.lineTo(X, gy + gh); ctx.stroke();
            ctx.setLineDash([]);
            ctx.beginPath(); ctx.arc(X, Y, 5, 0, Math.PI * 2); ctx.fillStyle = C.cyan; ctx.fill();
            const label = i === 0 ? brl(series[k] * 1000) : i === 1 ? `${Math.round(series[k])} leads` : `${series[k].toFixed(1)}%`;
            tips.push({ x: X, y: gy - 14, lines: [label, `${series.length - 1 - k === 0 ? "hoje" : `há ${series.length - 1 - k} dias`}`] });
        }
        ctx.restore();
    };

    const drawCard = (card, x, y, w, a, { lifted = 0, ghost = false } = {}) => {
        const h = hover.get(card.id) || 0;
        const view = viewOf(card);
        const up = reducedMotion ? 0 : -4 * h - 6 * lifted;
        ctx.save();
        ctx.globalAlpha = a;
        rr(ctx, x, y + up, w, CARD.h, 11);
        if(card.won){
            ctx.fillStyle = `rgba(24,64,52,${0.78 + 0.1 * h})`;
            ctx.fill();
            ctx.strokeStyle = `rgba(70,227,160,${0.55 + 0.4 * (h + view.pop)})`;
        }else{
            const g = ctx.createLinearGradient(x, y, x + w, y);
            g.addColorStop(0, lifted ? "rgba(150,80,255,0.95)" : "rgba(58,36,102,0.86)");
            g.addColorStop(1, lifted ? "rgba(110,60,220,0.92)" : "rgba(38,24,72,0.86)");
            ctx.fillStyle = g;
            ctx.fill();
            ctx.strokeStyle = `rgba(206,176,255,${0.28 + 0.6 * Math.max(h, lifted, view.flash)})`;
        }
        ctx.lineWidth = 1.4 + 1.4 * Math.max(h, lifted);
        ctx.stroke();
        if(h > 0.01 || lifted > 0){
            rr(ctx, x - 3, y + up - 3, w + 6, CARD.h + 6, 14);
            ctx.strokeStyle = card.won ? `rgba(70,227,160,${0.25 * h})` : `rgba(170,120,255,${0.3 * Math.max(h, lifted)})`;
            ctx.lineWidth = 5;
            ctx.stroke();
        }
        const cy = y + up + CARD.h / 2;
        if(card.won){
            ctx.beginPath();
            ctx.arc(x + 25, cy, 13 + 3 * view.pop, 0, Math.PI * 2);
            ctx.fillStyle = "#2fd08f";
            ctx.fill();
            icon(ctx, "check", x + 25, cy, 11, "#fff", 2.8);
        }else{
            ctx.beginPath();
            ctx.arc(x + 25, cy, 14, 0, Math.PI * 2);
            ctx.fillStyle = card.seed % 3 === 0 ? "rgba(126,240,255,0.22)" : "rgba(200,170,255,0.22)";
            ctx.fill();
            icon(ctx, "user", x + 25, cy + 1, 9, card.seed % 3 === 0 ? C.cyan : C.lavender, 2);
        }
        // linhas de texto da negociação (marcadores, sem nomes)
        const l1 = 70 + (card.seed * 37) % 60;
        const l2 = 40 + (card.seed * 53) % 50;
        rr(ctx, x + 50, cy - 9, Math.min(l1, w - 66), 8, 4);
        ctx.fillStyle = card.won ? "rgba(170,255,215,0.75)" : "rgba(226,210,255,0.7)";
        ctx.fill();
        rr(ctx, x + 50, cy + 5, Math.min(l2, w - 66), 6, 3);
        ctx.fillStyle = card.won ? "rgba(150,240,200,0.4)" : "rgba(200,180,255,0.38)";
        ctx.fill();
        ctx.restore();
        if(!ghost) regions.push({ id: card.id, kind: "card", card, x, y, w, h: CARD.h });
    };

    const drawPipeline = (a) => {
        if(a <= 0) return;
        ctx.save();
        ctx.globalAlpha = a;
        text(ctx, "Funil de negociações", 286, 532, 28, 600, C.text);
        ctx.restore();
        STAGES.forEach((stage, i) => {
            const ca = appear(1.25 + i * 0.12);
            if(ca <= 0) return;
            const x = colX(i);
            const id = `col-${i}`;
            const h = hover.get(id) || 0;
            ctx.save();
            ctx.globalAlpha = ca;
            rr(ctx, x, COL.y + 14 * (1 - ca), COL.w, COL.h, 18);
            const g = ctx.createLinearGradient(x, COL.y, x, COL.y + COL.h);
            g.addColorStop(0, i === 2 ? "rgba(70,36,120,0.62)" : "rgba(40,24,76,0.6)");
            g.addColorStop(1, "rgba(16,10,34,0.55)");
            ctx.fillStyle = g;
            ctx.fill();
            ctx.strokeStyle = `rgba(190,156,255,${0.24 + 0.45 * Math.max(h, flashes[i])})`;
            ctx.lineWidth = 1.4 + h;
            ctx.stroke();
            regions.push({ id, kind: "column", index: i, x, y: COL.y, w: COL.w, h: 54 });
            text(ctx, `${stage} (${columns[i].length})`, x + 20, COL.y + 40, 24, 600, flashes[i] > 0.05 ? `rgba(${lerp(243, 126, flashes[i])},${lerp(238, 240, flashes[i])},255,1)` : C.text);
            ctx.restore();
        });
        // cards (cada um entra na sua vez durante a montagem)
        columns.forEach((list, i) => {
            list.slice(0, 4).forEach((card, k) => {
                const v = viewOf(card);
                const ca = appear(1.45 + i * 0.12 + k * 0.08, 0.4) * v.alpha;
                if(ca <= 0) return;
                drawCard(card, colX(i) + CARD.inset, v.y, COL.w - 2 * CARD.inset, ca);
            });
        });
        // negociação sendo arrastada: arco com rastro tracejado e cursor
        const moving = state.moving;
        if(moving && drag){
            const m = { ...moving, x0: drag.x0, y0: drag.y0 };
            const t = ease(m.t / MOVE);
            const x1 = colX(m.to) + CARD.inset, y1 = slotY(0);
            const cx = (m.x0 + x1) / 2, cy = Math.min(m.y0, y1) - 70;
            const qx = (u) => (1 - u) * (1 - u) * m.x0 + 2 * (1 - u) * u * cx + u * u * x1;
            const qy = (u) => (1 - u) * (1 - u) * m.y0 + 2 * (1 - u) * u * cy + u * u * y1;
            const w = COL.w - 2 * CARD.inset;
            ctx.save();
            ctx.setLineDash([7, 8]);
            ctx.lineDashOffset = -clock * 40;
            ctx.strokeStyle = "rgba(220,200,255,0.75)";
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            for(let u = 0; u <= t; u += 0.04){
                const X = qx(u) + w, Y = qy(u) + CARD.h / 2;
                if(u === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
            }
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();
            const X = qx(t), Y = qy(t);
            drawCard(m.card, X, Y, w, 1, { lifted: Math.sin(Math.PI * t) * 0.8 + 0.2, ghost: true });
            // cursor de arraste na borda direita do card
            const px = X + w - 18, py = Y + CARD.h - 10;
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(px, py); ctx.lineTo(px, py + 26); ctx.lineTo(px + 7, py + 20); ctx.lineTo(px + 12, py + 30); ctx.lineTo(px + 16, py + 28); ctx.lineTo(px + 11, py + 18); ctx.lineTo(px + 19, py + 18);
            ctx.closePath();
            ctx.fillStyle = "#ffffff";
            ctx.fill();
            ctx.strokeStyle = "rgba(60,30,110,0.9)";
            ctx.lineWidth = 1.5;
            ctx.stroke();
            ctx.restore();
        }
    };

    // relevo de dados (malha luminosa) embaixo do funil
    const drawTerrain = (a) => {
        if(a <= 0) return;
        ctx.save();
        ctx.globalAlpha = a * 0.85;
        ctx.globalCompositeOperation = "lighter";
        const x0 = 520, x1 = 1150, base = 892;
        for(let r = 0; r < 7; r++){
            const depth = r / 6;
            ctx.beginPath();
            for(let k = 0; k <= 60; k++){
                const u = k / 60;
                const X = lerp(x0 + depth * 60, x1 - depth * 60, u);
                const bump = Math.exp(-Math.pow((u - 0.5) * 3.2, 2)) * (22 - depth * 10);
                const wave = reducedMotion ? 0 : Math.sin(u * 14 + clock * 1.6 + r) * 2.2;
                const Y = base - depth * 34 - bump - wave * (1 - depth * 0.5);
                if(k === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
            }
            ctx.strokeStyle = `rgba(170,110,255,${0.5 - depth * 0.3})`;
            ctx.lineWidth = 1.6;
            ctx.stroke();
        }
        for(let k = 0; k <= 16; k++){
            const u = k / 16;
            ctx.beginPath();
            ctx.moveTo(lerp(x0, x1, u), base);
            ctx.lineTo(lerp(x0 + 60, x1 - 60, u), base - 34 - Math.exp(-Math.pow((u - 0.5) * 3.2, 2)) * 12);
            ctx.strokeStyle = "rgba(150,100,255,0.22)";
            ctx.lineWidth = 1.2;
            ctx.stroke();
        }
        ctx.restore();
    };

    let tips = [];
    const drawTips = () => {
        for(const tip of tips){
            ctx.font = `600 19px ${FONT}`;
            const w = Math.max(...tip.lines.map((l) => ctx.measureText(l).width)) + 28;
            const h = 22 * tip.lines.length + 16;
            const x = clamp(tip.x - w / 2, 252, 1380 - w);
            const y = Math.max(30, tip.y - h);
            rr(ctx, x, y, w, h, 10);
            ctx.fillStyle = "rgba(14,8,32,0.94)";
            ctx.fill();
            ctx.strokeStyle = "rgba(126,240,255,0.7)";
            ctx.lineWidth = 1.5;
            ctx.stroke();
            tip.lines.forEach((line, k) => text(ctx, line, x + 14, y + 28 + k * 22, k ? 16 : 19, k ? 500 : 600, k ? C.soft : C.text));
        }
    };

    return {
        canvas,
        get dirty(){ return dirty; },
        get regions(){ return regions; },
        get hovered(){ return hovered; },
        get counts(){ return state.counts; },
        get moving(){ return !!state.moving; },
        get kpis(){ return kpis.map((k) => ({ id: k.id, value: k.value, shown: k.shown })); },
        get booted(){ return reducedMotion || boot > 2.6; },

        // nova montagem (o painel acabou de se materializar a partir do zero)
        restart(){
            boot = 0;
            dirty = true;
        },
        refreshFonts(){
            paintFrame();
            dirty = true;
        },

        // ponteiro em coordenadas lógicas (ou null fora do painel); devolve a região
        pointer(x, y){
            pointer = x === null ? null : { x, y };
            const region = pointer ? hit(x, y) : null;
            hovered = region ? region.id : null;
            dirty = true;
            return region;
        },
        // clique/toque: num card avança a negociação ("card"); em qualquer outro ponto da face pede a
        // expansão ("expand", tratada pelo holo.js)
        press(x, y){
            const region = hit(x, y);
            if(region && region.kind === "card"){
                const card = region.card;
                if(card.stage < 3) state.advance(card);
                else viewOf(card).pop = 1;
                dirty = true;
                return "card";
            }
            return "expand";
        },
        interactive(region){
            return !!region && (region.kind === "card" || region.kind === "kpi" || region.kind === "nav" || region.kind === "icon" || region.kind === "expand");
        },

        // animações visuais (o estado já foi atualizado neste quadro pelo holo.js)
        update(dt){
            boot += dt;
            clock += dt;
            const k = 1 - Math.exp(-dt * 10);
            const ids = new Set([...hover.keys(), ...(hovered ? [hovered] : [])]);
            for(const id of ids){
                const target = id === hovered ? 1 : 0;
                const v = reducedMotion ? target : (hover.get(id) || 0) + (target - (hover.get(id) || 0)) * k;
                if(Math.abs(v - target) < 0.002 && target === 0) hover.delete(id);
                else hover.set(id, v);
            }
            const kc = 1 - Math.exp(-dt * 9);
            for(const list of columns){
                for(const card of list.slice(0, 4)){
                    const v = viewOf(card);
                    v.y = reducedMotion ? v.target : v.y + (v.target - v.y) * kc;
                    v.alpha = reducedMotion ? 1 : Math.min(1, v.alpha + dt / 0.35);
                    v.pop = Math.max(0, v.pop - dt / 0.6);
                    v.flash = Math.max(0, v.flash - dt / 0.9);
                }
            }
            for(let i = 0; i < 4; i++) flashes[i] = Math.max(0, flashes[i] - dt / 0.9);
            if(!reducedMotion) dirty = true;
        },

        dispose(){
            for(const fn of off) fn();
        },

        draw(){
            dirty = false;
            regions = [];
            tips = [];
            ctx.setTransform(scale, 0, 0, scale, 0, 0);
            ctx.clearRect(0, 0, LW, LH);
            ctx.globalAlpha = appear(0, 0.5);
            ctx.drawImage(frame, 0, 0, LW, LH);
            ctx.globalAlpha = 1;
            drawSidebar(appear(0.3));
            drawHeader(appear(0.5));
            kpis.forEach((kpi, i) => drawKpi(kpi, i, appear(0.75 + i * 0.15)));
            drawPipeline(appear(1.15));
            drawTerrain(appear(1.8, 0.8));
            // brilho do cursor sobre o vidro
            if(pointer){
                ctx.save();
                ctx.globalCompositeOperation = "lighter";
                const g = ctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, 140);
                g.addColorStop(0, "rgba(150,110,255,0.16)");
                g.addColorStop(1, "rgba(150,110,255,0)");
                ctx.fillStyle = g;
                ctx.fillRect(pointer.x - 140, pointer.y - 140, 280, 280);
                ctx.restore();
            }
            // detalhes do hover
            const region = hovered ? regions.find((r) => r.id === hovered) : null;
            if(region && region.kind === "card" && !state.moving){
                const card = region.card;
                tips.push({ x: region.x + region.w / 2, y: region.y - 8, lines: [`Negociação #${card.number} · ${brl(card.value)}`, card.stage < 3 ? `${STAGES[card.stage]} · clique para avançar` : "Fechada · ganha"] });
            }else if(region && region.kind === "expand"){
                tips.push({ x: region.x + region.w / 2 - 40, y: region.y + 2, lines: ["Abrir o CRM em tela ampla"] });
            }else if(region && (region.kind === "nav" || region.kind === "icon")){
                tips.push({ x: region.x + region.w / 2 + (region.kind === "nav" ? 60 : 0), y: region.y - 4, lines: [region.label] });
            }else if(region && region.kind === "column"){
                tips.push({ x: region.x + region.w / 2, y: region.y - 4, lines: [`${STAGES[region.index]}: ${columns[region.index].length} negociações`] });
            }
            drawTips();
        }
    };
}
