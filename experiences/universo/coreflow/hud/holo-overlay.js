// PAINÉIS HOLOGRÁFICOS — interface (WhatsApp, IA, Central, CRM)
// O vidro 3D é do mundo (world/worlds/automation-core/holo-panels.js); aqui ficam a composição, o
// texto, a seleção e o fechamento. Marcação estática no coreflow.html (nada é criado por visita).
//   attach(world) → montagem completa do Automation Core ("coreflow:world-ready"): os vidros passam a
//                   responder a clique/toque (raycast na camada INTERIOR) e cada painel ganha o seu
//                   ponto de seleção (botões na ordem da parede)
//   detach()      → início de qualquer viagem: fecha só a interface (a volta do painel é do leave
//                   do mundo, que já começou) e solta os ouvintes
// Composição (storyboard aprovado): demonstração ampla à esquerda — o próprio vidro, que voa até o
// retângulo calculado aqui, na proporção daquele painel — e o painel de conteúdo à direita, na
// mesma altura. Celular em pé: o vidro acima, o conteúdo numa folha inferior. Com um painel
// aberto, identificação e marcadores recuam (voltam ao fechar); abrir outro troca direto.
// Pontos de seleção: botões para teclado sobre cada vidro (só aparecem com foco); com o vidro fora
// do quadro (tela estreita), viram etiquetas presas à borda, apontando para ele, empilhadas para
// cima (abaixo ficam os marcadores de destino presos à mesma borda).
// Fechar (X ou Esc): o conteúdo some e o vidro volta à parede; o foco volta ao ponto daquele painel.
// Ouvintes globais (Esc, resize) só existem com um painel aberto; os da cena, só com o mundo ligado.

import * as THREE from "three";

const EDGE_INSET = 34;  // px da borda para a etiqueta do vidro fora do quadro
const EDGE_MARGIN = 56; // centro do vidro mais perto que isso da borda lateral: quase todo fora, vira etiqueta
const EDGE_GAP = 52;    // px entre etiquetas empilhadas na mesma borda

