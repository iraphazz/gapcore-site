// FACES DOS PAINÉIS HOLOGRÁFICOS (desenho em canvas; o vidro 3D é de holo-panels.js)
// Direção visual: storyboard aprovado — vidro escuro translúcido, borda fina ciano/roxa com brilho
// transbordando (margem transparente em volta, no lugar de bloom), cantoneiras branco-gelo,
// cabeçalho técnico, faixa técnica no rodapé.
//   wall → o que o painel mostra na parede. WhatsApp: o próprio fluxo (como na referência);
//          IA, Central e CRM: título e a ilustração central (cérebro, servidores, gráfico)
//   demo → demonstração própria, mostrada com o painel em foco (troca suave durante o voo).
//          WhatsApp não tem: a face da parede já é a demonstração
//   routes → caminhos dos pacotes de dados (sprites de halo em holo-panels.js), nas coordenadas da
//            área útil; dentro das caixas `hide` o pacote some
// Tudo em coordenadas da área útil (inner); a margem transparente é `MARGIN` em volta.

export const MARGIN = 64;

const CYAN = "#7ef0ff";
const ICE = "#c8f7ff";
const VIOLET = "#b48cff";
const LILAC = "#d8c2ff";

// ---- primitivas ----

const glow = (ctx, color, blur) => {
    ctx.shadowColor = color;
    ctx.shadowBlur = blur;
};

const dot = (ctx, x, y, r) => {
    ctx.moveTo(x + r, y);
    ctx.arc(x, y, r, 0, Math.PI * 2);
};

