// QUALIDADE — classificação de hardware e tiers
// Na entrada, uma sonda WebGL2 descartável lê a GPU (quando o navegador expõe) e detecta
// renderização por software. Junto com tipo de aparelho, memória e núcleos, isso escolhe o tier.
//
//   HIGH   → GPU dedicada / Apple Silicon
//   MEDIUM → GPU integrada (Intel/AMD/Apple em notebook) ou GPU desconhecida no desktop
//   LOW    → celular/tablet, pouca memória, ou renderização por software
//
// Os tiers mudam só o SECUNDÁRIO (resolução, partículas, rochas, drones, filtragem).
// Núcleo, roda, braços, coroa, conduítes, luz principal, HUD e destinos são os mesmos em todos.
// Em execução, o regulador (governor.js) ajusta a resolução e, se preciso, desce um tier.
//
// Seletor do HUD (quality-control.js): AUTO devolve ao detectado + regulador; LOW/MEDIUM/HIGH
// fixam o tier e ficam salvos para a próxima visita. ?quality=high|medium|low força um tier (teste)
// e tem prioridade sobre a escolha salva.

export const TIER_ORDER = ["high", "medium", "low"];

export const TIERS = {
    high: {
        maxDpr: 1.5,
        minDpr: 1,
        antialias: true,
        anisotropy: 8,
        plateSegments: [192, 108],
        stars: 2600,
        dust: 1400,
        asteroids: 160,
        drones: 8,
        ringModules: 120,
        wheelModules: 56
    },
    medium: {
        maxDpr: 1.25,
        minDpr: 0.85,
        antialias: true,
        anisotropy: 4,
        plateSegments: [160, 90],
        stars: 1800,
        dust: 800,
        asteroids: 110,
        drones: 6,
        ringModules: 120,
        wheelModules: 56
    },
    low: {
        maxDpr: 1.25,
        minDpr: 0.75,
        antialias: false,
        anisotropy: 2,
        plateSegments: [128, 72],
        stars: 900,
        dust: 350,
        asteroids: 60,
        drones: 4,
        ringModules: 72,
        wheelModules: 40
    }
};

// partículas, rochas e drones são alocados para o MAIOR tier e desenhados até o tier ativo: os
// geradores são sequenciais e determinísticos, então os N primeiros são exatamente os que o tier
// geraria sozinho — e a qualidade pode subir e descer em execução sem realocar nada
export const capacity = (key) => Math.max(...TIER_ORDER.map((name) => TIERS[name][key]));

// escolha do seletor, salva entre visitas ("auto" = sem chave)
const STORAGE_KEY = "coreflow-quality";

export function storedQuality(){
    try{
        const value = localStorage.getItem(STORAGE_KEY);
        return TIERS[value] ? value : null;
    }catch{
        return null;
    }
}

export function storeQuality(tier){
    try{
        if(TIERS[tier]) localStorage.setItem(STORAGE_KEY, tier);
        else localStorage.removeItem(STORAGE_KEY);
    }catch{
        // sem storage: a escolha vale só para esta visita
    }
}

const SOFTWARE = /swiftshader|llvmpipe|softpipe|lavapipe|software|basic render|mesa offscreen/i;
const DEDICATED = /nvidia|geforce|quadro|\brtx\b|\bgtx\b|radeon\s?(rx|pro|r9|vii)|\brx\s?\d{3,4}|intel\(r\) arc|\barc\s?a\d/i;
const APPLE_SILICON = /apple m\d|apple gpu/i;
const INTEGRATED = /intel|uhd|iris|hd graphics|radeon\(tm\) graphics|radeon graphics|vega\s?\d|adreno|mali|powervr|apple/i;

// sonda descartável: lê a GPU e devolve o contexto ao navegador em seguida
function probeGPU(){
    const result = { webgl2: false, renderer: "", vendor: "", caveat: false, maxTextureSize: 0 };
    const release = (gl) => { const lose = gl && gl.getExtension("WEBGL_lose_context"); if(lose) lose.loseContext(); };
    let gl = null;
    try{
        gl = document.createElement("canvas").getContext("webgl2");
    }catch{
        gl = null;
    }
    if(!gl) return result;

    result.webgl2 = true;
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    result.renderer = String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    result.vendor = String(info ? gl.getParameter(info.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR));
    result.maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    release(gl);

    // o próprio navegador diz se considera a aceleração inadequada (blocklist/software)
    let strict = null;
    try{
        strict = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true });
    }catch{
        strict = null;
    }
    result.caveat = !strict;
    release(strict);
    return result;
}

function deviceKind(){
    const ua = navigator.userAgent;
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const touch = navigator.maxTouchPoints > 0;
    const shortSide = Math.min(window.screen.width, window.screen.height);
    // iPadOS se apresenta como Mac: toque + "Macintosh" = tablet
    const ipad = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
    const mobileHint = navigator.userAgentData ? navigator.userAgentData.mobile : /Android|iPhone|iPod|Mobile/i.test(ua);
    if(mobileHint || (coarse && touch && shortSide < 600)) return "phone";
    if(ipad || /iPad|Tablet|Android/i.test(ua) || (coarse && touch)) return "tablet";
    return "desktop";
}

export function detectQuality(){

    const gpu = probeGPU();
    const kind = deviceKind();
    const memory = navigator.deviceMemory || null;     // GB (Chrome/Edge; limitado a 8)
    const cores = navigator.hardwareConcurrency || null;
    const software = gpu.webgl2 && (SOFTWARE.test(gpu.renderer) || gpu.caveat);

    let tier;
    const reasons = [];

    if(software){
        tier = "low";
        reasons.push("renderização por software");
    }else if(kind !== "desktop"){
        tier = "low";
        reasons.push(kind === "phone" ? "celular" : "tablet");
    }else if(DEDICATED.test(gpu.renderer) || APPLE_SILICON.test(gpu.renderer)){
        tier = "high";
        reasons.push("GPU dedicada/Apple Silicon");
    }else if(INTEGRATED.test(gpu.renderer)){
        tier = "medium";
        reasons.push("GPU integrada");
    }else{
        tier = "medium";
        reasons.push("GPU não identificada");
    }

    // tetos por memória e CPU (aparelhos de entrada)
    if((memory !== null && memory <= 2) || (cores !== null && cores <= 2)){
        if(tier !== "low") reasons.push(`teto LOW (${memory ?? "?"} GB, ${cores ?? "?"} núcleos)`);
        tier = "low";
    }else if(memory !== null && memory <= 4 && tier === "high"){
        tier = "medium";
        reasons.push(`teto MEDIUM (${memory} GB)`);
    }

    // o detectado fica guardado: é para ele que o AUTO do seletor volta
    const detected = tier;
    const detectedReason = reasons.join(" · ");

    const fromUrl = new URLSearchParams(window.location.search).get("quality");
    const fromStorage = storedQuality();
    let forced = null;
    if(TIERS[fromUrl]){
        tier = forced = fromUrl;
        reasons.push("forçado por ?quality");
    }else if(fromStorage){
        tier = forced = fromStorage;
        reasons.push("escolhido no seletor");
    }

    return {
        tier,
        ...TIERS[tier],
        reason: reasons.join(" · "),
        detected,
        detectedReason,
        forced,
        hardware: { ...gpu, software, kind, memory, cores }
    };
}

// próximo tier abaixo (ou null no mais baixo)
export function lowerTier(tier){
    const index = TIER_ORDER.indexOf(tier);
    return index >= 0 && index < TIER_ORDER.length - 1 ? TIER_ORDER[index + 1] : null;
}
