// ESTADO DO CRM — dados e motion, sem desenho
// Um só CRM: o holograma (dashboard.js, Canvas 2D) e a projeção Full HD (projection.js, HTML)
// leem este estado e pedem ações a ele. Ninguém guarda cópia: expandir ou recolher não reinicia nada.
//   dados    → negociações por etapa (lista completa; o holograma mostra as primeiras quatro),
//              indicadores (valor animado + histórico), registro de atividades, ajustes
//   motion   → a cada CYCLE s uma ação automática: proposta → fechamento (ganha), lead novo,
//              contato → proposta, novos → contato. Uma negociação em movimento leva MOVE s
//              (fica em `moving`); depois de uma ação do visitante o ciclo espera IDLE_AFTER_INPUT
//   eventos  → on(tipo, fn): "move-start", "move-end", "lead", "archive", "won", "change"
// Valores de demonstração, gerados localmente a partir de um número (seed): sem nomes de pessoas,
// sem integração. update(dt) é chamado uma vez por quadro (holo.js).

export const STAGES = ["Novos", "Contato", "Proposta", "Fechamento"];
export const ORIGINS = ["Site", "Indicação", "Campanha", "Redes Sociais", "Outros"];
export const MOVE = 1.15;
const CYCLE = 3.4;
const IDLE_AFTER_INPUT = 4;
const HISTORY = 30;
const ORIGIN_WEIGHTS = [0.4, 0.24, 0.18, 0.11, 0.07];

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const brl = (v) => "R$ " + Math.round(v).toLocaleString("pt-BR");
export const valueOf = (seed) => 900 + ((seed * 7919) % 22) * 100;
const originOf = (seed) => {
    const u = ((seed * 2654435761) % 1000) / 1000;
    let acc = 0;
    for(let i = 0; i < ORIGIN_WEIGHTS.length; i++){
        acc += ORIGIN_WEIGHTS[i];
        if(u < acc) return ORIGINS[i];
    }
    return ORIGINS[ORIGINS.length - 1];
};