// ícones desenhados em ±30 em volta de (0, 0); `scale` amplia (ilustração central da parede)
function icon(ctx, kind, cx, cy, color, scale = 1, width = 3.5, blur = 12){
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = width / scale;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    glow(ctx, color, blur);
    ctx.beginPath();
    if(kind === "chat"){
        ctx.roundRect(-26, -22, 52, 38, 8);
        ctx.moveTo(-12, 16); ctx.lineTo(-18, 28); ctx.lineTo(-2, 16);
        ctx.stroke();
        ctx.beginPath();
        for(const dx of [-12, 0, 12]) dot(ctx, dx, -3, 3);
        ctx.fill();
    }else if(kind === "funnel"){
        ctx.moveTo(-26, -24); ctx.lineTo(26, -24); ctx.lineTo(6, 2);
        ctx.lineTo(6, 24); ctx.lineTo(-6, 18); ctx.lineTo(-6, 2); ctx.closePath();
        ctx.stroke();
    }else if(kind === "robot"){
        ctx.roundRect(-24, -16, 48, 36, 9);
        ctx.moveTo(0, -16); ctx.lineTo(0, -28);
        ctx.moveTo(-32, -2); ctx.lineTo(-32, 8);
        ctx.moveTo(32, -2); ctx.lineTo(32, 8);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, -31, 4, 0, Math.PI * 2);
        ctx.moveTo(-6, 1); ctx.arc(-10, 1, 4, 0, Math.PI * 2);
        ctx.moveTo(14, 1); ctx.arc(10, 1, 4, 0, Math.PI * 2);
        ctx.fill();
    }else if(kind === "person"){
        ctx.arc(0, -12, 11, 0, Math.PI * 2);
        ctx.moveTo(-22, 26); ctx.quadraticCurveTo(-22, 4, 0, 4); ctx.quadraticCurveTo(22, 4, 22, 26);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-14, -14); ctx.lineTo(-14, -4);
        ctx.moveTo(14, -14); ctx.lineTo(14, -4);
        ctx.stroke();
    }else if(kind === "whatsapp"){
        // balão redondo com telefone (ícone de conversa; o site já usa o do WhatsApp nos botões)
        ctx.arc(0, -2, 36, Math.PI * 0.72, Math.PI * 0.62 + Math.PI * 2);
        ctx.lineTo(-36, 38);
        ctx.closePath();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-14, -18);
        ctx.quadraticCurveTo(-20, -4, -6, 10);
        ctx.quadraticCurveTo(8, 22, 20, 16);
        ctx.lineWidth = 7 / scale;
        ctx.stroke();
    }else if(kind === "brain"){
        // cérebro tecnológico: metade esquerda com sulcos, metade direita em circuito
        for(const side of [-1, 1]){
            ctx.moveTo(side * 2, -27);
            ctx.bezierCurveTo(side * 10, -33, side * 22, -31, side * 25, -21);
            ctx.bezierCurveTo(side * 33, -18, side * 35, -6, side * 29, 0);
            ctx.bezierCurveTo(side * 35, 7, side * 31, 19, side * 22, 20);
            ctx.bezierCurveTo(side * 20, 28, side * 9, 31, side * 2, 25);
            ctx.closePath();
        }
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-25, -21); ctx.quadraticCurveTo(-16, -17, -15, -8);
        ctx.moveTo(-12, -29); ctx.quadraticCurveTo(-9, -22, -12, -16);
        ctx.moveTo(-29, 0); ctx.quadraticCurveTo(-20, 1, -16, 7);
        ctx.moveTo(-22, 20); ctx.quadraticCurveTo(-16, 13, -9, 13);
        ctx.moveTo(-9, -6); ctx.quadraticCurveTo(-4, 0, -9, 5);
        ctx.moveTo(2, -16); ctx.lineTo(11, -16); ctx.lineTo(17, -10);
        ctx.moveTo(2, -3); ctx.lineTo(22, -3);
        ctx.moveTo(2, 10); ctx.lineTo(10, 10); ctx.lineTo(16, 16);
        ctx.moveTo(11, -16); ctx.lineTo(11, -24);
        ctx.stroke();
        ctx.beginPath();
        dot(ctx, 17, -10, 2.6); dot(ctx, 22, -3, 2.6); dot(ctx, 16, 16, 2.6); dot(ctx, 11, -24, 2.6);
        ctx.fill();
    }else if(kind === "servers"){
        // três módulos empilhados
        for(const y of [-28, -8, 12]){
            ctx.roundRect(-26, y, 52, 16, 4);
        }
        ctx.stroke();
        ctx.beginPath();
        for(const y of [-20, 0, 20]){
            ctx.moveTo(1, y); ctx.lineTo(18, y);
        }
        ctx.stroke();
        ctx.beginPath();
        for(const y of [-20, 0, 20]){
            dot(ctx, -17, y, 2.6); dot(ctx, -9, y, 2.6);
        }
        ctx.fill();
    }else if(kind === "chart"){
        // gráfico crescente: eixos, barras subindo e a tendência
        ctx.moveTo(-28, -30); ctx.lineTo(-28, 26); ctx.lineTo(30, 26);
        ctx.stroke();
        const bars = [[-21, 12], [-9, 22], [3, 33], [15, 46]];
        ctx.beginPath();
        for(const [x, h] of bars) ctx.rect(x, 22 - h, 8, h);
        ctx.save();
        ctx.globalAlpha = 0.5;
        ctx.fill();
        ctx.restore();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-22, -2); ctx.lineTo(-8, -10); ctx.lineTo(2, -6); ctx.lineTo(24, -28);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(27, -31); ctx.lineTo(17, -29); ctx.lineTo(25, -21); ctx.closePath();
        ctx.fill();
    }else if(kind === "doc"){
        ctx.moveTo(-16, -26); ctx.lineTo(8, -26); ctx.lineTo(18, -16); ctx.lineTo(18, 26); ctx.lineTo(-16, 26); ctx.closePath();
        ctx.moveTo(8, -26); ctx.lineTo(8, -16); ctx.lineTo(18, -16);
        for(const y of [-6, 4, 14]){ ctx.moveTo(-8, y); ctx.lineTo(10, y); }
        ctx.stroke();
    }else if(kind === "form"){
        ctx.roundRect(-22, -26, 44, 52, 5);
        ctx.moveTo(-14, -16); ctx.lineTo(4, -16);
        ctx.roundRect(-14, -9, 28, 10, 2);
        ctx.moveTo(-14, 10); ctx.lineTo(4, 10);
        ctx.stroke();
        ctx.beginPath();
        dot(ctx, -11, 19, 3);
        ctx.fill();
    }else if(kind === "sheet"){
        ctx.roundRect(-24, -22, 48, 44, 4);
        ctx.moveTo(-24, -8); ctx.lineTo(24, -8);
        ctx.moveTo(-24, 7); ctx.lineTo(24, 7);
        ctx.moveTo(-8, -22); ctx.lineTo(-8, 22);
        ctx.moveTo(8, -22); ctx.lineTo(8, 22);
        ctx.stroke();
    }else if(kind === "calendar"){
        ctx.roundRect(-24, -20, 48, 44, 5);
        ctx.moveTo(-24, -7); ctx.lineTo(24, -7);
        ctx.moveTo(-12, -27); ctx.lineTo(-12, -14);
        ctx.moveTo(12, -27); ctx.lineTo(12, -14);
        ctx.stroke();
        ctx.beginPath();
        for(const [x, y] of [[-12, 4], [0, 4], [12, 4], [-12, 14], [0, 14]]) dot(ctx, x, y, 2.6);
        ctx.fill();
    }else if(kind === "bell"){
        ctx.moveTo(-18, 14);
        ctx.quadraticCurveTo(-14, 8, -14, -4);
        ctx.quadraticCurveTo(-14, -22, 0, -22);
        ctx.quadraticCurveTo(14, -22, 14, -4);
        ctx.quadraticCurveTo(14, 8, 18, 14);
        ctx.closePath();
        ctx.moveTo(-6, 20); ctx.quadraticCurveTo(0, 27, 6, 20);
        ctx.moveTo(0, -22); ctx.lineTo(0, -27);
        ctx.stroke();
    }else if(kind === "check"){
        ctx.arc(0, 0, 24, 0, Math.PI * 2);
        ctx.moveTo(-11, 1); ctx.lineTo(-3, 9); ctx.lineTo(12, -8);
        ctx.stroke();
    }else if(kind === "clock"){
        ctx.arc(0, 0, 24, 0, Math.PI * 2);
        ctx.moveTo(0, -13); ctx.lineTo(0, 0); ctx.lineTo(10, 7);
        ctx.stroke();
    }else if(kind === "list"){
        for(const y of [-14, 0, 14]){ ctx.moveTo(-6, y); ctx.lineTo(24, y); }
        ctx.stroke();
        ctx.beginPath();
        for(const y of [-14, 0, 14]) ctx.rect(-22, y - 4, 8, 8);
        ctx.fill();
    }
    ctx.restore();
}

