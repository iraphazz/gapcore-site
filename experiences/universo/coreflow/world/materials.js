// MATERIAIS
// Biblioteca única: metais (shader próprio com iluminação analítica e ambiente roxo/cyan em
// lobos, sem PBR nem mapa de ambiente) e shaders de energia. Toda animação de luz é feita na
// GPU por uniforms compartilhados:
//   uTime   → relógio da cena
//   uEnergy → "potência" da estação (sobe na entrada, quando a cena 3D assume)
// Nenhum material é atualizado individualmente por quadro.

import * as THREE from "three";
import { COLORS } from "../config.js";

const FOG_CHUNKS = {
    parsVertex: "#include <fog_pars_vertex>",
    vertex: "#include <fog_vertex>",
    parsFragment: "#include <fog_pars_fragment>",
    fragment: "#include <fog_fragment>"
};

const HASH = /* glsl */`
    float hash11(float n){ return fract(sin(n) * 43758.5453123); }
`;

// vértice padrão: instancing opcional, fase por instância (aPhase), coordenada local e UV
const VERTEX = /* glsl */`
    attribute float aPhase;
    varying float vPhase;
    varying vec2 vUv;
    varying vec3 vLocal;
    ${FOG_CHUNKS.parsVertex}
    void main(){
        vPhase = aPhase;
        vUv = uv;
        vLocal = position;
        vec4 mvPosition = vec4(position, 1.0);
        #ifdef USE_INSTANCING
            mvPosition = instanceMatrix * mvPosition;
        #endif
        mvPosition = modelViewMatrix * mvPosition;
        gl_Position = projectionMatrix * mvPosition;
        ${FOG_CHUNKS.vertex}
    }
`;

const OUTPUT = /* glsl */`
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
`;

function shaderMaterial({ uniforms, fragment, fog = true, additive = false, side = THREE.FrontSide, vertex = VERTEX }){
    return new THREE.ShaderMaterial({
        uniforms: fog ? { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...uniforms } : uniforms,
        vertexShader: vertex,
        fragmentShader: fragment,
        fog,
        side,
        transparent: additive,
        depthWrite: !additive,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending
    });
}

// AMBIENTE DOS METAIS: escuro, com painéis roxos e cyan e um recorte frio.
// Sem mapa de ambiente: cada painel vira um lobo analítico (gaussiana esférica) avaliado no
// shader. Reflexo dominante neutro-frio; roxo e cyan só como acentos.
//   [cor, intensidade, largura, altura, posição]
const ENV_PANELS = [
    [0xc9d2e6, 1.1, 8, 5, [-6, 10, 8]],
    [0x8f97ad, 0.5, 18, 3, [0, -9, 6]],
    [COLORS.purple, 0.7, 12, 2, [0, 9, -7]],
    [COLORS.violet, 0.18, 6, 6, [-10, 4, -10]],
    [COLORS.cyan, 0.5, 2, 8, [10, -1, 4]]
];
const ENV_BACKGROUND = 0x010103;
// os lobos concentram a energia que o PMREM espalhava pelo mapa inteiro; este ganho devolve
// o brilho de face larga do metal (calibrado em ?calibrate&metal-compare contra o PBR original)
const ENV_GAIN = 1.2;

// painel → direção, radiância × ângulo sólido e nitidez do lobo
const ENV_LOBES = ENV_PANELS.map(([color, intensity, w, h, position]) => {
    const direction = new THREE.Vector3(...position);
    const solidAngle = (w * h) / direction.lengthSq();
    return {
        direction: direction.normalize(),
        flux: new THREE.Color(color).multiplyScalar(intensity * solidAngle),
        sharpness: (2 * Math.PI) / solidAngle
    };
});

