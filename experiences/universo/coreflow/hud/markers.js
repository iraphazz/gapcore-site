// MARCADORES — botões HTML presos a pontos 3D
// A cada quadro, a âncora é projetada na tela e o marcador recebe um único transform
// (sem layout). Fora do quadro ou atrás da câmera, o marcador "gruda" na borda da tela
// apontando a direção do destino — pontos distantes continuam alcançáveis.
// Só escreve no DOM quando a posição muda mais de meio pixel.

import * as THREE from "three";

const EDGE_INSET = 34; // px da borda quando o destino está fora do quadro
const EDGE_GAP_Y = 26; // afastamento mínimo entre marcadores na mesma borda lateral
const EDGE_GAP_X = 150; // … na mesma borda superior/inferior (rótulos são largos)
const LABEL_ROOM = 190; // px à direita necessários para o rótulo abrir para a direita

export function createMarkers({ container, destinations, camera, onSelect }){

    const items = destinations.map((destination) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "cf-marker";
        button.dataset.id = destination.id;
        button.setAttribute("aria-label", `Viajar para ${destination.label}`);
        button.innerHTML = `
            <span class="cf-marker-dot" aria-hidden="true"></span>
            <span class="cf-marker-leader" aria-hidden="true"></span>
            <span class="cf-marker-label">
                <span class="cf-marker-index">${destination.index}</span>
                <span class="cf-marker-name">${destination.label}</span>
            </span>`;
        button.addEventListener("click", () => onSelect(destination.id));
        container.appendChild(button);
        return { destination, button, x: NaN, y: NaN, edge: null, flipped: null, angle: 0, next: null };
    });

    const projected = new THREE.Vector3();
    const local = new THREE.Vector3();

    return {
        setCurrent(id){
            for(const item of items) item.button.classList.toggle("is-current", item.destination.id === id);
        },
        update(){
            const width = window.innerWidth;
            const height = window.innerHeight;
            // a câmera acabou de ser posicionada neste quadro (rig) e ainda não foi renderizada
            camera.updateMatrixWorld();

            // 1) projeção de todos
            for(const item of items){
                // atrás da câmera? (z positivo no espaço da câmera)
                local.copy(item.destination.anchor).applyMatrix4(camera.matrixWorldInverse);
                const behind = local.z > 0;

                projected.copy(item.destination.anchor).project(camera);
                let nx = projected.x;
                let ny = projected.y;
                if(behind){ nx = -nx; ny = -ny; }

                let x = (nx * 0.5 + 0.5) * width;
                let y = (-ny * 0.5 + 0.5) * height;
                const inside = !behind && x > EDGE_INSET && x < width - EDGE_INSET && y > EDGE_INSET && y < height - EDGE_INSET;

                let angle = 0;
                let side = null;
                if(!inside){
                    // projeta na borda a partir do centro da tela
                    const cx = width / 2, cy = height / 2;
                    let dx = x - cx, dy = y - cy;
                    if(behind && Math.abs(dx) < 1 && Math.abs(dy) < 1) dy = 1;
                    const sx = (cx - EDGE_INSET) / Math.max(Math.abs(dx), 1e-3);
                    const sy = (cy - EDGE_INSET) / Math.max(Math.abs(dy), 1e-3);
                    const s = Math.min(sx, sy);
                    x = cx + dx * s;
                    y = cy + dy * s;
                    angle = Math.atan2(dy, dx);
                    side = sx <= sy ? (dx < 0 ? "left" : "right") : (dy < 0 ? "top" : "bottom");
                }
                item.next = { x, y, inside, angle, side };
            }

            // 2) marcadores na mesma borda não se sobrepõem: afastamento mínimo ao longo dela
            for(const side of ["left", "right", "top", "bottom"]){
                const vertical = side === "left" || side === "right";
                const key = vertical ? "y" : "x";
                const gap = vertical ? EDGE_GAP_Y : EDGE_GAP_X;
                const group = items.filter((item) => item.next.side === side).sort((a, b) => a.next[key] - b.next[key]);
                for(let i = 1; i < group.length; i++){
                    const min = group[i - 1].next[key] + gap;
                    if(group[i].next[key] < min) group[i].next[key] = min;
                }
            }

            // 3) escrita (só o que mudou)
            for(const item of items){
                const { x, y, inside, angle } = item.next;

                // (comparação negada: na primeira vez item.x é NaN e também precisa escrever)
                if(!(Math.abs(x - item.x) <= 0.5 && Math.abs(y - item.y) <= 0.5)){
                    item.x = x;
                    item.y = y;
                    item.button.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
                }
                if(item.edge !== !inside){
                    item.edge = !inside;
                    item.button.classList.toggle("is-edge", !inside);
                }
                // rótulo sempre do lado de dentro da tela (na borda: lado oposto; dentro do
                // quadro: abre para a esquerda quando não há espaço à direita)
                const flipped = inside ? x > width - LABEL_ROOM : x > width / 2;
                if(item.flipped !== flipped){
                    item.flipped = flipped;
                    item.button.classList.toggle("is-flipped", flipped);
                }
                if(!inside && Math.abs(angle - item.angle) > 0.01){
                    item.angle = angle;
                    item.button.style.setProperty("--cf-edge-angle", `${angle}rad`);
                }
            }
        }
    };
}