function arrow(ctx, points, head = true){
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
    if(!head) return;
    const [x1, y1] = points[points.length - 2];
    const [x2, y2] = points[points.length - 1];
    const a = Math.atan2(y2 - y1, x2 - x1);
    ctx.beginPath();
    ctx.moveTo(x2 + 4 * Math.cos(a), y2 + 4 * Math.sin(a));
    ctx.lineTo(x2 - 14 * Math.cos(a - 0.45), y2 - 14 * Math.sin(a - 0.45));
    ctx.lineTo(x2 - 14 * Math.cos(a + 0.45), y2 - 14 * Math.sin(a + 0.45));
    ctx.closePath();
    ctx.fill();
}

function arrows(ctx, list, color = CYAN){
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 3.5;
    ctx.lineJoin = "miter";
    glow(ctx, "rgba(126,240,255,.9)", 12);
    for(const item of list){
        if(Array.isArray(item[0])) arrow(ctx, item);
        else arrow(ctx, item.points, item.head !== false);
    }
    ctx.restore();
}

// maior fonte (de `max` até `min`) em que todas as linhas cabem em `room`
function fit(ctx, lines, room, max, min, weight){
    let size = max;
    for(; size > min; size--){
        ctx.font = `${weight} ${size}px Inter, sans-serif`;
        if(Math.max(...lines.map((line) => ctx.measureText(line).width)) <= room) break;
    }
    ctx.font = `${weight} ${size}px Inter, sans-serif`;
    return size;
}

// caixa do fluxo: borda colorida com brilho, ícone à esquerda, rótulo e subtítulo
function node(ctx, n){
    ctx.fillStyle = "rgba(6,10,28,.85)";
    ctx.fillRect(n.x, n.y, n.w, n.h);
    ctx.strokeStyle = n.color;
    ctx.lineWidth = 2.5;
    glow(ctx, n.color, 18);
    ctx.strokeRect(n.x, n.y, n.w, n.h);
    ctx.shadowBlur = 0;
    icon(ctx, n.icon, n.x + 54, n.y + n.h / 2 - 6, n.color === CYAN ? ICE : LILAC);
    ctx.fillStyle = "#ffffff";
    // rótulo cabe na caixa: a fonte diminui até a linha mais longa caber
    ctx.letterSpacing = "1px";
    fit(ctx, n.lines, n.w - 104 - 14, 25, 16, 700);
    const top = n.lines.length > 1 ? n.y + 52 : n.y + 66;
    n.lines.forEach((line, i) => ctx.fillText(line, n.x + 104, top + i * 32));
    ctx.letterSpacing = "0px";
    if(n.sub){
        fit(ctx, [n.sub], n.w - 104 - 14, 19, 14, 400);
        ctx.fillStyle = "rgba(210,222,255,.72)";
        ctx.fillText(n.sub, n.x + 104, n.y + n.h - 26);
    }
}

// caixa central de uma demonstração: ilustração grande e rótulo centralizado embaixo
function hub(ctx, h){
    ctx.fillStyle = "rgba(10,12,36,.9)";
    ctx.fillRect(h.x, h.y, h.w, h.h);
    ctx.strokeStyle = h.color;
    ctx.lineWidth = 3;
    glow(ctx, h.color, 26);
    ctx.strokeRect(h.x, h.y, h.w, h.h);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = h.color === CYAN ? "rgba(126,240,255,.25)" : "rgba(180,140,255,.28)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(h.x + 12, h.y + 12, h.w - 24, h.h - 24);
    icon(ctx, h.icon, h.x + h.w / 2, h.y + h.h * 0.4, h.color === CYAN ? ICE : LILAC, h.scale, 6, 22);
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffffff";
    ctx.letterSpacing = "2px";
    fit(ctx, [h.label], h.w - 40, 26, 16, 700);
    ctx.fillText(h.label, h.x + h.w / 2, h.y + h.h - 62);
    ctx.letterSpacing = "0px";
    ctx.font = "400 19px Inter, sans-serif";
    ctx.fillStyle = "rgba(210,222,255,.72)";
    ctx.fillText(h.sub, h.x + h.w / 2, h.y + h.h - 30);
    ctx.textAlign = "left";
}

// ---- moldura comum: vidro, grade, borda com brilho, cantoneiras ----

const EDGES = {
    // ciano com acento roxo no canto inferior esquerdo
    cyan: { stops: [[0, "#a066ff"], [0.35, CYAN], [1, CYAN]], glow: ["rgba(90,220,255,.95)", "rgba(90,220,255,.8)"], inner: "rgba(126,240,255,.22)" },
    // roxo com acento ciano no canto inferior esquerdo (IA, CRM)
    violet: { stops: [[0, CYAN], [0.3, "#9a7bff"], [1, VIOLET]], glow: ["rgba(150,110,255,.95)", "rgba(160,130,255,.8)"], inner: "rgba(180,140,255,.24)" }
};