export function createHoloOverlay({ root, camera }){

    const canvas = root.parentElement.querySelector(".cf-scene");
    const side = root.querySelector(".cf-holo-side");
    const scroller = side.querySelector(".cf-holo-side-scroll");
    const title = side.querySelector(".cf-holo-title");
    const problem = side.querySelector(".cf-holo-problem");
    const solution = side.querySelector(".cf-holo-solution");
    const benefits = side.querySelector(".cf-holo-benefits");
    const sheetQuery = window.matchMedia("(max-width: 640px)");
    const shortQuery = window.matchMedia("(max-height: 500px) and (orientation: landscape)");
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

    // um ponto de seleção por painel (ligado a um id no attach)
    const spots = [...root.querySelectorAll(".cf-holo-spot")].map((el) => ({
        el,
        index: el.querySelector(".cf-holo-spot-label b"),
        tag: el.querySelector(".cf-holo-spot-label span"),
        id: null,
        x: NaN,
        y: NaN,
        edge: null,
        flying: null
    }));
    const spotOf = (id) => spots.find((spot) => spot.id === id) || null;

    let holo = null;     // painéis do mundo ligado
    let current = null;  // painel aberto
    let hovered = null;
    let scene = null;    // AbortController dos ouvintes da cena (mundo ligado)
    let session = null;  // AbortController dos ouvintes globais (painel aberto)
    let demo = null;     // retângulo da demonstração (px): o vidro voa até ele
    const projected = new THREE.Vector3();
    const view = new THREE.Vector3();
    const marks = [];    // posições calculadas no quadro (reaproveitadas)

    // composição: demonstração (proporção do vidro) + conteúdo ao lado, centrados; ou folha no celular
    const measure = () => {
        const width = window.innerWidth;
        const height = window.innerHeight;
        const aspect = holo && current ? holo.aspectOf(current) : 1.375;
        if(sheetQuery.matches){
            for(const key of ["left", "top", "width", "height"]) side.style[key] = "";
            const sheetTop = side.offsetTop;
            const w = Math.min(width - 24, (sheetTop - 32) * aspect);
            demo = { cx: width / 2, cy: sheetTop / 2, w, h: w / aspect };
            return;
        }
        const short = shortQuery.matches;
        const sideWidth = short ? Math.min(width * 0.4, 340) : THREE.MathUtils.clamp(width * 0.26, 290, 420);
        const marginLeft = Math.max(16, width * 0.045);
        const marginRight = Math.max(16, width * 0.035);
        const gap = Math.max(10, width * 0.008);
        const w = Math.min(width - marginLeft - marginRight - sideWidth - gap, height * (short ? 0.9 : 0.86) * aspect);
        const h = w / aspect;
        const x0 = Math.max(marginLeft, (width - (w + gap + sideWidth)) / 2);
        const top = (height - h) / 2;
        const inset = h * 0.03;
        demo = { cx: x0 + w / 2, cy: top + h / 2, w, h };
        side.style.left = `${(x0 + w + gap).toFixed(1)}px`;
        side.style.top = `${(top + inset).toFixed(1)}px`;
        side.style.width = `${sideWidth.toFixed(1)}px`;
        side.style.height = `${(h - 2 * inset).toFixed(1)}px`;
    };

    const render = (info) => {
        title.textContent = `${info.index} ${info.tag} — ${info.title}`;
        problem.textContent = info.problem;
        solution.textContent = info.solution;
        benefits.replaceChildren(...info.benefits.map((text) => {
            const li = document.createElement("li");
            li.textContent = text;
            return li;
        }));
        scroller.scrollTop = 0;
    };

    const onKeydown = (event) => {
        // Esc já tratado por outro controle (lista de qualidade) não fecha o painel
        if(event.key === "Escape" && !event.defaultPrevented) close({ returnFocus: true });
    };
    const onResize = () => measure();

    const setHover = (id) => {
        if(id === hovered) return;
        hovered = id;
        if(holo) holo.hover(id);
        canvas.style.cursor = id ? "pointer" : "";
    };

    // abre um painel; com outro já aberto, troca direto (o anterior volta à parede)
    const select = (id) => {
        if(!holo || current === id) return;
        const info = holo.panels.find((p) => p.id === id);
        if(!info) return;
        if(current === null){
            session = new AbortController();
            document.addEventListener("keydown", onKeydown, { signal: session.signal });
            window.addEventListener("resize", onResize, { signal: session.signal });
            root.classList.add("has-holo");
            side.classList.add("is-open");
        }else{
            spotOf(current).el.setAttribute("aria-expanded", "false");
        }
        current = id;
        setHover(null);
        render(info);
        spotOf(id).el.setAttribute("aria-expanded", "true");
        measure();
        holo.focus(id, () => demo);
        title.focus({ preventScroll: true });
    };

    // release = false: a volta do painel já foi pedida pelo mundo (viagem)
    const close = ({ returnFocus = false, release = true } = {}) => {
        if(current === null) return;
        const spot = spotOf(current);
        current = null;
        session.abort();
        session = null;
        side.classList.remove("is-open");
        root.classList.remove("has-holo");
        spot.el.setAttribute("aria-expanded", "false");
        if(release && holo) holo.focus(null);
        if(returnFocus) spot.el.focus({ preventScroll: true });
    };

    for(const spot of spots){
        spot.el.addEventListener("click", () => {
            if(!spot.id) return;
            if(current === spot.id) close({ returnFocus: true });
            else select(spot.id);
        });
    }
    side.querySelector(".cf-holo-close").addEventListener("click", () => close({ returnFocus: true }));

    return {
        attach(world){
            if(!world || !world.holo || holo === world.holo) return;
            holo = world.holo;
            if(!holo.panels.length){
                holo = null;
                return;
            }
            spots.forEach((spot, i) => {
                const info = holo.panels[i];
                spot.id = info ? info.id : null;
                spot.el.hidden = !info;
                spot.x = spot.y = NaN;
                spot.edge = spot.flying = null;
                if(!info) return;
                spot.index.textContent = info.index;
                spot.tag.textContent = info.tag;
                spot.el.setAttribute("aria-label", `Abrir painel ${info.tag}: ${info.title}`);
            });
            scene = new AbortController();
            const { signal } = scene;
            canvas.addEventListener("click", (event) => {
                if(current) return;
                const id = holo.pick(event.clientX, event.clientY);
                if(id) select(id);
            }, { signal });
            if(finePointer){
                canvas.addEventListener("pointermove", (event) => {
                    setHover(current ? null : holo.pick(event.clientX, event.clientY));
                }, { signal });
                canvas.addEventListener("pointerleave", () => setHover(null), { signal });
            }
            root.classList.add("has-holo-panels");
        },
        detach(){
            if(!holo) return;
            close({ release: false });
            setHover(null);
            scene.abort();
            scene = null;
            holo = null;
            for(const spot of spots) spot.id = null;
            root.classList.remove("has-holo-panels");
        },
        get current(){ return current; },
        close,
        // pontos de seleção: sobre o vidro em repouso, ou presos à borda apontando para ele
        // (empilhados quando mais de um sai pelo mesmo lado; escrita só quando muda)
        update(){
            if(!holo) return;
            const width = window.innerWidth;
            const height = window.innerHeight;
            marks.length = 0;
            for(const spot of spots){
                if(!spot.id) continue;
                const anchor = holo.anchor(spot.id);
                view.copy(anchor).applyMatrix4(camera.matrixWorldInverse);
                projected.copy(anchor).project(camera);
                let x = (projected.x * 0.5 + 0.5) * width;
                let y = (-projected.y * 0.5 + 0.5) * height;
                const behind = view.z > 0;
                if(behind){
                    x = width - x;
                    y = height - y;
                }
                let edge = null;
                if(behind || x < EDGE_MARGIN || x > width - EDGE_MARGIN || y < 0 || y > height){
                    edge = x < width / 2 ? "left" : "right";
                    y = THREE.MathUtils.clamp(y, height * 0.25, height * 0.75);
                    // ordem na pilha: o mais distante do quadro fica na base, os outros sobem
                    marks.push({ spot, edge, x: edge === "left" ? EDGE_INSET : width - EDGE_INSET, y, order: edge === "left" ? x : -x });
                }else{
                    marks.push({ spot, edge, x, y, order: 0 });
                }
            }
            for(const edge of ["left", "right"]){
                const stack = marks.filter((mark) => mark.edge === edge).sort((a, b) => a.order - b.order);
                for(let i = 1; i < stack.length; i++) stack[i].y = Math.min(stack[i].y, stack[i - 1].y - EDGE_GAP);
            }
            for(const { spot, edge, x, y } of marks){
                if(spot.edge !== edge){
                    spot.edge = edge;
                    spot.el.classList.toggle("is-edge", edge !== null);
                    spot.el.classList.toggle("is-edge-right", edge === "right");
                }
                if(!(Math.abs(x - spot.x) <= 0.5 && Math.abs(y - spot.y) <= 0.5)){
                    spot.x = x;
                    spot.y = y;
                    spot.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
                }
                const flying = current !== null || !holo.resting(spot.id);
                if(spot.flying !== flying){
                    spot.flying = flying;
                    spot.el.classList.toggle("is-flying", flying);
                }
            }
        }
    };
}