// METAL: iluminação analítica barata no lugar do PBR (MeshStandardMaterial + PMREM).
// Mesma receita artística: albedo dos painéis, especular com Fresnel, reflexo do ambiente
// borrado conforme a rugosidade, as luzes da cena (chave, recorte, baixo, núcleo, dados) e as
// luzes de serviço emissivas acompanhando a potência. Os três metais compartilham um programa.
const METAL_VERTEX = /* glsl */`
    varying vec2 vUv;
    varying vec3 vWorld;
    varying vec3 vNormal;
    ${FOG_CHUNKS.parsVertex}
    void main(){
        vUv = uv;
        vec3 objectNormal = normal;
        vec4 local = vec4(position, 1.0);
        #ifdef USE_INSTANCING
            mat3 im = mat3(instanceMatrix);
            objectNormal = im * (objectNormal / vec3(dot(im[0], im[0]), dot(im[1], im[1]), dot(im[2], im[2])));
            local = instanceMatrix * local;
        #endif
        vec4 world = modelMatrix * local;
        vWorld = world.xyz;
        vNormal = mat3(modelMatrix) * objectNormal;
        vec4 mvPosition = viewMatrix * world;
        gl_Position = projectionMatrix * mvPosition;
        ${FOG_CHUNKS.vertex}
    }
`;

const METAL_FRAGMENT = /* glsl */`
    #define LOBES ${ENV_LOBES.length}
    uniform sampler2D uAlbedo, uEmissive;
    uniform vec3 uColor;
    uniform float uMetalness, uRoughness, uAlpha2, uEnvIntensity, uEmissiveIntensity, uEnergy;
    uniform vec3 uEnvDir[LOBES];
    uniform vec3 uEnvIrradiance[LOBES];
    uniform vec3 uEnvAmp[LOBES];
    uniform float uEnvSharp[LOBES];
    uniform vec3 uEnvBase, uAmbient;
    uniform vec3 uKeyDir, uKeyColor, uRimDir, uRimColor, uUnderDir, uUnderColor;
    uniform vec3 uCorePos, uCoreColor, uDataPos, uDataColor;
    uniform vec2 uPointCutoff;
    varying vec2 vUv;
    varying vec3 vWorld;
    varying vec3 vNormal;
    ${FOG_CHUNKS.parsFragment}

    // difuso de Lambert + especular GGX compacto (visibilidade Schlick-GGX sem raiz, Fresnel
    // de Schlick): as caudas largas do GGX dão o brilho de face inteira do metal escovado
    vec3 shade(vec3 n, vec3 v, float nv, vec2 rough, vec3 l, vec3 radiance, vec3 diffuse, vec3 f0){
        float nl = max(dot(n, l), 0.0);
        vec3 h = normalize(l + v);
        float nh = max(dot(n, h), 0.0);
        float fc = 1.0 - max(dot(v, h), 0.0);
        float fc2 = fc * fc;
        vec3 fresnel = f0 + (1.0 - f0) * (fc2 * fc2 * fc);
        float d = nh * nh * (rough.x - 1.0) + 1.0;
        float distribution = rough.x / (3.14159 * d * d);
        float visibility = 0.25 / ((nl * (1.0 - rough.y) + rough.y) * (nv * (1.0 - rough.y) + rough.y));
        return radiance * nl * (diffuse * 0.3183 + fresnel * (distribution * visibility));
    }

    // queda da luz pontual igual à do three (inverso do quadrado com corte suave)
    float falloff(float d, float cutoff){
        float k = clamp(1.0 - pow(d / cutoff, 4.0), 0.0, 1.0);
        return k * k / max(d * d, 0.01);
    }

    void main(){
        vec3 n = normalize(vNormal);
        vec3 v = normalize(cameraPosition - vWorld);
        float nv = clamp(dot(n, v), 0.0, 1.0);
        vec3 r = reflect(-v, n);

        // rugosidade geométrica (como no three): peças finas e curvas (aros, toros) ganham
        // brilho mais largo em vez de um fio de especular que cintila
        vec3 dxy = max(abs(dFdx(n)), abs(dFdy(n)));
        float roughness = min(max(uRoughness, 0.0525) + max(max(dxy.x, dxy.y), dxy.z), 1.0);
        float alpha = roughness * roughness;
        vec2 rough = vec2(alpha * alpha, alpha * 0.5);   // α², k da visibilidade
        float widen = rough.x < uAlpha2 ? 1.0 : uAlpha2 / rough.x;

        vec3 albedo = uColor * texture2D(uAlbedo, vUv).rgb;
        vec3 diffuse = albedo * (1.0 - uMetalness);
        vec3 f0 = mix(vec3(0.04), albedo, uMetalness);

        // ambiente: lobos dos painéis no reflexo (especular) e na normal (difuso)
        vec3 envSpec = uEnvBase;
        vec3 envDiff = uEnvBase;
        for(int i = 0; i < LOBES; i++){
            envSpec += uEnvAmp[i] * widen * exp(uEnvSharp[i] * widen * (dot(r, uEnvDir[i]) - 1.0));
            envDiff += uEnvIrradiance[i] * max(dot(n, uEnvDir[i]), 0.0);
        }

        // BRDF ambiental aproximada (Karis): Fresnel nas bordas, energia por rugosidade
        vec4 k = roughness * vec4(-1.0, -0.0275, -0.572, 0.022) + vec4(1.0, 0.0425, 1.04, -0.04);
        float a004 = min(k.x * k.x, exp2(-9.28 * nv)) * k.x + k.y;
        vec2 ab = vec2(-1.04, 1.04) * a004 + k.zw;
        vec3 specWeight = f0 * ab.x + ab.y;

        vec3 color = (envSpec * specWeight + envDiff * diffuse) * uEnvIntensity;
        color += uAmbient * diffuse * 0.3183;
        color += shade(n, v, nv, rough, uKeyDir, uKeyColor, diffuse, f0);
        color += shade(n, v, nv, rough, uRimDir, uRimColor, diffuse, f0);
        color += shade(n, v, nv, rough, uUnderDir, uUnderColor, diffuse, f0);

        vec3 toCore = uCorePos - vWorld;
        float dCore = length(toCore);
        color += shade(n, v, nv, rough, toCore / dCore, uCoreColor * falloff(dCore, uPointCutoff.x), diffuse, f0);
        vec3 toData = uDataPos - vWorld;
        float dData = length(toData);
        color += shade(n, v, nv, rough, toData / dData, uDataColor * falloff(dData, uPointCutoff.y), diffuse, f0);

        color += texture2D(uEmissive, vUv).rgb * uEmissiveIntensity * uEnergy;

        gl_FragColor = vec4(color, 1.0);
        ${OUTPUT}
        ${FOG_CHUNKS.fragment}
    }
`;