function frame(ctx, W, H, tone){
    const edges = EDGES[tone];
    // vidro escuro translúcido, com reflexo frio no alto
    const glass = ctx.createLinearGradient(0, 0, 0, H);
    glass.addColorStop(0, "rgba(7,16,38,.88)");
    glass.addColorStop(1, "rgba(9,7,28,.92)");
    ctx.fillStyle = glass;
    ctx.fillRect(0, 0, W, H);
    const sheen = ctx.createLinearGradient(0, 0, W * 0.6, H * 0.6);
    sheen.addColorStop(0, "rgba(90,170,255,.10)");
    sheen.addColorStop(1, "rgba(90,170,255,0)");
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, W, H);

    // grade técnica muito discreta
    ctx.strokeStyle = "rgba(126,240,255,.035)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for(let x = 64; x < W; x += 64){ ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, H); }
    for(let y = 64; y < H; y += 64){ ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); }
    ctx.stroke();

    // borda externa com brilho transbordando
    const edge = ctx.createLinearGradient(0, H, W * 0.55, 0);
    for(const [at, color] of edges.stops) edge.addColorStop(at, color);
    ctx.strokeStyle = edge;
    ctx.lineWidth = 3;
    glow(ctx, edges.glow[0], 34);
    ctx.strokeRect(1.5, 1.5, W - 3, H - 3);
    glow(ctx, edges.glow[1], 14);
    ctx.strokeRect(1.5, 1.5, W - 3, H - 3);
    ctx.shadowBlur = 0;
    // borda interna fina
    ctx.strokeStyle = edges.inner;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(20, 20, W - 40, H - 40);

    // cantoneiras (traço grosso, branco-gelo)
    ctx.strokeStyle = ICE;
    ctx.lineWidth = 6;
    ctx.lineCap = "square";
    glow(ctx, CYAN, 22);
    const c = 74;
    ctx.beginPath();
    for(const [x, y, sx, sy] of [[3, 3, 1, 1], [W - 3, 3, -1, 1], [3, H - 3, 1, -1], [W - 3, H - 3, -1, -1]]){
        ctx.moveTo(x, y + sy * c); ctx.lineTo(x, y); ctx.lineTo(x + sx * c, y);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
}

// cabeçalho: código + tag, aviso de demonstração, título, caixa do ícone, separador
// title "upper" = demonstração (como a referência expandida); "wall" = parede (caixa mista)
function header(ctx, W, panel, iconKind, mode){
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "left";
    ctx.font = "600 30px Inter, sans-serif";
    ctx.letterSpacing = "7px";
    ctx.fillStyle = CYAN;
    glow(ctx, "rgba(126,240,255,.7)", 10);
    ctx.fillText(`${panel.index}   ${panel.tag}`, 70, 118);
    ctx.shadowBlur = 0;
    if(mode === "upper"){
        ctx.font = "500 19px Inter, sans-serif";
        ctx.letterSpacing = "4px";
        ctx.fillStyle = "rgba(220,230,255,.55)";
        ctx.textAlign = "right";
        ctx.fillText("DEMONSTRAÇÃO ILUSTRATIVA", W - 236, 96);
        ctx.textAlign = "left";
    }

    const text = mode === "upper" ? panel.title.toUpperCase() : panel.title;
    ctx.letterSpacing = mode === "upper" ? "1px" : "0px";
    fit(ctx, [text], W - 70 - (mode === "upper" ? 236 : 150), mode === "upper" ? 62 : 66, 40, mode === "upper" ? 700 : 600);
    ctx.fillStyle = "#ffffff";
    glow(ctx, "rgba(160,220,255,.45)", 16);
    ctx.fillText(text, 70, 210);
    ctx.shadowBlur = 0;
    ctx.letterSpacing = "0px";

    if(mode === "upper"){
        // caixa do ícone (canto superior direito)
        ctx.fillStyle = "rgba(30,90,120,.28)";
        ctx.fillRect(W - 208, 54, 140, 140);
        ctx.strokeStyle = "rgba(126,240,255,.75)";
        ctx.lineWidth = 2.5;
        glow(ctx, CYAN, 16);
        ctx.strokeRect(W - 208, 54, 140, 140);
        ctx.shadowBlur = 0;
        icon(ctx, iconKind, W - 138, 124, ICE, iconKind === "whatsapp" ? 1 : 1.3);
    }else{
        // parede: só um glifo pequeno no canto, como na referência
        icon(ctx, iconKind, W - 100, 100, "rgba(200,247,255,.8)", 0.9, 3, 8);
    }

    // separador sob o título
    ctx.fillStyle = "rgba(126,240,255,.18)";
    ctx.fillRect(70, 252, W - (mode === "upper" ? 300 : 140), 2);
}

