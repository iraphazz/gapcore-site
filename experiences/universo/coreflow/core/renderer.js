// RENDERER
// WebGL2, saída sRGB, ACES na cena 3D (a placa do ponto zero fica fora do tone mapping).
// Resolução (DPR) com faixa por tier: teto = o menor entre o DPR do aparelho e o do tier;
// piso = o menor entre o piso do tier e o teto (um aparelho com DPR 0,9 não fica "abaixo do piso").

import * as THREE from "three";

const DPR_STEP = 0.15;
const round = (value) => Math.round(value * 100) / 100;

export function createRenderer(canvas, quality, { onContextLost } = {}){

    const renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: quality.antialias,
        alpha: false,
        stencil: false,
        powerPreference: "high-performance"
    });

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1;
    renderer.setClearColor(0x000000, 1);

    let ceiling = round(Math.min(window.devicePixelRatio || 1, quality.maxDpr));
    let floor = round(Math.min(quality.minDpr, ceiling));
    let dpr = ceiling;
    renderer.setPixelRatio(dpr);

    canvas.addEventListener("webglcontextlost", (event) => {
        event.preventDefault();
        console.error("[CoreFlow] Contexto WebGL perdido. Voltando ao frame estático.");
        if(onContextLost) onContextLost();
    });

    // setPixelRatio já redimensiona o canvas (setSize interno); a câmera não muda
    const apply = (next) => {
        if(next === dpr) return false;
        dpr = next;
        renderer.setPixelRatio(dpr);
        return true;
    };

    return {
        renderer,
        get dpr(){ return dpr; },
        get range(){ return { floor, ceiling }; },
        lowerDpr(){ return apply(round(Math.max(floor, dpr - DPR_STEP))); },
        raiseDpr(){ return apply(round(Math.min(ceiling, dpr + DPR_STEP))); },
        // troca de tier em execução: nova faixa, resolução atual ajustada para dentro dela
        setRange(tier){
            ceiling = round(Math.min(window.devicePixelRatio || 1, tier.maxDpr, ceiling));
            floor = round(Math.min(tier.minDpr, ceiling));
            apply(round(Math.min(Math.max(dpr, floor), ceiling)));
        },
        // tier escolhido no seletor: faixa recalculada do zero (sobe ou desce) e resolução no
        // teto dela, como no carregamento
        useTier(tier){
            ceiling = round(Math.min(window.devicePixelRatio || 1, tier.maxDpr));
            floor = round(Math.min(tier.minDpr, ceiling));
            apply(ceiling);
        }
    };
}
