// PAINÉIS HOLOGRÁFICOS DO AUTOMATION CORE (WhatsApp, IA, Central, CRM)
// Direção visual: storyboard aprovado (quatro painéis de vidro escuro na parede curva, bordas
// técnicas finas em ciano/roxo, faixa de luz acima de cada um). Desenho das faces em holo-faces.js;
// textos em holo-content.js.
//   repouso → painel rente à parede da câmara (cilindro de passage.js), voltado para o centro,
//             seguindo a curva; faixa de luz fixa acima dele e uma "vaga" na parede que só aparece
//             com o painel fora dela. Ângulos e escalas medidos na referência, no quadro (posição e
//             altura aparente de cada vidro numa tela 16:9; o WhatsApp mais largo)
//   foco    → o PRÓPRIO painel se desprende, gira e voa até ocupar exatamente o retângulo da
//             demonstração que o HUD pede (hud/holo-overlay.js), de frente para a câmera. Painéis
//             com demonstração própria trocam de face no meio do voo (troca suave; seca no
//             movimento reduzido); o WhatsApp já mostra o fluxo na parede
//   home    → pose de repouso (position/quaternion/scale locais), congelada na montagem. Nenhuma
//             animação escreve nela; em p = 0 o painel recebe uma cópia exata (sem deriva).
//   p       → 0 (repouso) … 1 (foco), um tween por painel; inverter no meio parte do valor atual.
//   foco é recalculado a cada quadro pela câmera JÁ posicionada (lateUpdate, depois do rig). Numa
//   viagem (leave) a pose de foco congela e o painel volta à parede enquanto a câmera parte.
// A câmera nunca é movida. Raycast só na camada INTERIOR (onde a câmara existe).
// Fora da parede (p > 0) o vidro é desenhado sem teste de profundidade: no voo ele passa pelo espaço
// do pedestal e não pode ser cortado por ele (em repouso, a profundidade volta ao normal).
// Vidro, texto e fluxo: texturas de canvas desenhadas uma vez (o brilho das bordas transborda numa
// margem transparente); pacotes correndo pelas setas: sprites de halo.
// Bloom (sem pós-processamento: o render do site não muda): cada vidro tem uma malha aditiva que faz
// a luz da borda vazar — faixa estreita intensa, halo médio e halo largo, nas cores da borda, com as
// cantoneiras mais claras; a largura acompanha a distância à câmera (no foco não estoura). Cada faixa
// de luz acima do vidro tem o seu bloom na parede.

import * as THREE from "three";
import { COLORS } from "../../../config.js";
import { INTERIOR } from "../../portal.js";
import { FACES, FONTS, MARGIN } from "./holo-faces.js";

// câmara provisória, nas coordenadas locais do terminal (CHAMBER em automation-core/passage.js)
const CHAMBER = { x: -8, z: -24, radius: 9 };
const WALL = 8.6;                          // raio do centro do vidro: as bordas ficam rente à parede
const HEIGHT = 2.75;                       // u: altura da área útil do vidro (× escala do painel)

const OPEN = 1.0;                          // s até o foco
const CLOSE = 0.8;                         // s de volta (X / Esc)
const LEAVE = 0.5;                         // s de volta quando uma viagem começa
const MIN_DISTANCE = 1.2;                  // u: longe do corte de proximidade da câmera (0,5)
const LIFT = 0.35;                         // u: arco do voo (o painel se desprende da parede)
const SWAP = [0.3, 0.75];                  // trecho do voo (p) em que a face da parede vira a demonstração
const PACKET_CYCLE = 3.6;                  // s por volta de um pacote no fluxo
const GLOW = 0.26;                         // opacidade do halo atrás do vidro em repouso
const BLOOM = { pad: 0.75, reach: 14, focus: 0.7 }; // u em volta do vidro; distância de referência; força no foco
const BAR_BLOOM = { pad: 0.6, height: 1.3 };
const LIFTED_ORDER = 10;                   // somado à ordem de desenho do painel fora da parede
const EDGE_TONES = {
    // mesmas cores da borda desenhada em holo-faces.js (canto inferior esquerdo → superior direito)
    cyan: { start: "#a066ff", end: "#7ef0ff", split: 0.35 },
    violet: { start: "#7ef0ff", end: "#b48cff", split: 0.3 }
};

