// SELETOR DE QUALIDADE (HUD, canto superior direito)
// "QUALITY · AUTO · HIGH" ou "QUALITY · LOW". Um clique abre a lista (AUTO, LOW, MEDIUM, HIGH);
// a escolha passa pelo quality-control.js, que aplica de verdade. Depois de cada troca, uma linha
// curta diz o que valeu na hora e o que só vale na próxima visita — nada é fingido.
// Teclado: Enter/Espaço abre, setas percorrem, Esc fecha; clique fora também fecha.

const LABEL = { auto: "AUTO", low: "LOW", medium: "MEDIUM", high: "HIGH" };

// o que só vale na próxima visita, em versão curta (linha de status) e por extenso (nota da lista)
const pendingShort = (keys) => [...new Set(keys.map((key) => (key === "antialias" ? "AA" : "MODULES")))].join(" + ");
const pendingLong = (keys) => {
    const parts = [];
    if(keys.includes("antialias")) parts.push("anti-aliasing");
    if(keys.includes("wheelModules") || keys.includes("ringModules")) parts.push("wheel and ring modules");
    return parts.join(", ");
};
const STATUS_MS = 4200;

export function createQualitySelector({ root, control }){

    if(!root) return null;

    const toggle = root.querySelector(".cf-quality-toggle");
    const value = root.querySelector(".cf-quality-value");
    const tier = root.querySelector(".cf-quality-tier");
    const menu = root.querySelector(".cf-quality-menu");
    const note = root.querySelector(".cf-quality-note");
    const status = root.querySelector(".cf-quality-status");
    const items = [...menu.querySelectorAll("[data-quality]")];
    let statusTimer = 0;

    // o que foi aplicado + o que só vale na próxima visita (antialias, módulos), em qualquer modo
    const describe = () => {
        const applied = control.mode === "auto" ? `AUTO · ${LABEL[control.tier]} · ADAPTIVE` : `${LABEL[control.mode]} APPLIED`;
        const pending = control.pending;
        return pending.length ? `${applied} · ${pendingShort(pending)}: NEXT VISIT` : applied;
    };

    const render = () => {
        const auto = control.mode === "auto";
        value.textContent = LABEL[control.mode];
        tier.textContent = auto ? LABEL[control.tier] : "";
        root.classList.toggle("is-auto", auto);
        root.classList.toggle("is-partial", control.pending.length > 0);
        for(const item of items) item.setAttribute("aria-checked", String(item.dataset.quality === control.mode));
        const live = auto
            ? "Adaptive: resolution and detail follow performance."
            : "Applied live: resolution, particles, asteroids, drones, filtering.";
        note.textContent = control.pending.length
            ? `${live}
Next visit: ${pendingLong(control.pending)} (built with the page).`
            : live;
    };

    const flash = (text) => {
        clearTimeout(statusTimer);
        status.textContent = text;
        status.classList.add("is-visible");
        statusTimer = setTimeout(() => status.classList.remove("is-visible"), STATUS_MS);
    };

    const isOpen = () => !menu.hidden;

    const open = () => {
        // a confirmação anterior sai: a lista ocupa o mesmo canto
        clearTimeout(statusTimer);
        status.classList.remove("is-visible");
        status.textContent = "";
        menu.hidden = false;
        toggle.setAttribute("aria-expanded", "true");
        const current = items.find((item) => item.dataset.quality === control.mode) || items[0];
        current.focus();
    };

    const close = ({ focusToggle = false } = {}) => {
        if(!isOpen()) return;
        menu.hidden = true;
        toggle.setAttribute("aria-expanded", "false");
        if(focusToggle) toggle.focus();
    };

    toggle.addEventListener("click", () => (isOpen() ? close() : open()));

    for(const item of items){
        item.addEventListener("click", () => {
            const next = item.dataset.quality;
            const changed = next !== control.mode;
            control.set(next);
            close({ focusToggle: true });
            if(changed) flash(describe());
        });
    }

    menu.addEventListener("keydown", (event) => {
        const index = items.indexOf(document.activeElement);
        const moves = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: items.length - 1 };
        if(event.key in moves){
            event.preventDefault();
            items[(moves[event.key] + items.length) % items.length].focus();
        }else if(event.key === "Escape"){
            event.preventDefault();
            close({ focusToggle: true });
        }else if(event.key === "Tab"){
            close();
        }
    });

    // clique em qualquer outro ponto fecha (sem engolir o clique: marcadores seguem funcionando)
    document.addEventListener("pointerdown", (event) => {
        if(isOpen() && !root.contains(event.target)) close();
    });

    // o regulador desceu um tier sozinho (AUTO): o rótulo acompanha
    control.onChange(() => {
        const before = tier.textContent;
        render();
        if(control.mode === "auto" && before && before !== tier.textContent) flash(describe());
    });

    render();
    return { render };
}
