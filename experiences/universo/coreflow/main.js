// COREFLOW — bootstrap
// Ordem: detectar suporte → montar sistemas → carregar a placa do ponto zero → compilar
// shaders → pintar o primeiro quadro (idêntico ao frame do vídeo) → trocar o <img> pelo canvas
// → iniciar a entrada. Qualquer falha mantém o frame estático e diz no console o motivo.
//
// ?calibrate          → frame original a 50% sobre a cena 3D, sem placa e sem movimento (alinhamento)
//   &freeze[=t]       → loop parado, um único quadro no instante t (padrão 4 s): comparação reproduzível
//   &metal-compare    → ferramenta A/B dos metais: window.cfCompare (carregada sob demanda)
// ?metal=pbr          → inicia com os metais PBR de referência (comparação de custo; só teste)
// ?quality=high|medium|low → força um tier (prioridade sobre o seletor do HUD)
// ?reduced-motion     → simula prefers-reduced-motion (teste)
// ?debug-performance  → painel de métricas (carregado sob demanda)

import * as THREE from "three";
import { COLORS } from "./config.js";
import { detectQuality } from "./core/quality.js";
import { createRenderer } from "./core/renderer.js";
import { createLoop } from "./core/loop.js";
import { createGovernor } from "./core/governor.js";
import { createCameraRig } from "./camera/rig.js";
import { createMaterials } from "./world/materials.js";
import { createLighting } from "./world/lighting.js";
import { createEnvironment } from "./world/environment.js";
import { createPlate } from "./world/plate.js";
import { createHub } from "./world/hub/hub.js";
import { createDestinations } from "./destinations.js";
import { createTravel } from "./camera/travel.js";
import { createNavigation } from "./navigation.js";
import { createHud } from "./hud/hud.js";
import { createQualitySelector } from "./hud/quality.js";
import { createQualityControl } from "./core/quality-control.js";
import { createPortal } from "./world/portal.js";
import { runIntro } from "./intro.js";
import { mark, report } from "./core/trace.js";

mark("coreflow:navegacao", performance.timeOrigin);
mark("coreflow:modulo");
// primeira pintura da página (o <img> do ponto zero)
try{
    new PerformanceObserver((list) => {
        for(const entry of list.getEntries()) if(entry.name === "first-paint") mark("coreflow:primeira-pintura", performance.timeOrigin + entry.startTime);
    }).observe({ type: "paint", buffered: true });
}catch{
    // navegador sem Paint Timing
}

const stage = document.querySelector(".cf-stage");
const canvas = stage && stage.querySelector(".cf-scene");
const params = new URLSearchParams(window.location.search);
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches || params.has("reduced-motion");
const calibrate = params.has("calibrate");
const debugPerformance = params.has("debug-performance");
const freeze = calibrate && params.has("freeze");
const freezeTime = Number(params.get("freeze")) || 4;

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => resolve()));