const BLOOM_VERTEX = /* glsl */`
    varying vec2 vUv;
    void main(){
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
`;
const BLOOM_OUTPUT = /* glsl */`
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
`;

// luz vazando da borda do vidro (retângulo da área útil, distância com sinal à borda)
const GLASS_BLOOM_FRAGMENT = /* glsl */`
    uniform vec2 uHalf;
    uniform vec3 uStart, uEnd, uCorner;
    uniform float uPad, uSplit, uScale, uIntensity, uEnergy;
    varying vec2 vUv;
    void main(){
        vec2 full = uHalf + uPad;
        vec2 p = (vUv - 0.5) * 2.0 * full;
        vec2 q = abs(p) - uHalf;
        float outside = length(max(q, 0.0));
        float d = outside > 0.0 ? outside : -min(max(q.x, q.y), 0.0);
        float s = uScale;
        float near = exp(-d / (0.03 * s));
        float mid = exp(-d / (0.13 * s)) * (outside > 0.0 ? 1.0 : 0.45);
        float wide = outside > 0.0 ? exp(-outside / (0.42 * s)) : 0.0;
        vec2 bl = -uHalf;
        vec2 dir = vec2(uHalf.x * 0.1, uHalf.y) - bl;
        float t = clamp(dot(p - bl, dir) / dot(dir, dir), 0.0, 1.0);
        vec3 tone = mix(uStart, uEnd, smoothstep(0.0, uSplit, t));
        float corner = exp(-length(q) / (0.16 * s));
        float fade = 1.0 - smoothstep(uPad * 0.55, uPad, outside);
        vec3 color = (tone * (near * 0.42 + mid * 0.11 + wide * 0.035) + uCorner * corner * 0.22) * uIntensity * uEnergy * fade;
        gl_FragColor = vec4(color, 1.0);
        ${BLOOM_OUTPUT}
    }
`;

// luz vazando da faixa acima do vidro (cápsula fina)
const BAR_BLOOM_FRAGMENT = /* glsl */`
    uniform vec2 uSize;
    uniform float uHalfLength, uPad, uEnergy;
    uniform vec3 uColor;
    varying vec2 vUv;
    void main(){
        vec2 p = (vUv - 0.5) * uSize;
        float d = max(length(vec2(max(abs(p.x) - uHalfLength, 0.0), p.y)) - 0.025, 0.0);
        float glow = exp(-d / 0.03) * 0.5 + exp(-d / 0.12) * 0.14 + exp(-d / 0.38) * 0.04;
        float edge = max(abs(p.x) - uHalfLength, abs(p.y));
        float room = min(uPad, uSize.y * 0.5);
        float fade = 1.0 - smoothstep(room * 0.5, room, edge);
        gl_FragColor = vec4(uColor * glow * fade * uEnergy, 1.0);
        ${BLOOM_OUTPUT}
    }
`;
const WORLD_UP = new THREE.Vector3(0, 1, 0);

// posição na parede (da esquerda para a direita): ângulo a partir do eixo câmera → fundo
// (negativo = esquerda), altura local e escala do vidro; cor da faixa de luz e do halo atrás dele
const LAYOUT = {
    whatsapp: { angle: -47.4, y: -16.05, scale: 1.08, bar: COLORS.ice, halo: COLORS.cyan, edge: "cyan" },
    ai: { angle: -15.6, y: -16.05, scale: 1, bar: COLORS.lavender, halo: COLORS.purple, edge: "violet" },
    central: { angle: 18.6, y: -16.05, scale: 1, bar: COLORS.ice, halo: COLORS.cyan, edge: "cyan" },
    crm: { angle: 46.5, y: -16.05, scale: 0.95, bar: COLORS.lavender, halo: COLORS.purple, edge: "violet" }
};

const PACKET_COLORS = { cyan: COLORS.cyan, lavender: COLORS.lavender };

const smoothstep = (a, b, x) => {
    const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
};

// caminho de pacote: pontos da área útil, comprimento acumulado para andar com velocidade constante
const polyline = (points) => {
    const lengths = [0];
    for(let i = 1; i < points.length; i++){
        lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
    }
    return { points, lengths, total: lengths[lengths.length - 1] };
};