// faixa técnica no rodapé
function footer(ctx, H){
    ctx.fillStyle = "rgba(126,240,255,.55)";
    for(let i = 0; i < 9; i++) ctx.fillRect(70 + i * 30, H - 84, 18, 6);
    ctx.fillStyle = "rgba(180,140,255,.5)";
    ctx.fillRect(350, H - 82, 260, 2);
    ctx.fillStyle = "rgba(126,240,255,.3)";
    for(let i = 0; i < 14; i++) ctx.fillRect(70 + i * 22, H - 60, 2, i % 3 ? 6 : 12);
}

// limpa, posiciona na área útil e desenha `body` (W, H da área útil)
function paint(ctx, inner, body){
    ctx.save();
    ctx.clearRect(0, 0, inner.w + 2 * MARGIN, inner.h + 2 * MARGIN);
    ctx.translate(MARGIN, MARGIN);
    ctx.letterSpacing = "0px";
    body(inner.w, inner.h);
    ctx.restore();
}

// ---- 02.2 WhatsApp (face única: o fluxo já está na parede) ----

const WA_NODES = [
    { x: 70, y: 560, w: 330, h: 150, lines: ["MENSAGEM", "DO CLIENTE"], sub: "Chega a qualquer hora", color: VIOLET, icon: "chat" },
    { x: 520, y: 560, w: 330, h: 150, lines: ["TRIAGEM", "AUTOMÁTICA"], sub: "Identifica o assunto", color: CYAN, icon: "funnel" },
    { x: 1000, y: 330, w: 350, h: 160, lines: ["RESPOSTA", "AUTOMÁTICA"], sub: "Dúvidas frequentes", color: CYAN, icon: "robot" },
    { x: 1000, y: 780, w: 350, h: 150, lines: ["ATENDENTE HUMANO"], sub: "Casos que pedem atenção", color: VIOLET, icon: "person" }
];
const WA_ARROWS = [
    [[400, 635], [516, 635]],
    [[850, 635], [925, 635], [925, 410], [996, 410]],
    [[925, 635], [925, 855], [996, 855]]
];

function whatsappFace(ctx, panel, inner){
    paint(ctx, inner, (W, H) => {
        frame(ctx, W, H, "cyan");
        header(ctx, W, panel, "whatsapp", "upper");
        arrows(ctx, WA_ARROWS);
        for(const n of WA_NODES) node(ctx, n);
        footer(ctx, H);
    });
}

// ---- parede de IA, Central e CRM: título e a ilustração central ----

function wallFace(iconKind, color, tone){
    return (ctx, panel, inner) => paint(ctx, inner, (W, H) => {
        frame(ctx, W, H, tone);
        header(ctx, W, panel, iconKind, "wall");
        // halo suave atrás da ilustração
        const cy = 600;
        const halo = ctx.createRadialGradient(W / 2, cy, 0, W / 2, cy, 300);
        halo.addColorStop(0, color === CYAN ? "rgba(90,220,255,.16)" : "rgba(160,110,255,.18)");
        halo.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = halo;
        ctx.fillRect(W / 2 - 300, cy - 300, 600, 600);
        icon(ctx, iconKind, W / 2, cy, color, 6.2, 13, 34);
        footer(ctx, H);
    });
}

// ---- diagramas de IA, Central e CRM: desenhados numa largura de 1208, centralizados na área útil ----

const NARROW = { w: 1280, h: 1024 }; // 1,25 (proporção aparente da referência)
const DX = (NARROW.w - 1208) / 2;
const shift = (routes) => routes.map((route) => ({
    ...route,
    points: route.points.map(([x, y]) => [x + DX, y]),
    hide: route.hide.map(([x0, y0, x1, y1]) => [x0 + DX, y0, x1 + DX, y1])
}));
const diagram = (ctx, draw) => {
    ctx.save();
    ctx.translate(DX, 0);
    draw();
    ctx.restore();
};

// ---- 04 AI CORE: entradas → núcleo de IA → tarefas → revisão humana ----

