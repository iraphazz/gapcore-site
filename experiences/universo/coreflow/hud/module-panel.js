// PAINEL DOS MÓDULOS — interface dos módulos físicos de um mundo (hoje: o terminal do Automation)
// Pontos de seleção: botões HTML presos às âncoras 3D dos módulos (como os marcadores: um
// transform por quadro, só quando muda mais de meio pixel). Painel: um só, estático no
// coreflow.html; trocar de módulo troca o texto no lugar.
//   attach(world) → montagem completa ("coreflow:world-ready"): os pontos aparecem
//   detach()      → início de qualquer viagem: fecha, apaga o realce e solta o enquadramento
// Linha-guia em cotovelo: sobe do módulo, passa por cima do banco e segue até o painel (não cruza
// os outros módulos); com a folha do celular, desce direto até ela.
// Ao abrir, rig.frame desloca a cena para o espaço livre ao lado (ou acima, no celular) do painel.
// Ouvintes globais (Esc, clique na cena, resize) só existem com o painel aberto (AbortController).
// Teclado: pontos e abas são botões; setas percorrem as abas; Esc fecha e devolve o foco ao ponto.
// Movimento reduzido: sem deslizes, linha-guia ou enquadramento animados — trocas secas.

import * as THREE from "three";

const FRAME_DURATION = 0.9;   // s do deslocamento da cena ao abrir/fechar
const LEADER_BASE = 100;      // px da linha-guia em escala 1 (o CSS desenha 100 px)
const LEADER_INSET = 28;      // px: a linha-guia não chega nos cantos do painel
const LEADER_START = 20;      // px do centro do ponto até onde a linha nasce (borda da cantoneira)
const LEADER_CLEAR = 46;      // px acima do ponto mais alto do banco: o cotovelo passa por cima das baias
const DESKTOP_MAX_Y = 0.68;   // fração da altura: o banco sobe até aqui com o painel ao lado
const SHEET_Y = 0.5;          // fração do espaço acima da folha (celular) onde o banco fica

const clamp = THREE.MathUtils.clamp;