async function boot(){

    if(!canvas) throw new Error("Palco .cf-stage/.cf-scene não encontrado no coreflow.html.");
    if(typeof window.gsap === "undefined") throw new Error("GSAP não carregou (CDN).");
    mark("boot:inicio");

    const quality = detectQuality();
    if(!quality.hardware.webgl2) throw new Error("WebGL2 indisponível neste navegador.");
    if(quality.hardware.software){
        // até o fallback premium (I7), software roda no tier LOW; o aviso deixa isso explícito
        console.warn(`[CoreFlow] Renderização por software detectada (${quality.hardware.renderer || "GPU não exposta"}). ` +
            "A aceleração de hardware do navegador parece desativada; usando tier LOW.");
    }
    const toStatic = () => stage.classList.remove("is-live");
    const display = createRenderer(canvas, quality, { onContextLost: () => { loop.stop(); toStatic(); } });
    const { renderer } = display;
    mark("boot:renderer");

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(COLORS.background);
    scene.fog = new THREE.FogExp2(COLORS.fog, 0.0032);

    // custo de inicialização (ms), exposto em window.coreflow.timings
    const timings = {};
    const bootStart = performance.now();
    const rig = createCameraRig({ reducedMotion });
    const materials = createMaterials(renderer, quality);
    let referenceMetals = null;
    if(params.get("metal") === "pbr"){
        const { createReferenceMetals } = await import("./world/metal-reference.js");
        referenceMetals = createReferenceMetals(renderer, materials);
        Object.assign(materials, { metal: referenceMetals.metal, metalDark: referenceMetals.metalDark, metalLight: referenceMetals.metalLight });
    }
    timings.materials = performance.now() - bootStart;
    const lighting = createLighting(scene, materials);
    const environment = createEnvironment(scene, materials, quality, display);
    const hub = createHub(scene, materials, quality, display);
    mark("boot:cena");
    const plate = await createPlate({ renderer, segments: quality.plateSegments });
    scene.add(plate.mesh);
    mark("boot:placa");

    // destinos, viagens, navegação e HUD
    const destinations = createDestinations(hub.anchors);
    const travel = createTravel({ rig, stage, reducedMotion });
    // exterior (camada 0) × ambientes internos (camada 1) pela pose final da câmera
    const portal = createPortal({ camera: rig.camera, lights: lighting.group });
    // contexto dos mundos dos destinos (world/worlds/*.js): só o que eles realmente usam
    const navigation = createNavigation({
        destinations,
        travel,
        context: { scene, materials, anchors: hub.anchors, terminals: hub.terminals, portal, camera: rig.camera, renderer, reducedMotion }
    });
    const hud = createHud({
        root: stage.querySelector(".cf-hud"),
        destinations,
        camera: rig.camera,
        frame: rig.frame,
        navigation,
        reducedMotion
    });

    const loop = createLoop({ renderer, scene, camera: rig.camera });
    // ordem importa: relógio dos materiais → mundo (estação + mundo do destino ativo) → câmera →
    // mundo ativo depois da câmera (lateUpdate) → portal (camada e passagem pela pose final) →
    // HUD (projeta a câmera já posicionada) → render
    const late = { update: (dt, t) => navigation.lateUpdate(dt, t) };
    loop.add(materials, lighting, environment, hub, navigation, rig, late, portal, hud);
    if(referenceMetals) loop.add(referenceMetals);

    // regulador: resolução e, se preciso, um tier abaixo (só detalhes secundários)
    const governor = createGovernor({
        display,
        quality,
        onTierChange: (tier) => {
            environment.setDetail(quality);
            hub.setDetail(quality);
            qualityControl.notify();
            console.info(`[CoreFlow] Desempenho abaixo do orçamento: tier reduzido para ${tier.toUpperCase()}.`);
        }
    });

    // seletor de qualidade do HUD: AUTO = regulador; LOW/MEDIUM/HIGH = tier fixo (regulador parado)
    const qualityControl = createQualityControl({ quality, display, environment, hub, materials, governor });
    createQualitySelector({ root: stage.querySelector(".cf-quality"), control: qualityControl });
    loop.onFrame((deltaMs) => { if(qualityControl.adaptive) governor.sample(deltaMs); });

    // página preparada durante o vídeo (prerender do site.html): ela só aparece na navegação,
    // então o aquecimento do regulador conta a partir daí
    if(document.prerendering){
        document.addEventListener("prerenderingchange", () => {
            mark("coreflow:ativacao");
            governor.rest(2500);
        }, { once: true });
    }

    if(debugPerformance){
        import("./core/debug.js")
            .then(({ createDebugPanel }) => createDebugPanel({ renderer, display, quality, loop, governor }))
            .catch((error) => console.error("[CoreFlow] Falha ao carregar o painel de performance.", error));
    }

    const resize = () => {
        const width = window.innerWidth;
        const height = window.innerHeight;
        renderer.setSize(width, height, false);
        rig.setAspect(width / height);
    };
    resize();
    window.addEventListener("resize", resize);

    if(calibrate){
        plate.dispose();
        materials.shared.uEnergy.value = 1;
        const overlay = document.createElement("img");
        overlay.className = "cf-calibration";
        overlay.src = stage.querySelector(".cf-plate").src;
        overlay.alt = "";
        stage.appendChild(overlay);
        window.addEventListener("keydown", (event) => {
            if(event.key === "c") overlay.hidden = !overlay.hidden;
        });
    }

    // shaders compilados antes do primeiro quadro: nada de engasgo quando a cena aparece
    const compileStart = performance.now();
    mark("compile:inicio");
    await renderer.compileAsync(scene, rig.camera);
    timings.compile = performance.now() - compileStart;
    mark("compile:fim");

    // primeiro quadro na pose zero, com a placa cobrindo tudo; dois quadros de confirmação
    const firstStart = performance.now();
    loop.renderOnce();
    timings.firstFrame = performance.now() - firstStart;
    mark("primeiro-quadro");
    timings.boot = performance.now() - bootStart;
    // página aberta normalmente: dois quadros de confirmação antes de trocar o <img> pelo canvas.
    // Preparada durante o vídeo (prerender): nada é pintado até a ativação, e o primeiro quadro
    // depois dela já sai do loop, renderizado antes da pintura — o canvas assume direto, sem
    // passar pelo <img> (um quadro e uma troca a menos no fim do vídeo)
    if(!document.prerendering){
        await nextFrame();
        await nextFrame();
    }
    stage.classList.add("is-live");
    mark("canvas:revelado");
    if(freeze) loop.renderAt(freezeTime);
    else loop.start();
    mark("loop:inicio");
    watchFirstChange({ THREE, loop, rig, plate, materials, renderer });

    // API pública: coreflow.navigateTo("automation") — e acesso de depuração ao resto
    window.coreflow = { navigateTo: navigation.navigateTo, setQuality: qualityControl.set, qualityControl, navigation, hud, portal, THREE, scene, rig, hub, materials, plate, loop, display, quality, governor, timings };

    if(calibrate && params.has("metal-compare")){
        const { createMetalCompare } = await import("./core/metal-compare.js");
        window.cfCompare = await createMetalCompare({ renderer, scene, loop, rig, materials, freezeTime });
        console.info("[CoreFlow] metal-compare pronto: window.cfCompare");
    }

    const explore = () => {
        mark("hud:revelado");
        report();
        hud.reveal();
        navigation.enable();
    };

    if(calibrate) explore();
    else runIntro({ rig, plate, materials, reducedMotion, onComplete: explore });
}