const AI_INPUTS = [
    { x: 60, y: 300, w: 270, h: 140, lines: ["MENSAGENS"], sub: "Pedidos e conversas", color: VIOLET, icon: "chat" },
    { x: 60, y: 480, w: 270, h: 140, lines: ["DOCUMENTOS"], sub: "Arquivos e anexos", color: VIOLET, icon: "doc" },
    { x: 60, y: 660, w: 270, h: 140, lines: ["FORMULÁRIOS"], sub: "Dados preenchidos", color: VIOLET, icon: "form" }
];
const AI_HUB = { x: 410, y: 380, w: 300, h: 320, color: VIOLET, icon: "brain", scale: 2.9, label: "NÚCLEO DE IA", sub: "Tarefas definidas" };
const AI_OUTPUTS = [
    { x: 800, y: 280, w: 348, h: 140, lines: ["CLASSIFICAR"], sub: "Organiza as solicitações", color: CYAN, icon: "list" },
    { x: 800, y: 470, w: 348, h: 140, lines: ["RESUMIR"], sub: "Conversas em poucos pontos", color: CYAN, icon: "doc" },
    { x: 800, y: 660, w: 348, h: 140, lines: ["SUGERIR RESPOSTAS"], sub: "Para a equipe revisar", color: CYAN, icon: "chat" }
];
const AI_REVIEW = { x: 410, y: 820, w: 738, h: 110, lines: ["REVISÃO HUMANA"], sub: "", color: VIOLET, icon: "person" };
const AI_BUS = 370;
const AI_FAN = 755;
const AI_ARROWS = [
    ...AI_INPUTS.map((n) => ({ points: [[n.x + n.w, n.y + n.h / 2], [AI_BUS, n.y + n.h / 2]], head: false })),
    { points: [[AI_BUS, AI_INPUTS[0].y + 70], [AI_BUS, AI_INPUTS[2].y + 70]], head: false },
    [[AI_BUS, 540], [AI_HUB.x - 4, 540]],
    { points: [[AI_HUB.x + AI_HUB.w, 540], [AI_FAN, 540]], head: false },
    ...AI_OUTPUTS.map((n) => [[AI_FAN, 540], [AI_FAN, n.y + n.h / 2], [n.x - 4, n.y + n.h / 2]]),
    [[974, 800], [974, 816]]
];
const AI_HIDE = [[AI_HUB.x, AI_HUB.y, AI_HUB.x + AI_HUB.w, AI_HUB.y + AI_HUB.h]];
const AI_ROUTES = AI_INPUTS.map((input, i) => ({
    color: i === 1 ? "cyan" : "lavender",
    phase: i / 3,
    hide: AI_HIDE,
    points: [[input.x + input.w, input.y + 70], [AI_BUS, input.y + 70], [AI_BUS, 540], [AI_HUB.x + AI_HUB.w, 540], [AI_FAN, 540], [AI_FAN, AI_OUTPUTS[i].y + 70], [AI_OUTPUTS[i].x, AI_OUTPUTS[i].y + 70]]
}));

function aiDemo(ctx, panel, inner){
    paint(ctx, inner, (W, H) => {
        frame(ctx, W, H, "violet");
        header(ctx, W, panel, "brain", "upper");
        diagram(ctx, () => {
            arrows(ctx, AI_ARROWS);
            for(const n of AI_INPUTS) node(ctx, n);
            hub(ctx, AI_HUB);
            for(const n of AI_OUTPUTS) node(ctx, n);
            node(ctx, AI_REVIEW);
            const note = "Pessoas aprovam e ajustam o que a IA sugere";
            fit(ctx, [note], AI_REVIEW.w - 390 - 24, 19, 14, 400);
            ctx.fillStyle = "rgba(210,222,255,.72)";
            ctx.fillText(note, AI_REVIEW.x + 390, AI_REVIEW.y + 64);
        });
        footer(ctx, H);
    });
}

// ---- 01 CORE HUB: entradas → central (regras e registro) → ações ----

const HUB_INPUTS = [
    { x: 60, y: 290, w: 270, h: 120, lines: ["MENSAGENS"], sub: "Pedidos de clientes", color: VIOLET, icon: "chat" },
    { x: 60, y: 430, w: 270, h: 120, lines: ["FORMULÁRIOS"], sub: "Cadastros e pedidos", color: CYAN, icon: "form" },
    { x: 60, y: 570, w: 270, h: 120, lines: ["PLANILHAS"], sub: "Dados da equipe", color: CYAN, icon: "sheet" },
    { x: 60, y: 710, w: 270, h: 120, lines: ["AGENDA"], sub: "Horários marcados", color: VIOLET, icon: "calendar" }
];
const HUB_CENTER = { x: 420, y: 360, w: 360, h: 400, color: CYAN, icon: "servers", scale: 3.6, label: "CENTRAL DE AUTOMAÇÃO", sub: "Regras · etapas · registro" };
const HUB_OUTPUTS = [
    { x: 880, y: 320, w: 268, h: 130, lines: ["AVISOS"], sub: "Clientes e equipe", color: CYAN, icon: "bell" },
    { x: 880, y: 495, w: 268, h: 130, lines: ["APROVAÇÕES"], sub: "Na hora certa", color: VIOLET, icon: "check" },
    { x: 880, y: 670, w: 268, h: 130, lines: ["REGISTROS"], sub: "Cada etapa salva", color: CYAN, icon: "doc" }
];
const HUB_IN = 375;
const HUB_OUT = 830;
const HUB_Y = 560;
const HUB_ARROWS = [
    ...HUB_INPUTS.map((n) => ({ points: [[n.x + n.w, n.y + n.h / 2], [HUB_IN, n.y + n.h / 2]], head: false })),
    { points: [[HUB_IN, HUB_INPUTS[0].y + 60], [HUB_IN, HUB_INPUTS[3].y + 60]], head: false },
    [[HUB_IN, HUB_Y], [HUB_CENTER.x - 4, HUB_Y]],
    { points: [[HUB_CENTER.x + HUB_CENTER.w, HUB_Y], [HUB_OUT, HUB_Y]], head: false },
    ...HUB_OUTPUTS.map((n) => [[HUB_OUT, HUB_Y], [HUB_OUT, n.y + n.h / 2], [n.x - 4, n.y + n.h / 2]])
];
const HUB_HIDE = [[HUB_CENTER.x, HUB_CENTER.y, HUB_CENTER.x + HUB_CENTER.w, HUB_CENTER.y + HUB_CENTER.h]];
const HUB_ROUTES = [[0, 0], [1, 1], [2, 2], [3, 1]].map(([from, to], i) => ({
    color: i % 2 ? "cyan" : "lavender",
    phase: i / 4,
    hide: HUB_HIDE,
    points: [[HUB_INPUTS[from].x + HUB_INPUTS[from].w, HUB_INPUTS[from].y + 60], [HUB_IN, HUB_INPUTS[from].y + 60], [HUB_IN, HUB_Y], [HUB_CENTER.x + HUB_CENTER.w, HUB_Y], [HUB_OUT, HUB_Y], [HUB_OUT, HUB_OUTPUTS[to].y + 65], [HUB_OUTPUTS[to].x, HUB_OUTPUTS[to].y + 65]]
}));