export function createModulePanel({ root, camera, frame, reducedMotion }){

    const gsap = window.gsap;
    const canvas = root.parentElement.querySelector(".cf-scene");
    const layer = root.querySelector(".cf-modules");
    const [leaderHead, leaderTail] = root.querySelectorAll(".cf-panel-leader");
    const panel = root.querySelector(".cf-panel");
    const code = panel.querySelector(".cf-panel-code");
    const tag = panel.querySelector(".cf-panel-tag");
    const tabs = panel.querySelector(".cf-panel-tabs");
    const scroller = panel.querySelector(".cf-panel-scroll");
    const body = panel.querySelector(".cf-panel-body");
    const title = panel.querySelector(".cf-panel-title");
    const problem = panel.querySelector(".cf-panel-problem");
    const solution = panel.querySelector(".cf-panel-solution");
    const benefits = panel.querySelector(".cf-panel-benefits");

    let world = null;   // mundo ligado (pontos visíveis)
    let built = null;   // mundo cujos pontos e abas já existem no DOM (reaproveitados na volta)
    let items = new Map();
    let current = null; // módulo aberto no painel
    let session = null; // AbortController dos ouvintes globais do painel aberto
    let rect = null;    // caixa do painel (sem o transform da entrada)
    let frameTween = null;
    let leaderTween = null;
    let swapTween = null;
    let resizeQueued = false;
    const leaderTransforms = new Map();
    const leaderState = { p: 0 };
    const center = new THREE.Vector3();
    const view = new THREE.Vector3();
    const projected = new THREE.Vector3();
    const point = { x: 0, y: 0, behind: false, depth: 0 };

    // ponto 3D → pixels da viewport (e profundidade no espaço da câmera)
    const toScreen = (anchor) => {
        view.copy(anchor).applyMatrix4(camera.matrixWorldInverse);
        projected.copy(anchor).project(camera);
        point.x = (projected.x * 0.5 + 0.5) * window.innerWidth;
        point.y = (-projected.y * 0.5 + 0.5) * window.innerHeight;
        point.behind = view.z > 0;
        point.depth = -view.z;
        return point;
    };

    // ---- DOM (ouvintes presos aos próprios nós: somem junto com eles) ----

    const build = (target) => {
        layer.replaceChildren();
        tabs.replaceChildren();
        items = new Map();
        center.set(0, 0, 0);
        for(const module of target.interface.modules){
            const hotspot = document.createElement("button");
            hotspot.type = "button";
            hotspot.className = "cf-hotspot";
            hotspot.setAttribute("aria-label", `Módulo ${module.tag}: ${module.title}`);
            hotspot.setAttribute("aria-controls", "cf-panel");
            hotspot.setAttribute("aria-expanded", "false");
            hotspot.innerHTML = `
                <span class="cf-hotspot-reticle" aria-hidden="true"></span>
                <span class="cf-hotspot-dot" aria-hidden="true"></span>
                <span class="cf-hotspot-label" aria-hidden="true"><b>${module.index}</b> ${module.tag}</span>`;
            hotspot.addEventListener("click", () => {
                if(current === module.id) close({ returnFocus: true });
                else select(module.id, { moveFocus: true });
            });
            layer.appendChild(hotspot);

            const tab = document.createElement("button");
            tab.type = "button";
            tab.className = "cf-panel-tab";
            tab.setAttribute("role", "tab");
            tab.setAttribute("aria-controls", "cf-panel-body");
            tab.innerHTML = `<b>${module.index.split(".")[1].padStart(2, "0")}</b><span>${module.tag}</span>`;
            tab.addEventListener("click", () => select(module.id));
            tabs.appendChild(tab);

            items.set(module.id, { module, hotspot, tab, x: NaN, y: NaN, off: null });
            center.add(module.anchor);
        }
        center.divideScalar(Math.max(items.size, 1));
        built = target;
    };

    // abas: setas/Home/End trocam o módulo (ativação automática), foco acompanha
    tabs.addEventListener("keydown", (event) => {
        const list = [...items.values()];
        const index = list.findIndex((item) => item.tab === document.activeElement);
        const moves = { ArrowRight: index + 1, ArrowDown: index + 1, ArrowLeft: index - 1, ArrowUp: index - 1, Home: 0, End: list.length - 1 };
        if(index < 0 || !(event.key in moves)) return;
        event.preventDefault();
        const next = list[(moves[event.key] + list.length) % list.length];
        select(next.module.id);
        next.tab.focus();
    });

    panel.querySelector(".cf-panel-close").addEventListener("click", () => close({ returnFocus: true }));

    const sync = () => {
        for(const [id, item] of items){
            const selected = id === current;
            item.hotspot.classList.toggle("is-selected", selected);
            item.hotspot.setAttribute("aria-expanded", String(selected));
            item.tab.setAttribute("aria-selected", String(selected));
            item.tab.tabIndex = selected ? 0 : -1;
        }
    };

    const render = (module, animate) => {
        code.textContent = `[${module.index}]`;
        tag.textContent = module.tag;
        title.textContent = module.title;
        problem.textContent = module.problem;
        solution.textContent = module.solution;
        benefits.replaceChildren(...module.benefits.map((text) => {
            const li = document.createElement("li");
            li.textContent = text;
            return li;
        }));
        scroller.scrollTop = 0;
        if(swapTween) swapTween.kill();
        swapTween = animate && !reducedMotion
            ? gsap.fromTo(body, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.35, ease: "power2.out", clearProps: "opacity,transform" })
            : null;
    };

    // ---- enquadramento (rig.frame) ----

    const frameTo = (x, y) => {
        if(frameTween) frameTween.kill();
        frameTween = null;
        if(reducedMotion) Object.assign(frame, { x, y });
        else frameTween = gsap.to(frame, { x, y, duration: FRAME_DURATION, ease: "power2.inOut" });
    };

    const isSheet = () => rect.right - rect.left >= window.innerWidth * 0.9;

    const measure = () => {
        rect = { left: panel.offsetLeft, top: panel.offsetTop, right: panel.offsetLeft + panel.offsetWidth, bottom: panel.offsetTop + panel.offsetHeight };
    };

    // leva o centro do banco ao meio do espaço livre: à esquerda do painel lateral ou acima da
    // folha. Medido na câmera atual (já com o enquadramento em curso), então trocar de módulo
    // ou girar o celular no meio da animação continua certo.
    const reframe = () => {
        const width = window.innerWidth;
        const height = window.innerHeight;
        camera.updateMatrixWorld();
        const { x, y, depth } = toScreen(center);
        if(depth <= 0) return;
        const sheet = isSheet();
        const tx = sheet ? width / 2 : rect.left / 2;
        const ty = sheet ? rect.top * SHEET_Y : clamp(y, height * 0.3, height * DESKTOP_MAX_Y);
        const halfHeight = depth * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
        const halfWidth = halfHeight * camera.aspect;
        // câmera para a direita → cena para a esquerda (e o mesmo na vertical)
        frameTo(frame.x - ((tx - x) / width) * 2 * halfWidth, frame.y + ((ty - y) / height) * 2 * halfHeight);
    };

    // ---- abrir / trocar / fechar ----

    const onKeydown = (event) => {
        // Esc já tratado por outro controle (lista de qualidade) não fecha o painel
        if(event.key === "Escape" && !event.defaultPrevented) close({ returnFocus: true });
    };
    // só um clique na cena vazia fecha (marcadores, qualidade e o próprio painel não)
    const onPointerdown = (event) => {
        if(event.target === canvas) close();
    };
    const onResize = () => {
        if(resizeQueued) return;
        resizeQueued = true;
        requestAnimationFrame(() => {
            resizeQueued = false;
            if(!current) return;
            measure();
            reframe();
        });
    };

    const drawLeaderIn = () => {
        if(leaderTween) leaderTween.kill();
        leaderTween = null;
        if(reducedMotion){
            leaderState.p = 1;
            return;
        }
        leaderState.p = 0;
        leaderTween = gsap.to(leaderState, { p: 1, duration: 0.5, delay: 0.15, ease: "power2.out" });
    };

    const open = () => {
        session = new AbortController();
        const { signal } = session;
        document.addEventListener("keydown", onKeydown, { signal });
        document.addEventListener("pointerdown", onPointerdown, { signal });
        window.addEventListener("resize", onResize, { signal });
        panel.classList.add("is-open");
        root.classList.add("has-panel");
        measure();
        reframe();
    };

    const select = (id, { moveFocus = false } = {}) => {
        const item = items.get(id);
        if(!world || !item || id === current) return;
        const opening = current === null;
        current = id;
        render(item.module, !opening);
        sync();
        world.focus(id);
        if(opening) open();
        drawLeaderIn();
        if(moveFocus) title.focus({ preventScroll: true });
    };

    const close = ({ returnFocus = false } = {}) => {
        if(current === null) return;
        const last = items.get(current);
        current = null;
        session.abort();
        session = null;
        panel.classList.remove("is-open");
        root.classList.remove("has-panel");
        if(leaderTween) leaderTween.kill();
        leaderTween = null;
        sync();
        if(world) world.focus(null);
        frameTo(0, 0);
        if(returnFocus && last) last.hotspot.focus({ preventScroll: true });
    };

    // ---- quadro a quadro (depois da câmera, antes do render) ----

    // um segmento reto de (x1, y1) até (x2, y2), desenhado até `length` px (escrita só se mudou)
    const segment = (element, x1, y1, x2, y2, length) => {
        const angle = Math.atan2(y2 - y1, x2 - x1);
        const transform = length > 0.5
            ? `translate3d(${x1.toFixed(1)}px, ${y1.toFixed(1)}px, 0) rotate(${angle.toFixed(4)}rad) scaleX(${(length / LEADER_BASE).toFixed(4)})`
            : "scaleX(0)";
        if(leaderTransforms.get(element) !== transform){
            leaderTransforms.set(element, transform);
            element.style.transform = transform;
        }
    };

    const drawLeader = () => {
        const item = items.get(current);
        if(!item || item.off || !rect){
            segment(leaderHead, 0, 0, 0, 0, 0);
            segment(leaderTail, 0, 0, 0, 0, 0);
            return;
        }
        const sheet = isSheet();
        let top = Infinity;
        for(const other of items.values()) if(!other.off) top = Math.min(top, other.y);
        // cotovelo: acima do banco (lateral) ou na borda da folha (celular)
        const ex = sheet ? clamp(item.x, rect.left + LEADER_INSET, rect.right - LEADER_INSET) : rect.left;
        const ey = sheet ? rect.top : clamp(top - LEADER_CLEAR, rect.top + LEADER_INSET, rect.bottom - LEADER_INSET);
        const y0 = item.y + (ey > item.y ? LEADER_START : -LEADER_START);
        const head = Math.abs(ey - y0);
        const tail = Math.abs(ex - item.x);
        const drawn = (head + tail) * leaderState.p;
        segment(leaderHead, item.x, y0, item.x, ey, Math.min(head, drawn));
        segment(leaderTail, item.x, ey, ex, ey, Math.max(0, drawn - head));
    };

    return {
        attach(target){
            if(world === target || !target || !target.interface) return;
            if(built !== target) build(target);
            world = target;
            for(const item of items.values()){
                item.x = NaN;
                item.off = null;
            }
            sync();
            root.classList.add("has-modules");
        },
        detach(){
            if(!world) return;
            close();
            world = null;
            root.classList.remove("has-modules");
        },
        get current(){ return current; },
        select,
        close,
        update(){
            if(!world) return;
            const width = window.innerWidth;
            const height = window.innerHeight;
            camera.updateMatrixWorld();
            for(const item of items.values()){
                const { x, y, behind } = toScreen(item.module.anchor);
                const off = behind || x < 0 || x > width || y < 0 || y > height;
                if(item.off !== off){
                    item.off = off;
                    item.hotspot.classList.toggle("is-off", off);
                }
                if(!off && !(Math.abs(x - item.x) <= 0.5 && Math.abs(y - item.y) <= 0.5)){
                    item.x = x;
                    item.y = y;
                    item.hotspot.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
                }
            }
            if(current) drawLeader();
        }
    };
}