// PAINÉIS: detalhe de superfície gerado uma vez num canvas (sem arquivos de textura).
// albedo  → placas com leve variação de tom e costuras escuras (subdivisão recursiva)
// emissivo→ luzes de serviço minúsculas e esparsas (lavanda, branco, um pouco de cyan)
// Cada face de módulo recebe um ladrilho: a estação ganha densidade de detalhe industrial
// sem um triângulo a mais.
function createPanelTextures(seed, anisotropy){
    let a = seed >>> 0;
    const rand = () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = Math.imul(a ^ (a >>> 15), a | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const size = 512;
    const albedo = document.createElement("canvas");
    const emissive = document.createElement("canvas");
    albedo.width = albedo.height = emissive.width = emissive.height = size;
    const ca = albedo.getContext("2d");
    const ce = emissive.getContext("2d");
    ce.fillStyle = "#000";
    ce.fillRect(0, 0, size, size);

    const split = (x, y, w, h, depth) => {
        if(depth > 0 && (w > 40 || h > 40) && rand() < 0.86){
            if(w > h ? rand() < 0.8 : rand() < 0.2){
                const k = Math.round(w * (0.3 + rand() * 0.4));
                split(x, y, k, h, depth - 1);
                split(x + k, y, w - k, h, depth - 1);
            }else{
                const k = Math.round(h * (0.3 + rand() * 0.4));
                split(x, y, w, k, depth - 1);
                split(x, y + k, w, h - k, depth - 1);
            }
            return;
        }
        const tone = 150 + Math.round(rand() * 70);
        ca.fillStyle = `rgb(${tone},${tone},${tone + 6})`;
        ca.fillRect(x, y, w, h);
        // costura
        ca.strokeStyle = "rgba(10,10,14,.9)";
        ca.lineWidth = 2;
        ca.strokeRect(x + 1, y + 1, w - 2, h - 2);
        // grade de ventilação ocasional
        if(rand() < 0.18 && w > 24 && h > 24){
            ca.fillStyle = "rgba(20,20,26,.7)";
            for(let gy = y + 6; gy < y + h - 6; gy += 4) ca.fillRect(x + 6, gy, w - 12, 1.5);
        }
        // luz de serviço
        if(rand() < 0.22){
            const r = rand();
            ce.fillStyle = r < 0.6 ? "#cdb2ff" : (r < 0.88 ? "#ffffff" : "#7ef0ff");
            const lw = rand() < 0.5 ? 2 + rand() * 4 : 10 + rand() * 18;
            ce.fillRect(x + 4 + rand() * Math.max(1, w - lw - 8), y + 4 + rand() * Math.max(1, h - 10), lw, 2);
        }
    };
    split(0, 0, size, size, 7);

    const make = (canvas) => {
        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = anisotropy;
        texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
        return texture;
    };
    return { albedo: make(albedo), emissive: make(emissive) };
}

// textura de halo (brilho falso no lugar de bloom): um gradiente radial, compartilhado
function createHaloTexture(){
    const size = 128;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const context = canvas.getContext("2d");
    const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gradient.addColorStop(0, "rgba(255,255,255,1)");
    gradient.addColorStop(0.18, "rgba(255,255,255,.55)");
    gradient.addColorStop(0.45, "rgba(255,255,255,.12)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, size, size);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
}

export function createMaterials(renderer, quality){

    const shared = {
        uTime: { value: 0 },
        uEnergy: { value: 0.35 }
    };

    const haloTexture = createHaloTexture();

    const panels = createPanelTextures(7, quality.anisotropy);
    const panelsDark = createPanelTextures(19, quality.anisotropy);

    // luzes da cena vistas pelos metais (preenchidas por bindLights; núcleo e dados pulsam)
    const lights = {
        uAmbient: { value: new THREE.Color() },
        uKeyDir: { value: new THREE.Vector3() },
        uKeyColor: { value: new THREE.Color() },
        uRimDir: { value: new THREE.Vector3() },
        uRimColor: { value: new THREE.Color() },
        uUnderDir: { value: new THREE.Vector3() },
        uUnderColor: { value: new THREE.Color() },
        uCorePos: { value: new THREE.Vector3() },
        uCoreColor: { value: new THREE.Color() },
        uDataPos: { value: new THREE.Vector3() },
        uDataColor: { value: new THREE.Color() },
        uPointCutoff: { value: new THREE.Vector2(1, 1) }
    };
    const environment = {
        uEnvDir: { value: ENV_LOBES.map((lobe) => lobe.direction) },
        // irradiância média (difuso): Σ fluxo · cos / π
        uEnvIrradiance: { value: ENV_LOBES.map((lobe) => lobe.flux.clone().multiplyScalar(1 / Math.PI)) },
        uEnvBase: { value: new THREE.Color(ENV_BACKGROUND) }
    };

    // painel liso para o metal sem placas (mesmo programa dos outros dois)
    const flat = (value) => {
        const texture = new THREE.DataTexture(new Uint8Array([value, value, value, 255]), 1, 1);
        texture.needsUpdate = true;
        return texture;
    };

    // rugosidade → expoente do especular direto e lobos do ambiente borrados
    // (convolução de duas gaussianas esféricas: painel ⊗ lobo de reflexo)
    const createMetal = ({ color, metalness, roughness, envIntensity, albedo, emissive, emissiveIntensity = 0 }) => {
        const alpha2 = Math.pow(roughness, 4);
        const reflection = 0.7 / alpha2;
        const sharp = ENV_LOBES.map((lobe) => (reflection * lobe.sharpness) / (reflection + lobe.sharpness));
        return shaderMaterial({
            uniforms: {
                uAlbedo: { value: albedo },
                uEmissive: { value: emissive },
                uColor: { value: new THREE.Color(color) },
                uMetalness: { value: metalness },
                uRoughness: { value: roughness },
                uAlpha2: { value: alpha2 },
                uEnvIntensity: { value: envIntensity * ENV_GAIN },
                uEnvSharp: { value: sharp },
                uEnvAmp: { value: ENV_LOBES.map((lobe, i) => lobe.flux.clone().multiplyScalar(sharp[i] / (2 * Math.PI))) },
                uEmissiveIntensity: { value: emissiveIntensity },
                uEnergy: shared.uEnergy,
                ...environment,
                ...lights
            },
            vertex: METAL_VERTEX,
            fragment: METAL_FRAGMENT
        });
    };

    // as luzes de serviço (emissivo) acompanham a potência da estação, direto na GPU
    const metal = createMetal({
        color: COLORS.metal, metalness: 0.62, roughness: 0.46, envIntensity: 1.0,
        albedo: panels.albedo, emissive: panels.emissive, emissiveIntensity: 0.9
    });
    const metalDark = createMetal({
        color: COLORS.metalDark, metalness: 0.6, roughness: 0.6, envIntensity: 0.7,
        albedo: panelsDark.albedo, emissive: panelsDark.emissive, emissiveIntensity: 0.6
    });
    const metalLight = createMetal({
        color: 0x6a6478, metalness: 0.92, roughness: 0.28, envIntensity: 1.2,
        albedo: flat(255), emissive: flat(0)
    });
    const rock = new THREE.MeshStandardMaterial({
        color: COLORS.rock, metalness: 0.05, roughness: 0.94, flatShading: true
    });

    // EMISSIVO: faixas de luz. Ondulação lenta por instância + apagões raros e curtos
    const energy = ({ color, intensity = 2, flicker = 0.15, speed = 1.2 }) => shaderMaterial({
        uniforms: {
            uColor: { value: new THREE.Color(color) },
            uIntensity: { value: intensity },
            uFlicker: { value: flicker },
            uSpeed: { value: speed },
            uTime: shared.uTime,
            uEnergy: shared.uEnergy
        },
        fragment: /* glsl */`
            uniform vec3 uColor;
            uniform float uIntensity, uFlicker, uSpeed, uTime, uEnergy;
            varying float vPhase;
            ${FOG_CHUNKS.parsFragment}
            ${HASH}
            void main(){
                float wave = 1.0 - uFlicker * (0.5 + 0.5 * sin(uTime * uSpeed + vPhase * 6.2831));
                float blink = step(0.992, hash11(floor(uTime * 7.0) + vPhase * 131.0)) * step(0.01, uFlicker);
                gl_FragColor = vec4(uColor * uIntensity * uEnergy * wave * (1.0 - 0.8 * blink), 1.0);
                ${OUTPUT}
                ${FOG_CHUNKS.fragment}
            }
        `
    });

    // FLUXO DE DADOS: pacotes correndo ao longo do tubo (uv.x = comprimento)
    const flow = ({ color, base = 0.45, packet = 3.2, repeat = 6, speed = 0.35, phase = 0 }) => shaderMaterial({
        uniforms: {
            uColor: { value: new THREE.Color(color) },
            uBase: { value: base },
            uPacket: { value: packet },
            uRepeat: { value: repeat },
            uSpeed: { value: speed },
            uOffset: { value: phase },
            uTime: shared.uTime,
            uEnergy: shared.uEnergy
        },
        fragment: /* glsl */`
            uniform vec3 uColor;
            uniform float uBase, uPacket, uRepeat, uSpeed, uOffset, uTime, uEnergy;
            varying vec2 vUv;
            ${FOG_CHUNKS.parsFragment}
            void main(){
                float p = fract(vUv.x * uRepeat - uTime * uSpeed + uOffset);
                float pkt = smoothstep(0.0, 0.025, p) * (1.0 - smoothstep(0.025, 0.14, p));
                float core = 0.75 + 0.25 * sin(vUv.y * 6.2831 * 2.0);
                gl_FragColor = vec4(uColor * (uBase * core + pkt * uPacket) * uEnergy, 1.0);
                ${OUTPUT}
                ${FOG_CHUNKS.fragment}
            }
        `
    });

    // ANEL TRACEJADO (RingGeometry no plano XY): segmentos girando, bordas suaves
    const dashRing = ({ color, inner, outer, segments = 48, duty = 0.6, spin = 0.02, intensity = 2 }) => shaderMaterial({
        uniforms: {
            uColor: { value: new THREE.Color(color) },
            uInner: { value: inner },
            uOuter: { value: outer },
            uSegments: { value: segments },
            uDuty: { value: duty },
            uSpin: { value: spin },
            uIntensity: { value: intensity },
            uTime: shared.uTime,
            uEnergy: shared.uEnergy
        },
        fog: false,
        additive: true,
        side: THREE.DoubleSide,
        fragment: /* glsl */`
            uniform vec3 uColor;
            uniform float uInner, uOuter, uSegments, uDuty, uSpin, uIntensity, uTime, uEnergy;
            varying vec3 vLocal;
            void main(){
                float r = length(vLocal.xy);
                float a = atan(vLocal.y, vLocal.x) / 6.2831 + 0.5;
                float s = fract((a + uTime * uSpin) * uSegments);
                float dash = smoothstep(0.0, 0.04, s) * (1.0 - smoothstep(uDuty - 0.04, uDuty, s));
                float soft = (uOuter - uInner) * 0.25;
                float edge = smoothstep(uInner, uInner + soft, r) * (1.0 - smoothstep(uOuter - soft, uOuter, r));
                gl_FragColor = vec4(uColor * uIntensity * uEnergy * dash * edge, 1.0);
                ${OUTPUT}
            }
        `
    });

    // BRILHO DE ANEL (bloom falso): gaussiana em torno de um raio, aditiva, no plano XY
    const glowRing = ({ color, radius, width, intensity = 0.6 }) => shaderMaterial({
        uniforms: {
            uColor: { value: new THREE.Color(color) },
            uRadius: { value: radius },
            uWidth: { value: width },
            uIntensity: { value: intensity },
            uTime: shared.uTime,
            uEnergy: shared.uEnergy
        },
        fog: false,
        additive: true,
        side: THREE.DoubleSide,
        fragment: /* glsl */`
            uniform vec3 uColor;
            uniform float uRadius, uWidth, uIntensity, uTime, uEnergy;
            varying vec3 vLocal;
            void main(){
                float d = (length(vLocal.xy) - uRadius) / uWidth;
                float g = exp(-d * d);
                float breathe = 0.9 + 0.1 * sin(uTime * 0.7);
                gl_FragColor = vec4(uColor * g * uIntensity * uEnergy * breathe, 1.0);
                ${OUTPUT}
            }
        `
    });

    // ÍRIS DO NÚCLEO (CircleGeometry no plano XY)
    const iris = ({ radius }) => shaderMaterial({
        uniforms: {
            uRadius: { value: radius },
            uCyan: { value: new THREE.Color(COLORS.cyan) },
            uIce: { value: new THREE.Color(COLORS.ice) },
            uPurple: { value: new THREE.Color(COLORS.purple) },
            uTime: shared.uTime,
            uEnergy: shared.uEnergy
        },
        fragment: /* glsl */`
            uniform float uRadius, uTime, uEnergy;
            uniform vec3 uCyan, uIce, uPurple;
            varying vec3 vLocal;
            ${FOG_CHUNKS.parsFragment}
            void main(){
                float r = length(vLocal.xy) / uRadius;
                float a = atan(vLocal.y, vLocal.x);
                float pulse = 0.82 + 0.18 * sin(uTime * 1.3);
                float rings = 0.5 + 0.5 * sin(r * 70.0 - uTime * 1.1);
                float blades = 0.5 + 0.5 * sin(a * 40.0 + uTime * 0.35 + r * 6.0);
                float body = (rings * 0.55 + blades * 0.45) * smoothstep(0.16, 0.3, r) * (1.0 - smoothstep(0.78, 0.9, r));
                float lip = exp(-pow((r - 0.9) / 0.045, 2.0));
                float inner = exp(-pow((r - 0.34) / 0.05, 2.0));
                float spark = exp(-pow(r / 0.07, 2.0));
                vec3 c = uCyan * body * 0.55 + uCyan * lip * 3.0 + uIce * inner * 1.4 + uIce * spark * 2.2;
                c += uPurple * 0.15 * (1.0 - r);
                gl_FragColor = vec4(c * pulse * uEnergy, 1.0);
                ${OUTPUT}
                ${FOG_CHUNKS.fragment}
            }
        `
    });

    // RAIO ELÉTRICO (Line): deslocamento perpendicular em degraus, regenerado ~12x/s na GPU
    const lightning = ({ color, perpendicular, amplitude = 0.45, seed = 0, intensity = 2.2 }) => shaderMaterial({
        uniforms: {
            uColor: { value: new THREE.Color(color) },
            uPerp: { value: perpendicular.clone() },
            uAmp: { value: amplitude },
            uSeed: { value: seed },
            uIntensity: { value: intensity },
            uTime: shared.uTime,
            uEnergy: shared.uEnergy
        },
        fog: false,
        additive: true,
        vertex: /* glsl */`
            attribute float aT;
            uniform vec3 uPerp;
            uniform float uAmp, uSeed, uTime;
            varying float vT;
            ${HASH}
            void main(){
                vT = aT;
                float step12 = floor(uTime * 12.0);
                float n = hash11(step12 * 1.31 + floor(aT * 14.0) * 7.17 + uSeed) - 0.5;
                vec3 p = position + uPerp * n * uAmp * sin(3.14159 * aT);
                gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
            }
        `,
        fragment: /* glsl */`
            uniform vec3 uColor;
            uniform float uIntensity, uTime, uEnergy, uSeed;
            varying float vT;
            ${HASH}
            void main(){
                float on = step(0.35, hash11(floor(uTime * 9.0) + uSeed * 3.7));
                gl_FragColor = vec4(uColor * uIntensity * uEnergy * on, 1.0);
                ${OUTPUT}
            }
        `
    });

    const halo = ({ color, opacity = 0.5 }) => new THREE.SpriteMaterial({
        map: haloTexture,
        color,
        opacity,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false
    });

    // as luzes reais da cena alimentam os metais: direções/cores fixas uma vez; o retorno
    // atualiza núcleo e dados (que pulsam) e é chamado pela iluminação a cada quadro
    const bindLights = ({ ambient, key, rim, under, core, data }) => {
        const direction = (light, target) => target.copy(light.position).sub(light.target.position).normalize();
        const radiance = (light, target) => target.copy(light.color).multiplyScalar(light.intensity);
        radiance(ambient, lights.uAmbient.value);
        direction(key, lights.uKeyDir.value);
        radiance(key, lights.uKeyColor.value);
        direction(rim, lights.uRimDir.value);
        radiance(rim, lights.uRimColor.value);
        direction(under, lights.uUnderDir.value);
        radiance(under, lights.uUnderColor.value);
        lights.uCorePos.value.copy(core.position);
        lights.uDataPos.value.copy(data.position);
        lights.uPointCutoff.value.set(core.distance, data.distance);
        const sync = () => {
            radiance(core, lights.uCoreColor.value);
            radiance(data, lights.uDataColor.value);
        };
        sync();
        return sync;
    };

    // filtragem anisotrópica dos painéis (parâmetro do tier): troca em execução reenvia só as
    // quatro texturas de painel, sem tocar em programas
    const setAnisotropy = (value) => {
        for(const texture of [panels.albedo, panels.emissive, panelsDark.albedo, panelsDark.emissive]){
            if(texture.anisotropy === value) continue;
            texture.anisotropy = value;
            texture.needsUpdate = true;
        }
    };

    return {
        shared,
        textures: { panels, panelsDark },
        setAnisotropy,
        metal,
        metalDark,
        metalLight,
        rock,
        energy,
        flow,
        dashRing,
        glowRing,
        iris,
        lightning,
        halo,
        bindLights,
        update(dt, t){
            shared.uTime.value = t;
        }
    };
}
