// AMBIENTE DA CÂMARA DO AUTOMATION CORE (iluminação cinematográfica)
// A sala em si (parede, piso, teto, pedestal, anel) é de passage.js e não muda: aqui só entram camadas
// por cima dela, todas na camada INTERIOR, dentro do grupo interior da passagem:
//   faixas    → painéis verticais de luz na parede, entre os hologramas e nas laterais
//   parede    → uma casca rente à parede, aditiva: tom azul de ambiente, névoa baixa roxa e a luz
//               que cada holograma e cada faixa de luz acima dele jogam na parede (some quando o
//               vidro sai da parede)
//   piso      → camada sobre o piso: escurece e tinge o metal, e desenha os reflexos de um piso
//               polido — reflexo especular analítico de cada fonte (faixas, vidros, barras),
//               alongado na direção da câmera, mais o brilho do anel ciano. Os reflexos dos vidros
//               acompanham o voo e somem quando o vidro se afasta da parede
//   poeira    → partículas suspensas, muito discretas (paradas no movimento reduzido)
// Sem luzes da three.js nem segundo render: tudo em shaders próprios, uma passada cada, animados na
// GPU pelo relógio compartilhado (materials.shared). Os vidros são lidos de holo.lights (só leitura).

import * as THREE from "three";
import { COLORS } from "../../../config.js";
import { INTERIOR } from "../../portal.js";

// câmara provisória, nas coordenadas locais do terminal (CHAMBER em automation-core/passage.js)
const CHAMBER = { x: -8, z: -24, floor: -19.5, height: 8, radius: 9 };
const GAP = Math.asin((1.5 + 0.25) / CHAMBER.radius); // fenda do túnel (passage.js)

// faixas verticais: ângulo a partir do eixo câmera → fundo (negativo = esquerda). As três primeiras
// ficam nos vãos entre os hologramas; as outras, nas laterais
const STRIPS = [
    { angle: -30.4, color: COLORS.lavender },
    { angle: 1.5, color: COLORS.cyan },
    { angle: 32.9, color: COLORS.lavender },
    { angle: -72, color: COLORS.cyan },
    { angle: -90, color: COLORS.purple },
    { angle: -108, color: COLORS.cyan },
    { angle: 70, color: COLORS.purple },
    { angle: 88, color: COLORS.cyan },
    { angle: 106, color: COLORS.purple }
];
const STRIP = { radius: 8.9, width: 0.5, bottom: 0.5, top: 6.6, intensity: 0.32 };
const WALL_LIGHT_RADIUS = 8.96;
const FLOOR_LIFT = 0.006;
const DUST = 160;
const MAX_EMITTERS = 18;     // fontes refletidas pelo piso
const PANELS = 4;

const OUTPUT = /* glsl */`
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
`;

const additive = (uniforms, vertexShader, fragmentShader, extra = {}) => new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    ...extra
});

const UV_VERTEX = /* glsl */`
    varying vec2 vUv;
    varying vec3 vLocal;
    void main(){
        vUv = uv;
        vLocal = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
`;