function hubDemo(ctx, panel, inner){
    paint(ctx, inner, (W, H) => {
        frame(ctx, W, H, "cyan");
        header(ctx, W, panel, "servers", "upper");
        diagram(ctx, () => {
            arrows(ctx, HUB_ARROWS);
            for(const n of HUB_INPUTS) node(ctx, n);
            hub(ctx, HUB_CENTER);
            for(const n of HUB_OUTPUTS) node(ctx, n);
        });
        footer(ctx, H);
    });
}

// ---- 03 CRM: funil de etapas, próximos passos e indicadores ----

const CRM_STAGES = ["NOVO CONTATO", "EM ATENDIMENTO", "PROPOSTA", "CLIENTE"];
const CRM_CARDS = [3, 2, 2, 1];
const CRM_COL = { x: 60, y: 290, w: 248, h: 300, gap: 32 };
const CRM_TRACK = 640;
const crmX = (i) => CRM_COL.x + i * (CRM_COL.w + CRM_COL.gap);
const CRM_ROUTES = [0, 0.5].map((phase, i) => ({
    color: i ? "lavender" : "cyan",
    phase,
    hide: [],
    points: [[crmX(0) + CRM_COL.w / 2, CRM_TRACK], [crmX(3) + CRM_COL.w / 2, CRM_TRACK]]
}));