const pointAt = (line, u, out) => {
    const d = u * line.total;
    let i = 1;
    while(i < line.lengths.length - 1 && line.lengths[i] < d) i++;
    const span = line.lengths[i] - line.lengths[i - 1] || 1;
    const k = (d - line.lengths[i - 1]) / span;
    const [x0, y0] = line.points[i - 1];
    const [x1, y1] = line.points[i];
    out[0] = x0 + (x1 - x0) * k;
    out[1] = y0 + (y1 - y0) * k;
    return out;
};

export function createHoloPanels({ parent, content, shot, materials, camera, renderer, scene, reducedMotion }){

    const gsap = window.gsap;
    const created = { geometries: [], materials: [], textures: [] };
    const keep = (item, list) => {
        list.push(item);
        return item;
    };

    // pai: grupo interior da passagem (matriz fixa, camada 1, descartado junto)
    parent.updateMatrixWorld(true);
    const toLocal = parent.matrixWorld.clone().invert();
    const parentQuaternion = new THREE.Quaternion();
    parent.matrixWorld.decompose(new THREE.Vector3(), parentQuaternion, new THREE.Vector3());
    const parentQuaternionInverse = parentQuaternion.clone().invert();
    // eixo câmera → fundo da câmara (no plano), nas coordenadas locais
    const shotLocal = shot.position.clone().applyMatrix4(toLocal);
    const axis = Math.atan2(CHAMBER.x - shotLocal.x, CHAMBER.z - shotLocal.z); // direção "para o fundo" a partir do centro

    const slotMaterial = keep(materials.energy({ color: COLORS.violet, intensity: 0.9, flicker: 0.2, speed: 0.8 }), created.materials);

    // geometrias por formato de vidro (área útil em px → u, na escala do painel)
    const shapes = new Map();
    const shapeOf = (inner, scale) => {
        const key = `${inner.w}x${inner.h}x${scale}`;
        if(shapes.has(key)) return shapes.get(key);
        const size = { w: HEIGHT * scale * inner.w / inner.h, h: HEIGHT * scale };
        const canvas = { w: inner.w + 2 * MARGIN, h: inner.h + 2 * MARGIN };
        const shape = {
            inner,
            size,
            canvas,
            face: keep(new THREE.PlaneGeometry(size.w * canvas.w / inner.w, size.h * canvas.h / inner.h), created.geometries),
            glow: keep(new THREE.PlaneGeometry(size.w * 1.5, size.h * 1.6), created.geometries),
            edgeX: keep(new THREE.BoxGeometry(size.w + 0.1, 0.02, 0.02), created.geometries),
            edgeY: keep(new THREE.BoxGeometry(0.02, size.h + 0.1, 0.02), created.geometries),
            bar: keep(new THREE.BoxGeometry(size.w * 0.37, 0.05, 0.05), created.geometries),
            bloom: keep(new THREE.PlaneGeometry(size.w + 2 * BLOOM.pad, size.h + 2 * BLOOM.pad), created.geometries),
            barBloom: keep(new THREE.PlaneGeometry(size.w * 0.37 + 2 * BAR_BLOOM.pad, BAR_BLOOM.height), created.geometries)
        };
        shapes.set(key, shape);
        return shape;
    };

    // face = canvas + textura + material + malha (parede ou demonstração)
    const makeFace = (shape, draw, info, order) => {
        const canvas = document.createElement("canvas");
        canvas.width = shape.canvas.w;
        canvas.height = shape.canvas.h;
        const ctx = canvas.getContext("2d");
        const texture = keep(new THREE.CanvasTexture(canvas), created.textures);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = 4;
        draw(ctx, info, shape.inner);
        const material = keep(new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false }), created.materials);
        const mesh = new THREE.Mesh(shape.face, material);
        mesh.renderOrder = order;
        return { ctx, texture, material, mesh, redraw: () => draw(ctx, info, shape.inner) };
    };

    const panels = Object.keys(LAYOUT).filter((id) => content[id] && FACES[id]).map((id) => {
        const info = content[id];
        const spec = LAYOUT[id];
        const faces = FACES[id];
        const shape = shapeOf(faces.inner, spec.scale);
        const toPanel = ([x, y], out) => out.set((x / shape.inner.w - 0.5) * shape.size.w, (0.5 - y / shape.inner.h) * shape.size.h, 0.02);

        // ---- vidro (o que se move) ----
        const group = new THREE.Group();
        group.name = `automation-core-holo-${id}`;

        const wall = makeFace(shape, faces.wall, info, 2);
        const demo = faces.demo ? makeFace(shape, faces.demo, info, 2.5) : null;
        if(demo) demo.mesh.visible = false;

        // luz atrás do vidro (no lugar de bloom): halo plano, paralelo ao painel
        const haloSprite = materials.halo({ color: spec.halo, opacity: GLOW });
        const glowMaterial = keep(new THREE.MeshBasicMaterial({ map: haloSprite.map, color: spec.halo, transparent: true, opacity: GLOW, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), created.materials);
        haloSprite.dispose();
        const halo = new THREE.Mesh(shape.glow, glowMaterial);
        halo.position.z = -0.03;
        halo.renderOrder = 1;

        // pacotes de dados correndo pelas setas (da face da parede ou da demonstração)
        const packets = ["wall", "demo"].flatMap((layer) => faces.routes[layer].map((route) => {
            const material = keep(materials.halo({ color: PACKET_COLORS[route.color], opacity: 0 }), created.materials);
            const sprite = new THREE.Sprite(material);
            sprite.scale.set(0.2, 0.2, 1);
            sprite.renderOrder = 3;
            return { layer, sprite, material, line: polyline(route.points), hide: route.hide, phase: route.phase };
        }));

        // bloom da borda (por último: os filhos anteriores mantêm a ordem)
        const tone = EDGE_TONES[spec.edge];
        const bloomMaterial = keep(new THREE.ShaderMaterial({
            uniforms: {
                uHalf: { value: new THREE.Vector2(shape.size.w / 2, shape.size.h / 2) },
                uPad: { value: BLOOM.pad },
                uStart: { value: new THREE.Color(tone.start) },
                uEnd: { value: new THREE.Color(tone.end) },
                uCorner: { value: new THREE.Color(COLORS.ice) },
                uSplit: { value: tone.split },
                uScale: { value: 1 },
                uIntensity: { value: 1 },
                uEnergy: materials.shared.uEnergy
            },
            vertexShader: BLOOM_VERTEX,
            fragmentShader: GLASS_BLOOM_FRAGMENT,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        }), created.materials);
        const bloom = new THREE.Mesh(shape.bloom, bloomMaterial);
        bloom.position.z = 0.01;
        bloom.renderOrder = 2.7;

        group.add(halo, wall.mesh, ...(demo ? [demo.mesh] : []), ...packets.map((packet) => packet.sprite), bloom);

        // ---- repouso: rente à parede, voltado para o centro da câmara ----
        // ângulo negativo = à esquerda de quem olha da pose de chegada
        const theta = axis - THREE.MathUtils.degToRad(spec.angle);
        group.position.set(CHAMBER.x + Math.sin(theta) * WALL, spec.y, CHAMBER.z + Math.cos(theta) * WALL);
        parent.add(group);
        parent.updateMatrixWorld(true);
        group.lookAt(new THREE.Vector3(CHAMBER.x, spec.y, CHAMBER.z).applyMatrix4(parent.matrixWorld));

        // ---- na parede (fica): faixa de luz acima (sobre o lado esquerdo, como na referência) e vaga do painel ----
        const fixtures = new THREE.Group();
        fixtures.name = `automation-core-holo-${id}-wall`;
        fixtures.position.copy(group.position);
        fixtures.quaternion.copy(group.quaternion);
        const barMaterial = keep(materials.energy({ color: spec.bar, intensity: 2.2, flicker: 0.08, speed: 0.6 }), created.materials);
        const bar = new THREE.Mesh(shape.bar, barMaterial);
        bar.position.set(-0.32 * shape.size.w, shape.size.h / 2 + 0.5, -0.12);
        const barBloomMaterial = keep(new THREE.ShaderMaterial({
            uniforms: {
                uSize: { value: new THREE.Vector2(shape.size.w * 0.37 + 2 * BAR_BLOOM.pad, BAR_BLOOM.height) },
                uHalfLength: { value: shape.size.w * 0.37 / 2 },
                uPad: { value: BAR_BLOOM.pad },
                uColor: { value: new THREE.Color(spec.bar) },
                uEnergy: materials.shared.uEnergy
            },
            vertexShader: BLOOM_VERTEX,
            fragmentShader: BAR_BLOOM_FRAGMENT,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        }), created.materials);
        const barBloom = new THREE.Mesh(shape.barBloom, barBloomMaterial);
        barBloom.position.set(bar.position.x, bar.position.y, -0.09);
        barBloom.renderOrder = 1;
        const slot = new THREE.Group();
        slot.visible = false;
        for(const [geometry, x, y] of [[shape.edgeX, 0, shape.size.h / 2 + 0.05], [shape.edgeX, 0, -shape.size.h / 2 - 0.05], [shape.edgeY, -shape.size.w / 2 - 0.05, 0], [shape.edgeY, shape.size.w / 2 + 0.05, 0]]){
            const line = new THREE.Mesh(geometry, slotMaterial);
            line.position.set(x, y, -0.1);
            slot.add(line);
        }
        fixtures.add(bar, slot, barBloom); // bloom por último: a ordem dos filhos anteriores não muda
        parent.add(fixtures);

        group.traverse((object) => object.layers.set(INTERIOR));
        fixtures.traverse((object) => object.layers.set(INTERIOR));

        const home = Object.freeze({
            position: Object.freeze(group.position.clone()),
            quaternion: Object.freeze(group.quaternion.clone()),
            scale: Object.freeze(group.scale.clone())
        });
        const homeWorld = home.position.clone().applyMatrix4(parent.matrixWorld);
        const homeQuaternionWorld = parentQuaternion.clone().multiply(home.quaternion);

        return {
            id,
            info,
            spec,
            size: shape.size,
            group,
            fixtures,
            slot,
            face: wall.mesh,
            wall,
            demo,
            glowMaterial,
            bloomMaterial,
            packets,
            toPanel,
            home,
            homeWorld,
            homeQuaternionWorld,
            p: 0,
            mix: 0,       // 0 = face da parede, 1 = demonstração
            lifted: false, // fora da parede: desenhado por cima da cena
            layered: [wall.material, ...(demo ? [demo.material] : []), glowMaterial, bloomMaterial, ...packets.map((packet) => packet.material)],
            tween: null,
            follow: true,
            glow: 0,
            focus: { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() }
        };
    });

    const textures = panels.flatMap((panel) => (panel.demo ? [panel.wall, panel.demo] : [panel.wall]));

    // fonte das texturas: redesenha só se a Inter ainda não estava pronta no primeiro desenho
    if(document.fonts && document.fonts.load && !FONTS.every((font) => document.fonts.check(font))){
        Promise.all(FONTS.map((font) => document.fonts.load(font)))
            .then(() => {
                for(const face of textures){
                    face.redraw();
                    face.texture.needsUpdate = true;
                    if(renderer) renderer.initTexture(face.texture);
                }
            })
            .catch(() => {});
    }
    // programas e texturas prontos antes da travessia: nada compila nem sobe quando a câmara
    // aparece ou um painel abre (a demonstração fica invisível até o voo, mas a textura já subiu)
    if(renderer){
        for(const face of textures) renderer.initTexture(face.texture);
        for(const panel of panels){
            for(const object of [panel.group, panel.fixtures]){
                renderer.compileAsync(object, camera, scene).catch((error) => console.error("[CoreFlow] Painel holográfico: falha ao pré-compilar.", error));
            }
        }
    }

    let current = null;
    let hovered = null;
    let layout = null; // () => { cx, cy, w, h }: retângulo da demonstração na tela (px)

    // ---- pose ----

    const cameraRight = new THREE.Vector3();
    const cameraUp = new THREE.Vector3();
    const cameraForward = new THREE.Vector3();
    const position = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();

    // pose de foco: a área útil do vidro cobre exatamente o retângulo pedido, de frente para a câmera
    const computeFocus = (panel) => {
        const width = window.innerWidth;
        const height = window.innerHeight;
        const rect = (layout && layout()) || { cx: width / 2, cy: height / 2, w: width * 0.8, h: (width * 0.8 * panel.size.h) / panel.size.w };
        camera.updateMatrixWorld();
        const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
        const distance = Math.max(MIN_DISTANCE, (panel.size.h * height) / (2 * tan * Math.max(40, rect.h)));
        const perPixel = (2 * distance * tan) / height;
        cameraRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
        cameraUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
        camera.getWorldDirection(cameraForward);
        panel.focus.position.copy(camera.position)
            .addScaledVector(cameraForward, distance)
            .addScaledVector(cameraRight, (rect.cx - width / 2) * perPixel)
            .addScaledVector(cameraUp, (height / 2 - rect.cy) * perPixel);
        panel.focus.quaternion.copy(camera.quaternion);
    };

    // troca de face: a da parede some enquanto a demonstração aparece (sem demonstração: nada)
    const setMix = (panel, mix) => {
        if(!panel.demo || mix === panel.mix) return;
        panel.mix = mix;
        panel.wall.material.opacity = 1 - mix;
        panel.wall.mesh.visible = mix < 1;
        panel.demo.material.opacity = mix;
        panel.demo.mesh.visible = mix > 0;
    };

    const apply = (panel) => {
        const group = panel.group;
        const e = panel.p;
        panel.slot.visible = e > 0;
        if(panel.lifted !== e > 0){
            panel.lifted = e > 0;
            for(const material of panel.layered) material.depthTest = !panel.lifted;
            // fora da parede o painel inteiro é desenhado depois dos que estão em repouso (o bloom
            // deles não pode passar por cima do vidro que veio para a frente)
            for(const child of group.children){
                if(child.userData.order === undefined) child.userData.order = child.renderOrder;
                child.renderOrder = child.userData.order + (panel.lifted ? LIFTED_ORDER : 0);
            }
        }
        setMix(panel, smoothstep(SWAP[0], SWAP[1], e));
        if(e <= 0){
            group.position.copy(panel.home.position);
            group.quaternion.copy(panel.home.quaternion);
            group.scale.copy(panel.home.scale);
            return;
        }
        position.copy(panel.homeWorld).lerp(panel.focus.position, e).addScaledVector(WORLD_UP, LIFT * Math.sin(Math.PI * e));
        group.position.copy(position).applyMatrix4(toLocal);
        quaternion.slerpQuaternions(panel.homeQuaternionWorld, panel.focus.quaternion, e);
        group.quaternion.copy(parentQuaternionInverse).multiply(quaternion);
        group.scale.copy(panel.home.scale);
    };

    const animate = (panel, to, duration, ease) => {
        if(panel.tween) panel.tween.kill();
        panel.tween = null;
        if(reducedMotion || panel.p === to){
            panel.p = to;
            apply(panel);
            return;
        }
        panel.tween = gsap.to(panel, {
            p: to,
            duration,
            ease,
            onUpdate: () => apply(panel),
            onComplete: () => {
                panel.tween = null;
                apply(panel);
            }
        });
    };

    // ---- interação ----

    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(INTERIOR);
    const pointer = new THREE.Vector2();
    const faces = panels.map((panel) => panel.face);
    const at = [0, 0];
    const bloomAt = new THREE.Vector3();

    return {
        // dados dos painéis para o HUD, na ordem da parede (esquerda → direita)
        panels: panels.map((panel) => ({ id: panel.id, ...panel.info })),
        get current(){ return current; },

        // fontes de luz dos vidros para o ambiente da câmara (room.js): o grupo que se move, a pose de
        // repouso no mundo, o tamanho, a cor do halo e a faixa de luz acima (só leitura)
        lights: panels.map((panel) => Object.freeze({
            id: panel.id,
            object: panel.group,
            home: panel.homeWorld,
            size: panel.size,
            color: panel.spec.halo,
            bar: { color: panel.spec.bar, x: -0.32 * panel.size.w, y: panel.size.h / 2 + 0.5, width: panel.size.w * 0.37 }
        })),

        // proporção da área útil do vidro (o HUD monta a composição com ela)
        aspectOf(id){
            const panel = panels.find((item) => item.id === id);
            return panel ? panel.size.w / panel.size.h : 1.375;
        },

        // painel sob o ponteiro (px da viewport) ou null
        pick(x, y){
            pointer.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
            camera.updateMatrixWorld();
            raycaster.setFromCamera(pointer, camera);
            const hit = raycaster.intersectObjects(faces, false)[0];
            return hit ? panels.find((panel) => panel.face === hit.object).id : null;
        },

        // centro do vidro em repouso, no mundo (ponto de seleção do HUD)
        anchor(id){
            const panel = panels.find((item) => item.id === id);
            return panel ? panel.homeWorld : null;
        },

        // em repouso exato (nenhum voo em curso)
        resting(id){
            const panel = panels.find((item) => item.id === id);
            return !!panel && panel.p === 0 && !panel.tween;
        },

        hover(id){
            hovered = id;
        },

        // foco num painel (id) ou nenhum (null); `rect` dá o retângulo da demonstração em px
        focus(id, rect){
            if(rect) layout = rect;
            current = id;
            for(const panel of panels){
                panel.follow = true;
                if(panel.id === id){
                    computeFocus(panel);
                    animate(panel, 1, OPEN, "power3.inOut");
                }else if(panel.p > 0 || panel.tween){
                    animate(panel, 0, CLOSE, "power3.inOut");
                }
            }
        },

        // viagem começando: a pose de foco congela onde está e o painel volta à parede
        leave(){
            current = null;
            hovered = null;
            for(const panel of panels){
                if(panel.p === 0 && !panel.tween) continue;
                if(panel.follow) computeFocus(panel);
                panel.follow = false;
                animate(panel, 0, LEAVE, "power2.inOut");
            }
        },

        // quadro a quadro (mundo ativo): pacotes do fluxo, pulso do brilho, hover/foco
        update(dt, t){
            const k = 1 - Math.exp(-dt * 8);
            for(const panel of panels){
                const target = panel.id === current ? 1 : panel.id === hovered ? 0.7 : 0;
                panel.glow += (target - panel.glow) * k;
                const pulse = 0.04 * Math.sin(t * 1.3);
                const shade = 1 + panel.glow * 0.18 + pulse;
                panel.wall.material.color.setScalar(shade);
                if(panel.demo) panel.demo.material.color.setScalar(shade);
                panel.glowMaterial.opacity = GLOW + panel.glow * 0.12 + pulse;
                // bloom: largura proporcional à distância (mesmo tamanho aparente na parede e no foco)
                panel.group.getWorldPosition(bloomAt);
                const bloom = panel.bloomMaterial.uniforms;
                bloom.uScale.value = THREE.MathUtils.clamp(bloomAt.distanceTo(camera.position) / BLOOM.reach, 0.2, 1.3);
                bloom.uIntensity.value = (1 + panel.glow * 0.35 + pulse * 2) * (1 - (1 - BLOOM.focus) * panel.p);
                for(const packet of panel.packets){
                    const shown = packet.layer === "wall" ? 1 - panel.mix : panel.mix;
                    packet.sprite.visible = shown > 0;
                    if(!packet.sprite.visible) continue;
                    const u = ((t / PACKET_CYCLE) + packet.phase) % 1;
                    pointAt(packet.line, u, at);
                    const inside = packet.hide.some(([x0, y0, x1, y1]) => at[0] > x0 && at[0] < x1 && at[1] > y0 && at[1] < y1);
                    panel.toPanel(at, packet.sprite.position);
                    packet.material.opacity = inside ? 0 : 0.9 * Math.sin(Math.PI * u) * shown;
                }
            }
        },

        // depois da câmera: o foco acompanha a pose final (sem atraso de um quadro)
        lateUpdate(){
            for(const panel of panels){
                if(panel.p > 0 && panel.follow){
                    computeFocus(panel);
                    apply(panel);
                }
            }
        },

        dispose(){
            for(const panel of panels){
                if(panel.tween) panel.tween.kill();
                panel.group.removeFromParent();
                panel.fixtures.removeFromParent();
            }
            for(const geometry of created.geometries) geometry.dispose();
            for(const material of created.materials) material.dispose();
            for(const texture of created.textures) texture.dispose();
        }
    };
}