export function createRoom({ parent, shot, materials, holo, camera, renderer, scene, reducedMotion }){

    const created = { geometries: [], materials: [] };
    const keep = (item, list) => {
        list.push(item);
        return item;
    };
    const { uTime, uEnergy } = materials.shared;
    const motion = { value: reducedMotion ? 0 : 1 };

    parent.updateMatrixWorld(true);
    const toWorld = parent.matrixWorld;
    const toLocal = toWorld.clone().invert();
    const shotLocal = shot.position.clone().applyMatrix4(toLocal);
    const axis = Math.atan2(CHAMBER.x - shotLocal.x, CHAMBER.z - shotLocal.z);
    const thetaOf = (angle) => axis - THREE.MathUtils.degToRad(angle);
    const onWall = (theta, radius, y) => new THREE.Vector3(CHAMBER.x + Math.sin(theta) * radius, y, CHAMBER.z + Math.cos(theta) * radius);
    const center = new THREE.Vector3(CHAMBER.x, CHAMBER.floor, CHAMBER.z);

    const group = new THREE.Group();
    group.name = "automation-core-room";
    parent.add(group); // antes das orientações (lookAt usa a matriz do mundo)

    // ---- faixas verticais de luz ----
    const stripGeometry = keep(new THREE.PlaneGeometry(STRIP.width, STRIP.top - STRIP.bottom), created.geometries);
    const strips = STRIPS.map((strip, i) => {
        const theta = thetaOf(strip.angle);
        const material = keep(additive({
            uColor: { value: new THREE.Color(strip.color) },
            uIntensity: { value: STRIP.intensity },
            uWidth: { value: STRIP.width },
            uPhase: { value: i * 0.37 },
            uTime,
            uEnergy,
            uMotion: motion
        }, UV_VERTEX, /* glsl */`
            uniform vec3 uColor;
            uniform float uIntensity, uWidth, uPhase, uTime, uEnergy, uMotion;
            varying vec2 vUv;
            void main(){
                float x = (vUv.x - 0.5) * uWidth;
                float v = vUv.y;
                float core = exp(-pow(x / 0.02, 2.0));
                float glow = exp(-pow(x / 0.1, 2.0)) * 0.12;
                float ends = smoothstep(0.0, 0.05, v) * (1.0 - smoothstep(0.92, 1.0, v));
                // pulso de luz subindo devagar pela faixa
                float scan = uMotion * 0.5 * exp(-pow((fract(v * 0.55 - uTime * 0.05 + uPhase) - 0.5) / 0.05, 2.0));
                vec3 color = uColor * uIntensity * uEnergy * (core * (0.8 + scan) + glow * (0.55 + 0.45 * v)) * ends;
                gl_FragColor = vec4(color, 1.0);
                ${OUTPUT}
            }
        `), created.materials);
        const mesh = new THREE.Mesh(stripGeometry, material);
        const y = CHAMBER.floor + (STRIP.bottom + STRIP.top) / 2;
        mesh.position.copy(onWall(theta, STRIP.radius, y));
        group.add(mesh);
        mesh.lookAt(new THREE.Vector3(CHAMBER.x, y, CHAMBER.z).applyMatrix4(toWorld));
        return { theta, color: new THREE.Color(strip.color) };
    });

    // ---- vidros: posições de repouso (o room nasce com eles na parede) ----
    const glass = holo.lights.slice(0, PANELS).map((light) => {
        light.object.updateWorldMatrix(true, false);
        const homeLocal = light.home.clone().applyMatrix4(toLocal);
        const theta = Math.atan2(homeLocal.x - CHAMBER.x, homeLocal.z - CHAMBER.z);
        const matrix = light.object.matrixWorld.clone();
        const barA = new THREE.Vector3(light.bar.x - light.bar.width / 2, light.bar.y, -0.12).applyMatrix4(matrix);
        const barB = new THREE.Vector3(light.bar.x + light.bar.width / 2, light.bar.y, -0.12).applyMatrix4(matrix);
        // na parede, a barra fica do lado esquerdo de quem olha do centro: θ maior
        const barTheta = theta - light.bar.x / WALL_LIGHT_RADIUS;
        return {
            light,
            theta,
            y: homeLocal.y,
            color: new THREE.Color(light.color),
            bar: { a: barA, b: barB, theta: barTheta, y: homeLocal.y + light.bar.y, color: new THREE.Color(light.bar.color) },
            fade: 1
        };
    });

    // ---- luz na parede: tom de ambiente, névoa baixa e a luz dos hologramas e faixas ----
    const wallLight = {
        uPanel: { value: glass.map((g) => new THREE.Vector4(g.theta, g.y - CHAMBER.floor, g.light.size.w / 2 / WALL_LIGHT_RADIUS, g.light.size.h / 2)) },
        uPanelColor: { value: glass.map(() => new THREE.Color()) },
        uBar: { value: glass.map((g) => new THREE.Vector4(g.bar.theta, g.bar.y - CHAMBER.floor, g.light.bar.width / 2 / WALL_LIGHT_RADIUS, 0)) },
        uBarColor: { value: glass.map(() => new THREE.Color()) },
        uStrip: { value: strips.map((s) => s.theta) },
        uStripColor: { value: strips.map((s) => s.color.clone().multiplyScalar(STRIP.intensity)) },
        uPanels: { value: glass.length },
        uEnergy
    };
    const wallGeometry = keep(new THREE.CylinderGeometry(WALL_LIGHT_RADIUS, WALL_LIGHT_RADIUS, CHAMBER.height, 96, 1, true, GAP, Math.PI * 2 - 2 * GAP), created.geometries);
    const wallMaterial = keep(additive(wallLight, UV_VERTEX, /* glsl */`
        #define PANELS ${PANELS}
        #define STRIPS ${STRIPS.length}
        uniform vec4 uPanel[PANELS];
        uniform vec3 uPanelColor[PANELS];
        uniform vec4 uBar[PANELS];
        uniform vec3 uBarColor[PANELS];
        uniform float uStrip[STRIPS];
        uniform vec3 uStripColor[STRIPS];
        uniform int uPanels;
        uniform float uEnergy;
        varying vec3 vLocal;
        float dAngle(float a, float b){ return atan(sin(a - b), cos(a - b)); }
        void main(){
            float theta = atan(vLocal.x, vLocal.z);
            float y = vLocal.y + ${(CHAMBER.height / 2).toFixed(1)};   // altura a partir do piso
            // tom de ambiente azul e névoa baixa roxa
            vec3 color = vec3(0.0003, 0.0005, 0.0060) * (0.6 + 0.4 * (1.0 - smoothstep(1.0, ${CHAMBER.height.toFixed(1)}, y)));
            color += vec3(0.0060, 0.0030, 0.0140) * exp(-y / 0.7);
            for(int i = 0; i < PANELS; i++){
                if(i >= uPanels) break;
                // luz do holograma na parede em volta do vidro (borda suave, mais forte embaixo)
                vec4 p = uPanel[i];
                float dx = abs(dAngle(theta, p.x)) / p.z;
                float dy = abs(y - p.y) / p.w;
                float wash = exp(-pow(dx / 1.22, 3.0) - pow(dy / 1.3, 3.0));
                float below = exp(-pow(dx / 1.05, 2.0)) * (1.0 - smoothstep(0.0, p.y, y)) * exp(-(p.y - p.w - y) * 0.35);
                color += uPanelColor[i] * (wash * 0.018 + below * 0.005);
                // faixa de luz acima: mancha horizontal, escorrendo para baixo
                vec4 b = uBar[i];
                float bx = dAngle(theta, b.x) / (b.z * 1.15);
                float by = y - b.y;
                float bar = exp(-bx * bx) * exp(-by * by / (by < 0.0 ? 0.55 : 0.06));
                color += uBarColor[i] * bar * 0.05;
            }
            for(int i = 0; i < STRIPS; i++){
                // halo largo de cada faixa vertical na parede
                float sx = dAngle(theta, uStrip[i]) * ${WALL_LIGHT_RADIUS.toFixed(2)};
                float sy = smoothstep(${STRIP.bottom.toFixed(2)}, 1.2, y) * (1.0 - smoothstep(${(STRIP.top - 1.5).toFixed(2)}, ${STRIP.top.toFixed(2)}, y));
                color += uStripColor[i] * exp(-pow(sx / 0.45, 2.0)) * sy * 0.012;
            }
            gl_FragColor = vec4(color * uEnergy, 1.0);
            ${OUTPUT}
        }
    `, { side: THREE.BackSide }), created.materials);
    const wall = new THREE.Mesh(wallGeometry, wallMaterial);
    wall.position.set(CHAMBER.x, CHAMBER.floor + CHAMBER.height / 2, CHAMBER.z);
    group.add(wall);

    // ---- piso polido: escurece, tinge e reflete ----
    const emitters = [];
    const addEmitter = (a, b, color) => {
        const emitter = { a: a.clone(), b: b.clone(), color: color.clone(), base: color.clone() };
        emitters.push(emitter);
        return emitter;
    };
    for(const strip of strips){
        const a = onWall(strip.theta, STRIP.radius, CHAMBER.floor + STRIP.bottom + 0.2).applyMatrix4(toWorld);
        const b = onWall(strip.theta, STRIP.radius, CHAMBER.floor + STRIP.top - 0.3).applyMatrix4(toWorld);
        addEmitter(a, b, strip.color.clone().multiplyScalar(0.08));
    }
    for(const g of glass){
        g.emitter = addEmitter(new THREE.Vector3(), new THREE.Vector3(), g.color.clone().multiplyScalar(0.32));
        addEmitter(g.bar.a, g.bar.b, g.bar.color.clone().multiplyScalar(0.15));
    }
    const pad = (list, make) => {
        while(list.length < MAX_EMITTERS) list.push(make());
        return list;
    };
    const floorUniforms = {
        uA: { value: pad(emitters.map((e) => e.a), () => new THREE.Vector3()) },
        uB: { value: pad(emitters.map((e) => e.b), () => new THREE.Vector3(0, 1, 0)) },
        uC: { value: pad(emitters.map((e) => e.color), () => new THREE.Color(0)) },
        uCount: { value: emitters.length },
        uUp: { value: new THREE.Vector3(0, 1, 0).transformDirection(toWorld) },
        uRing: { value: new THREE.Color(COLORS.cyan) },
        uDark: { value: 0.42 },
        uEnergy
    };
    const floorGeometry = keep(new THREE.CircleGeometry(CHAMBER.radius - 0.02, 96), created.geometries);
    const floorMaterial = keep(new THREE.ShaderMaterial({
        uniforms: floorUniforms,
        vertexShader: /* glsl */`
            varying vec3 vWorld;
            varying vec2 vPlane;
            void main(){
                vPlane = position.xy;
                vec4 world = modelMatrix * vec4(position, 1.0);
                vWorld = world.xyz;
                gl_Position = projectionMatrix * viewMatrix * world;
            }
        `,
        fragmentShader: /* glsl */`
            #define N ${MAX_EMITTERS}
            uniform vec3 uA[N];
            uniform vec3 uB[N];
            uniform vec3 uC[N];
            uniform int uCount;
            uniform vec3 uUp, uRing;
            uniform float uDark, uEnergy;
            varying vec3 vWorld;
            varying vec2 vPlane;
            float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
            float noise(vec2 p){
                vec2 i = floor(p);
                vec2 f = fract(p);
                f = f * f * (3.0 - 2.0 * f);
                return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
            }
            void main(){
                vec3 V = normalize(vWorld - cameraPosition);
                vec3 R = reflect(V, uUp);
                float fresnel = 0.04 + 0.96 * pow(1.0 - abs(dot(V, uUp)), 5.0);
                vec3 side = normalize(cross(R, uUp));
                // rugosidade irregular: o reflexo se quebra como num piso polido com uso
                float n = noise(vPlane * 2.1) * 0.6 + noise(vPlane * 8.0) * 0.4;
                float rh = 0.012 + 0.008 * n;
                float rv = 0.045 + 0.035 * n;
                vec3 color = vec3(0.0042, 0.0052, 0.0270);
                for(int i = 0; i < N; i++){
                    if(i >= uCount) break;
                    vec3 A = uA[i];
                    vec3 D = uB[i] - A;
                    vec3 r = vWorld - A;
                    float e = dot(D, D);
                    float b = dot(R, D);
                    float c = dot(R, r);
                    float f = dot(D, r);
                    float denom = e - b * b;
                    float s = denom > 1e-5 ? max((b * f - c * e) / denom, 0.0) : 0.0;
                    float t = clamp((b * s + f) / e, 0.0, 1.0);
                    vec3 L = normalize(A + D * t - vWorld);
                    vec3 diff = L - R;
                    float dh = dot(diff, side);
                    float dv = length(diff - side * dh);
                    float spec = exp(-(dh * dh) / (rh * rh) - (dv * dv) / (rv * rv));
                    // luz que cai no piso perto da fonte
                    vec3 q = A + D * clamp(f / e, 0.0, 1.0);
                    float d = length(q - vWorld);
                    float spill = 1.0 / (1.0 + d * d * 1.1);
                    color += uC[i] * (spec * (0.25 + 1.5 * fresnel) + spill * 0.06);
                }
                // anel ciano: brilho espalhado em volta
                float rr = length(vPlane);
                float ring = abs(rr - 2.69);
                color += uRing * (exp(-pow(ring / 0.35, 2.0)) * 0.016 + exp(-pow(ring / 0.09, 2.0)) * 0.022);
                float alpha = uDark * (0.8 + 0.2 * smoothstep(2.0, 8.5, rr));
                gl_FragColor = vec4(color * uEnergy, alpha);
                ${OUTPUT}
            }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1
    }), created.materials);
    const floor = new THREE.Mesh(floorGeometry, floorMaterial);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(CHAMBER.x, CHAMBER.floor + FLOOR_LIFT, CHAMBER.z);
    floor.renderOrder = -1;
    group.add(floor);

    // ---- poeira suspensa ----
    const seed = (n) => {
        const x = Math.sin(n * 12.9898) * 43758.5453;
        return x - Math.floor(x);
    };
    const dustPositions = new Float32Array(DUST * 3);
    const dustSeeds = new Float32Array(DUST);
    for(let i = 0; i < DUST; i++){
        const r = Math.sqrt(seed(i + 1)) * (CHAMBER.radius - 1.2);
        const a = seed(i + 101) * Math.PI * 2;
        dustPositions.set([CHAMBER.x + Math.sin(a) * r, CHAMBER.floor + 0.4 + seed(i + 201) * (CHAMBER.height - 1.4), CHAMBER.z + Math.cos(a) * r], i * 3);
        dustSeeds[i] = seed(i + 301);
    }
    const dustGeometry = keep(new THREE.BufferGeometry(), created.geometries);
    dustGeometry.setAttribute("position", new THREE.BufferAttribute(dustPositions, 3));
    dustGeometry.setAttribute("aSeed", new THREE.BufferAttribute(dustSeeds, 1));
    const dustMaterial = keep(additive({
        uTime,
        uEnergy,
        uMotion: motion,
        uScale: { value: 1 }
    }, /* glsl */`
        attribute float aSeed;
        uniform float uTime, uMotion, uScale;
        varying float vSeed;
        void main(){
            vSeed = aSeed;
            vec3 p = position;
            float t = uTime * 0.07 * uMotion;
            p += vec3(sin(t * 3.1 + aSeed * 40.0), sin(t * 2.3 + aSeed * 17.0) * 0.6, cos(t * 2.7 + aSeed * 29.0)) * 0.35;
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            gl_PointSize = uScale * (1.4 + 2.2 * aSeed) * 6.0 / max(-mv.z, 0.5);
            gl_Position = projectionMatrix * mv;
        }
    `, /* glsl */`
        uniform float uEnergy;
        varying float vSeed;
        void main(){
            vec2 c = gl_PointCoord - 0.5;
            float a = exp(-dot(c, c) * 18.0);
            vec3 tone = mix(vec3(0.55, 0.45, 1.0), vec3(0.45, 0.9, 1.0), step(0.6, vSeed));
            gl_FragColor = vec4(tone * a * 0.05 * uEnergy, 1.0);
            ${OUTPUT}
        }
    `), created.materials);
    const dust = new THREE.Points(dustGeometry, dustMaterial);
    dust.frustumCulled = false;
    group.add(dust);

    group.traverse((object) => object.layers.set(INTERIOR));

    if(renderer){
        renderer.compileAsync(group, camera, scene).catch((error) => console.error("[CoreFlow] Ambiente da câmara: falha ao pré-compilar.", error));
    }

    // ---- por quadro: luz dos vidros (seguem o voo e somem longe da parede) ----
    const left = new THREE.Vector3();
    const right = new THREE.Vector3();
    const now = new THREE.Vector3();
    const refresh = () => {
        for(let i = 0; i < glass.length; i++){
            const g = glass[i];
            const object = g.light.object;
            object.updateWorldMatrix(true, false);
            now.setFromMatrixPosition(object.matrixWorld);
            g.fade = 1 - THREE.MathUtils.smoothstep(now.distanceTo(g.light.home), 0.05, 1.5);
            const half = g.light.size.w * 0.42;
            left.set(-half, 0, 0.02).applyMatrix4(object.matrixWorld);
            right.set(half, 0, 0.02).applyMatrix4(object.matrixWorld);
            g.emitter.a.copy(left);
            g.emitter.b.copy(right);
            g.emitter.color.copy(g.emitter.base).multiplyScalar(g.fade);
            wallLight.uPanelColor.value[i].copy(g.color).multiplyScalar(g.fade);
            wallLight.uBarColor.value[i].copy(g.bar.color);
        }
    };
    refresh();

    return {
        group,
        update(){
            refresh();
            dustMaterial.uniforms.uScale.value = renderer ? renderer.getPixelRatio() : 1;
        },
        dispose(){
            group.removeFromParent();
            for(const geometry of created.geometries) geometry.dispose();
            for(const material of created.materials) material.dispose();
        }
    };
}