// linha do tempo: primeira mudança visível em relação ao ponto zero — pontos da estação
// deslocados ≥ 0,5 px na tela, a varredura começando ou a energia subindo
function watchFirstChange({ THREE, loop, rig, plate, materials, renderer }){
    const probes = [[0, 0, 0], [0, 14.2, 0], [54, 0, 0], [-54, 0, 0], [0, 5, 26], [0, 5, -30]].map((p) => new THREE.Vector3(...p));
    const size = new THREE.Vector2();
    const project = () => probes.map((p) => p.clone().project(rig.camera));
    const reference = project();
    const energy0 = materials.shared.uEnergy.value;
    const seen = {};
    const once = (label) => { if(!seen[label]){ seen[label] = true; mark(label); } };
    loop.onFrame(() => {
        if(seen.done) return;
        renderer.getSize(size);
        const now = project();
        const shift = Math.max(...now.map((p, i) => Math.hypot((p.x - reference[i].x) * size.x / 2, (p.y - reference[i].y) * size.y / 2)));
        if(rig.motion.drift > 0) once("intro:inicio");
        if(shift >= 0.5) once("camera:movimento-visivel");
        if(plate.uniforms.uReveal.value > 0 || plate.uniforms.uOpacity.value < 1) once("placa:conversao-inicio");
        if(materials.shared.uEnergy.value > energy0 + 0.01) once("energia:sobe");
        if(seen["camera:movimento-visivel"] && seen["placa:conversao-inicio"] && seen["energia:sobe"]) seen.done = true;
    });
}

boot().catch((error) => {
    console.error("[CoreFlow] Falha ao iniciar a cena 3D. O frame estático permanece na tela.", error);
    if(stage) stage.classList.remove("is-live");
});