export function createCrmState({ reducedMotion = false } = {}){

    const listeners = new Map();
    const emit = (type, detail) => {
        for(const fn of listeners.get(type) || []) fn(detail);
        if(type !== "change") for(const fn of listeners.get("change") || []) fn({ type, ...detail });
    };

    let clock = 0;
    let seedCounter = 40;
    let cycle = 0;
    let lastInput = -99;
    let nextAuto = CYCLE + 2.6;
    let activityId = 0;
    const settings = { auto: !reducedMotion };

    const makeCard = (stage, created) => {
        const seed = seedCounter++;
        return { id: `card-${seed}`, seed, number: 2400 + seed, stage, won: stage === 3, value: valueOf(seed), origin: originOf(seed), created };
    };
    const columns = [[], [], [], []];
    [12, 8, 5, 3].forEach((n, stage) => {
        for(let i = 0; i < n; i++) columns[stage].push(makeCard(stage, -60 * (i + 1 + stage * 4)));
    });

    const openValue = () => columns.slice(0, 3).flat().reduce((sum, card) => sum + card.value, 0);
    let wonTotal = columns[3].reduce((sum, card) => sum + card.value, 0);

    // histórico de 30 pontos por indicador (o holograma mostra os 14 últimos)
    const history = (end, slope, wobble, seed) => Array.from({ length: HISTORY }, (_, k) => end - (HISTORY - 1 - k) * slope + Math.sin(k * 1.7 + seed) * wobble);
    const kpis = [
        { id: "kpi-pipeline", label: "Pipeline aberto", icon: "money", value: openValue(), delta: "+12%", fmt: (v) => brl(Math.round(v / 100) * 100), unit: 1000, tint: ["#b06bff", "#7b2cbf"] },
        { id: "kpi-leads", label: "Leads novos", icon: "user", value: 127, delta: "+24%", fmt: (v) => String(Math.round(v)), unit: 1, tint: ["#3fc9e8", "#3b5bdb"] },
        { id: "kpi-conv", label: "Conversão", icon: "percent", value: 32, delta: "+8%", fmt: (v) => `${v.toFixed(0)}%`, unit: 1, tint: ["#e05bff", "#9d4edd"] },
        { id: "kpi-won", label: "Negociações ganhas", icon: "trophy", value: wonTotal, delta: "+27%", fmt: (v) => brl(Math.round(v / 100) * 100), unit: 1000, tint: ["#2fd08f", "#167a5a"] }
    ];
    kpis[0].history = history(kpis[0].value / 1000, 0.55, 0.9, 1);
    kpis[1].history = history(127, 2.2, 3, 2);
    kpis[2].history = history(32, 0.28, 0.6, 3);
    kpis[3].history = history(wonTotal / 1000, 0.15, 0.25, 4);
    for(const kpi of kpis){
        kpi.shown = kpi.value;
        kpi.shift = 0; // 0…1: ponto novo entrando no gráfico
    }

    const activities = [];
    const log = (type, text, detail, card = null) => {
        activities.unshift({ id: ++activityId, type, text, detail, card: card ? card.id : null, time: clock });
        if(activities.length > 24) activities.pop();
    };
    log("lead", "Lead adicionado", `Negociação #${columns[0][0].number} · ${columns[0][0].origin}`, columns[0][0]);
    log("proposal", "Proposta enviada", `Negociação #${columns[2][0].number} · ${brl(columns[2][0].value)}`, columns[2][0]);
    log("won", "Negociação ganha", `Negociação #${columns[3][0].number} · ${brl(columns[3][0].value)}`, columns[3][0]);
    for(const [i, a] of activities.entries()) a.time = -(i + 1) * 300;

    let moving = null; // { card, from, to, t }

    const pushPoint = (i) => {
        const kpi = kpis[i];
        const last = kpi.history[kpi.history.length - 1];
        const target = kpi.value / kpi.unit;
        kpi.history.push(last + (target - last) * 0.6 + Math.sin(clock * 3.1 + i) * (kpi.unit > 1 ? 0.4 : 0.6));
        kpi.history.shift();
        kpi.shift = reducedMotion ? 0 : 1;
    };
    const refreshValues = () => {
        kpis[0].value = openValue();
        kpis[3].value = wonTotal;
    };

    const find = (id) => {
        for(const list of columns){
            const card = list.find((c) => c.id === id);
            if(card) return card;
        }
        return moving && moving.card.id === id ? moving.card : null;
    };

    const land = (card, to) => {
        card.stage = to;
        columns[to].unshift(card);
        if(to === 3 && !card.won){
            card.won = true;
            wonTotal += card.value;
            kpis[2].value = Math.min(36, kpis[2].value + 0.4);
            refreshValues();
            pushPoint(0);
            pushPoint(2);
            pushPoint(3);
            log("won", "Negociação ganha", `Negociação #${card.number} · ${brl(card.value)}`, card);
            emit("won", { card });
        }else{
            refreshValues();
            log(to === 2 ? "proposal" : "advance", to === 2 ? "Proposta enviada" : `Avançou para ${STAGES[to]}`, `Negociação #${card.number} · ${brl(card.value)}`, card);
        }
        if(columns[3].length > 5) archive();
    };

    const finishMove = () => {
        const { card, from, to } = moving;
        moving = null;
        land(card, to);
        emit("move-end", { card, from, to });
    };

    // avança uma etapa (com o arraste animado de MOVE s); false se não deu
    const advance = (card) => {
        if(!card || moving || card.stage >= 3) return false;
        const from = card.stage;
        const index = columns[from].indexOf(card);
        if(index < 0) return false;
        columns[from].splice(index, 1);
        moving = { card, from, to: from + 1, t: 0 };
        emit("move-start", { card, from, to: from + 1, index });
        if(reducedMotion) finishMove();
        return true;
    };

    // move direto (arrastar e soltar na projeção): sem animação de arco
    const moveTo = (card, to) => {
        if(!card || moving || card.stage === to || to < 0 || to > 3) return false;
        const from = card.stage;
        const index = columns[from].indexOf(card);
        if(index < 0) return false;
        columns[from].splice(index, 1);
        if(from === 3 && card.won){
            card.won = false;
            wonTotal -= card.value;
        }
        land(card, to);
        emit("move-end", { card, from, to, direct: true });
        return true;
    };

    const archive = (card = null) => {
        const won = columns[3];
        const target = card || won[won.length - 1];
        const index = won.indexOf(target);
        if(index < 0) return false;
        won.splice(index, 1);
        log("archive", "Negociação arquivada", `Negociação #${target.number} · ganha`, target);
        emit("archive", { card: target });
        return true;
    };

    const addDeal = (stage = 0, { lead = stage === 0 } = {}) => {
        if(columns[stage].length >= 18) return null;
        const card = makeCard(stage, clock);
        columns[stage].unshift(card);
        if(lead){
            if(kpis[1].value < 134) kpis[1].value += 1;
            kpis[2].value = Math.max(29, kpis[2].value - 0.2);
            pushPoint(1);
        }
        if(stage === 3) wonTotal += card.value;
        refreshValues();
        pushPoint(0);
        log("lead", stage === 0 ? "Lead adicionado" : `Negociação criada em ${STAGES[stage]}`, `Negociação #${card.number} · ${card.origin}`, card);
        emit("lead", { card });
        return card;
    };

    const autoStep = () => {
        const step = cycle++ % 4;
        if(step === 1){
            if(columns[0].length < 15) addDeal(0);
            return;
        }
        const from = step === 0 ? 2 : step === 2 ? 1 : 0;
        const card = columns[from][0];
        if(card) advance(card);
        else addDeal(0);
    };

    const input = () => {
        lastInput = clock;
    };

    return {
        STAGES,
        ORIGINS,
        columns,
        kpis,
        activities,
        settings,
        get clock(){ return clock; },
        get moving(){ return moving; },
        get counts(){ return columns.map((list) => list.length); },
        get wonTotal(){ return wonTotal; },
        totalOf(stage){ return columns[stage].reduce((sum, card) => sum + card.value, 0); },
        find,
        on(type, fn){
            if(!listeners.has(type)) listeners.set(type, new Set());
            listeners.get(type).add(fn);
            return () => listeners.get(type).delete(fn);
        },

        // ações (holograma e projeção); cada uma conta como interação do visitante. Uma negociação em
        // movimento automático termina na hora: a ação do visitante nunca é ignorada
        advance(card){ input(); const c = typeof card === "string" ? find(card) : card; if(moving && moving.card !== c) finishMove(); return advance(c); },
        moveTo(card, to){ input(); const c = typeof card === "string" ? find(card) : card; if(moving) finishMove(); return moveTo(c, to); },
        archive(card){ input(); return archive(typeof card === "string" ? find(card) : card); },
        addDeal(stage = 0){ input(); return addDeal(stage); },
        pushPoint(i){ input(); pushPoint(i); emit("kpi", { index: i }); },
        setAuto(on){ settings.auto = !!on; nextAuto = clock + 1; emit("settings", {}); },

        // um quadro: indicadores animam, negociação em movimento avança, ciclo automático
        update(dt, { booted = true } = {}){
            clock += dt;
            const kv = 1 - Math.exp(-dt * 3.5);
            for(const kpi of kpis){
                kpi.shown = reducedMotion ? kpi.value : kpi.shown + (kpi.value - kpi.shown) * kv;
                kpi.shift = Math.max(0, kpi.shift - dt / 0.8);
            }
            if(moving){
                moving.t += dt;
                if(moving.t >= MOVE) finishMove();
            }
            if(settings.auto && booted && clock >= nextAuto && !moving){
                if(clock - lastInput < IDLE_AFTER_INPUT){
                    nextAuto = lastInput + IDLE_AFTER_INPUT;
                }else{
                    autoStep();
                    nextAuto = clock + CYCLE;
                }
            }
        }
    };
}

export const clampValue = clamp;