function crmDemo(ctx, panel, inner){
    paint(ctx, inner, (W, H) => {
        frame(ctx, W, H, "violet");
        header(ctx, W, panel, "chart", "upper");
        ctx.save();
        ctx.translate(DX, 0);

        // colunas do funil, com cartões de cliente (sem nomes nem valores)
        CRM_STAGES.forEach((stage, i) => {
            const x = crmX(i);
            const { y, w, h } = CRM_COL;
            const color = i % 2 ? CYAN : VIOLET;
            ctx.fillStyle = "rgba(6,10,28,.85)";
            ctx.fillRect(x, y, w, h);
            ctx.strokeStyle = color;
            ctx.lineWidth = 2.5;
            glow(ctx, color, 18);
            ctx.strokeRect(x, y, w, h);
            ctx.shadowBlur = 0;
            ctx.fillStyle = "#ffffff";
            ctx.letterSpacing = "1px";
            fit(ctx, [stage], w - 36, 21, 14, 700);
            ctx.fillText(stage, x + 18, y + 42);
            ctx.letterSpacing = "0px";
            ctx.fillStyle = color === CYAN ? "rgba(126,240,255,.3)" : "rgba(180,140,255,.35)";
            ctx.fillRect(x + 18, y + 58, w - 36, 2);
            for(let c = 0; c < CRM_CARDS[i]; c++){
                const cy = y + 76 + c * 72;
                ctx.fillStyle = "rgba(20,30,64,.75)";
                ctx.fillRect(x + 16, cy, w - 32, 58);
                ctx.strokeStyle = color === CYAN ? "rgba(126,240,255,.45)" : "rgba(180,140,255,.5)";
                ctx.lineWidth = 1.5;
                ctx.strokeRect(x + 16, cy, w - 32, 58);
                ctx.beginPath();
                ctx.arc(x + 44, cy + 29, 13, 0, Math.PI * 2);
                ctx.stroke();
                ctx.fillStyle = "rgba(220,230,255,.55)";
                ctx.fillRect(x + 68, cy + 18, w - 120, 7);
                ctx.fillStyle = "rgba(220,230,255,.28)";
                ctx.fillRect(x + 68, cy + 34, (w - 120) * 0.6, 6);
            }
            // setas entre as etapas
            if(i < CRM_STAGES.length - 1){
                ctx.save();
                ctx.strokeStyle = CYAN;
                ctx.lineWidth = 3.5;
                glow(ctx, CYAN, 12);
                ctx.beginPath();
                const ax = x + w + CRM_COL.gap / 2;
                ctx.moveTo(ax - 7, y + h / 2 - 12); ctx.lineTo(ax + 5, y + h / 2); ctx.lineTo(ax - 7, y + h / 2 + 12);
                ctx.stroke();
                ctx.restore();
            }
        });

        // trilho do cliente pelas etapas
        ctx.save();
        ctx.strokeStyle = "rgba(126,240,255,.55)";
        ctx.lineWidth = 2.5;
        glow(ctx, CYAN, 10);
        ctx.beginPath();
        ctx.moveTo(crmX(0) + CRM_COL.w / 2, CRM_TRACK);
        ctx.lineTo(crmX(3) + CRM_COL.w / 2, CRM_TRACK);
        ctx.stroke();
        ctx.fillStyle = ICE;
        ctx.beginPath();
        for(let i = 0; i < 4; i++) dot(ctx, crmX(i) + CRM_COL.w / 2, CRM_TRACK, 7);
        ctx.fill();
        ctx.restore();

        // próximos passos
        const steps = { x: 60, y: 690, w: 500, h: 240 };
        const charts = { x: 600, y: 690, w: 548, h: 240 };
        for(const [box, color, label] of [[steps, CYAN, "PRÓXIMOS PASSOS"], [charts, VIOLET, "INDICADORES"]]){
            ctx.fillStyle = "rgba(6,10,28,.85)";
            ctx.fillRect(box.x, box.y, box.w, box.h);
            ctx.strokeStyle = color;
            ctx.lineWidth = 2.5;
            glow(ctx, color, 18);
            ctx.strokeRect(box.x, box.y, box.w, box.h);
            ctx.shadowBlur = 0;
            ctx.font = "700 21px Inter, sans-serif";
            ctx.letterSpacing = "3px";
            ctx.fillStyle = color === CYAN ? CYAN : LILAC;
            ctx.fillText(label, box.x + 24, box.y + 40);
            ctx.letterSpacing = "0px";
        }
        [["clock", "Retornar o contato"], ["doc", "Enviar a proposta"], ["check", "Confirmar o atendimento"]].forEach(([kind, text], i) => {
            const y = steps.y + 92 + i * 52;
            icon(ctx, kind, steps.x + 44, y - 8, ICE, 0.62, 3, 8);
            ctx.font = "500 22px Inter, sans-serif";
            ctx.fillStyle = "rgba(225,232,255,.9)";
            ctx.fillText(text, steps.x + 78, y);
        });

        // indicadores: barras crescentes e a tendência (ilustrativo, sem valores)
        const base = charts.y + charts.h - 30;
        const left = charts.x + 40;
        ctx.strokeStyle = "rgba(180,140,255,.45)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(left - 10, charts.y + 60); ctx.lineTo(left - 10, base); ctx.lineTo(charts.x + charts.w - 30, base);
        ctx.stroke();
        const heights = [34, 52, 64, 88, 108, 136];
        heights.forEach((h, i) => {
            const x = left + i * 74;
            const g = ctx.createLinearGradient(0, base - h, 0, base);
            g.addColorStop(0, "rgba(190,150,255,.85)");
            g.addColorStop(1, "rgba(120,80,255,.2)");
            ctx.fillStyle = g;
            ctx.fillRect(x, base - h, 40, h);
            ctx.strokeStyle = VIOLET;
            ctx.lineWidth = 2;
            glow(ctx, VIOLET, 12);
            ctx.strokeRect(x, base - h, 40, h);
            ctx.shadowBlur = 0;
        });
        ctx.strokeStyle = CYAN;
        ctx.fillStyle = CYAN;
        ctx.lineWidth = 3;
        glow(ctx, CYAN, 12);
        arrow(ctx, heights.map((h, i) => [left + i * 74 + 20, base - h - 18]));
        ctx.shadowBlur = 0;
        ctx.restore();

        footer(ctx, H);
    });
}

// ---- catálogo: área útil (px), faces e pacotes de cada painel ----
// Todos com a mesma altura de vidro; o WhatsApp é mais largo (fluxo horizontal), como na referência.

const WIDE = { w: 1408, h: 1024 };   // 1,375

export const FACES = {
    whatsapp: {
        inner: WIDE,
        wall: whatsappFace,
        demo: null,
        routes: {
            wall: [
                { color: "cyan", phase: 0, hide: [[516, 0, 854, 1024]], points: [[400, 635], [850, 635], [925, 635], [925, 410], [1000, 410]] },
                { color: "lavender", phase: 0.5, hide: [[516, 0, 854, 1024]], points: [[400, 635], [850, 635], [925, 635], [925, 855], [1000, 855]] }
            ],
            demo: []
        }
    },
    ai: { inner: NARROW, wall: wallFace("brain", VIOLET, "violet"), demo: aiDemo, routes: { wall: [], demo: shift(AI_ROUTES) } },
    central: { inner: NARROW, wall: wallFace("servers", CYAN, "cyan"), demo: hubDemo, routes: { wall: [], demo: shift(HUB_ROUTES) } },
    crm: { inner: NARROW, wall: wallFace("chart", VIOLET, "violet"), demo: crmDemo, routes: { wall: [], demo: shift(CRM_ROUTES) } }
};

// fontes usadas nas faces (redesenho quando a Inter carregar)
export const FONTS = ["700 62px Inter", "600 66px Inter", "600 30px Inter", "500 22px Inter", "500 19px Inter", "400 19px Inter"];
