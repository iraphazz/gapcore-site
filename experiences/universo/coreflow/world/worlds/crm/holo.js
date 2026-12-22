// HOLOGRAMA DO CRM — face do terminal [03] (braço esquerdo)
// Um vidro holográfico rente à face do corpo voltada para a câmera (dentro dos anéis, que passam
// na frente dele), com o dashboard reconstruído em Canvas 2D (dashboard.js) como textura. O
// terminal não muda: nada é movido, escalado ou substituído; o vidro é filho do grupo do terminal.
//   standby  → câmera longe: nada desenhado (o terminal fica como sempre foi)
//   ativo    → câmera perto e diante da face: a interface se materializa por células (shader:
//              cada célula chega na sua vez numa varredura organizada, desliza até o lugar e
//              revela o detalhe) enquanto os componentes se montam no dashboard; depois só o
//              motion interno continua. Afastar-se desmonta na ordem inversa e volta ao standby
//   proximidade → distância da câmera ao centro da face, com histerese (entra < NEAR, sai > FAR)
//              e só pela frente da face. Medida no onBeforeRender do próprio vidro: não depende
//              da navegação nem da câmera (com o terminal fora do quadro nada é feito)
//   interação → só ativo: o ponteiro sobre a face (raycast → UV → coordenadas do dashboard)
//              realça componentes e o clique/toque avança negociações; a face recebe um reflexo
//              que acompanha o cursor. Ouvintes só existem com o holograma ativo
//   expansão → clique/toque fora dos cards pede a projeção Full HD (onExpand, crm.js): a face
//              responde com uma onda de energia a partir do ponto tocado (pulse) e, enquanto a
//              projeção está aberta, fica como um eco translúcido (detach) — o terminal continua lá
//   estado   → dados e motion são do estado compartilhado (state.js), atualizado aqui uma vez por
//              quadro com o holograma aceso ou a projeção aberta (o mesmo CRM nas duas superfícies)
// Textura redesenhada a no máximo 30 quadros/s e só com o holograma visível (movimento reduzido:
// só quando algo muda). Brilho da borda sem pós-processamento (malha aditiva, como os painéis do
// Automation Core).

import * as THREE from "three";
import { createDashboard, LW, LH, FONTS } from "./dashboard.js";

const SIZE = { w: 7.0, h: 4.6 };   // u: face do corpo é 7 × 5,2
const FACE_Z = 2.95;               // u: à frente das faixas de luz da face (até 2,91)
const NEAR = 27;                   // u: ativa abaixo disto…
const FAR = 31;                    // …e só volta ao standby acima disto
const FACING = 0.15;               // cosseno mínimo entre a normal da face e a direção da câmera
const REVEAL_IN = 1.5;             // s
const REVEAL_OUT = 0.85;           // s
const FRAME_MS = 1000 / 30;
const GRID = [72, 47];             // células da materialização
const GLOW_PAD = 0.9;

const VERTEX = /* glsl */`
    varying vec2 vUv;
    void main(){
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
`;

const FACE_FRAGMENT = /* glsl */`
    uniform sampler2D uMap;
    uniform float uReveal, uCursorOn, uAspect, uPulse, uDetach;
    uniform vec2 uPulseAt;
    uniform vec2 uGrid, uCursor;
    uniform vec3 uTintA, uTintB;
    varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    void main(){
        vec2 cell = floor(vUv * uGrid);
        vec2 cuv = (cell + 0.5) / uGrid;
        // ordem organizada: varredura do canto superior esquerdo, em blocos de dados
        float sweep = (1.0 - cuv.y) * 0.5 + cuv.x * 0.5;
        float delay = clamp(sweep * 0.8 + hash(floor(cell / 4.0)) * 0.16 + hash(cell) * 0.04, 0.0, 1.0);
        float span = 0.26;
        float k = clamp((uReveal - delay * (1.0 - span)) / span, 0.0, 1.0);
        if(k <= 0.0) discard;
        float e = 1.0 - pow(1.0 - k, 3.0);
        vec2 f = abs(fract(vUv * uGrid) - 0.5) * 2.0;
        float lock = smoothstep(0.62, 1.0, k);
        float charge = 1.0 - lock;
        // a célula cresce até fechar a grade enquanto chega
        if(charge > 0.002 && max(f.x, f.y) > mix(0.3, 1.0, e)) discard;
        // o conteúdo converge para o lugar: vem de mais perto do centro e desliza para fora
        vec2 shift = (cuv - 0.5) * 0.1 * (1.0 - e);
        vec4 full = texture2D(uMap, vUv - shift);
        vec4 flat_ = texture2D(uMap, cuv - shift);
        vec4 c = mix(flat_, full, lock);
        vec3 tint = mix(uTintA, uTintB, hash(cell + 3.7));
        float edge = smoothstep(0.7, 1.0, max(f.x, f.y));
        vec3 rgb = c.rgb * (1.0 - 0.3 * charge) + tint * (0.1 + 0.5 * edge) * charge;
        float a = max(c.a, 0.55 * charge) * smoothstep(0.0, 0.2, k);
        // reflexo que acompanha o cursor (discreto, não tapa o texto)
        vec2 d = (vUv - uCursor) * vec2(uAspect, 1.0);
        rgb += vec3(0.55, 0.45, 1.0) * exp(-dot(d, d) * 14.0) * 0.07 * uCursorOn;
        // onda de energia do clique: anel que se abre do ponto tocado e realce breve das bordas
        if(uPulse >= 0.0){
            vec2 pd = (vUv - uPulseAt) * vec2(uAspect, 1.0);
            float ring = exp(-pow((length(pd) - uPulse * 2.2) / 0.05, 2.0)) * (1.0 - smoothstep(0.25, 0.7, uPulse));
            float border = smoothstep(0.93, 1.0, max(abs(vUv.x - 0.5), abs(vUv.y - 0.5)) * 2.0) * exp(-uPulse * 5.0);
            rgb += mix(uTintA, uTintB, 0.6) * (ring * 0.35 + border * 0.4);
        }
        // projeção aberta: a face fica como eco translúcido, em células mais esparsas
        if(uDetach > 0.0){
            float keep = step(hash(cell + 9.1), 1.0 - 0.55 * uDetach);
            a *= mix(1.0, 0.32 * keep + 0.08, uDetach);
            rgb += mix(uTintA, uTintB, hash(cell)) * 0.08 * uDetach * edge;
        }
        gl_FragColor = vec4(rgb, a);
        #include <colorspace_fragment>
    }
`;

// luz da borda vazando para fora do vidro (aditivo), violeta → ciano
const GLOW_FRAGMENT = /* glsl */`
    uniform vec2 uHalf;
    uniform float uPad, uIntensity;
    uniform vec3 uStart, uEnd;
    varying vec2 vUv;
    void main(){
        vec2 p = (vUv - 0.5) * 2.0 * (uHalf + uPad);
        vec2 q = abs(p) - uHalf;
        float outside = length(max(q, 0.0));
        if(outside <= 0.0) discard;
        float glow = exp(-outside / 0.04) * 0.3 + exp(-outside / 0.16) * 0.08 + exp(-outside / 0.45) * 0.02;
        float t = clamp(0.5 + 0.25 * (p.x / uHalf.x + p.y / uHalf.y), 0.0, 1.0);
        vec3 tone = mix(uStart, uEnd, smoothstep(0.3, 0.95, t));
        float fade = 1.0 - smoothstep(uPad * 0.6, uPad, outside);
        gl_FragColor = vec4(tone * glow * fade * uIntensity, 1.0);
        #include <colorspace_fragment>
    }
`;

const smoothstep = (a, b, x) => {
    const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
};

export function createCrmHolo({ terminal, camera, renderer, scene, state, onExpand, onTick, reducedMotion }){

    const gsap = window.gsap;
    const mobile = Math.min(window.innerWidth, window.innerHeight) < 700;
    const dashboard = createDashboard({ state, scale: mobile ? 0.5 : 0.75, reducedMotion });

    const texture = new THREE.CanvasTexture(dashboard.canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = renderer ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 1;

    const uniforms = {
        uMap: { value: texture },
        uReveal: { value: 0 },
        uCursorOn: { value: 0 },
        uAspect: { value: SIZE.w / SIZE.h },
        uGrid: { value: new THREE.Vector2(...GRID) },
        uCursor: { value: new THREE.Vector2(0.5, 0.5) },
        uPulse: { value: -1 },
        uPulseAt: { value: new THREE.Vector2(0.5, 0.5) },
        uDetach: { value: 0 },
        uTintA: { value: new THREE.Color("#b48cff") },
        uTintB: { value: new THREE.Color("#7ef0ff") }
    };
    const faceMaterial = new THREE.ShaderMaterial({
        uniforms,
        vertexShader: VERTEX,
        fragmentShader: FACE_FRAGMENT,
        transparent: true,
        depthWrite: false,
        toneMapped: false
    });
    const faceGeometry = new THREE.PlaneGeometry(SIZE.w, SIZE.h);
    const face = new THREE.Mesh(faceGeometry, faceMaterial);
    face.name = "crm-holo-face";
    face.renderOrder = 3;
    // sempre na lista de desenho: o onBeforeRender mede a proximidade a cada quadro mesmo com o
    // terminal fora do quadro (fora dele os triângulos são recortados; o custo é um quad)
    face.frustumCulled = false;

    const glowMaterial = new THREE.ShaderMaterial({
        uniforms: {
            uHalf: { value: new THREE.Vector2(SIZE.w / 2, SIZE.h / 2) },
            uPad: { value: GLOW_PAD },
            uIntensity: { value: 0 },
            uStart: { value: new THREE.Color("#a066ff") },
            uEnd: { value: new THREE.Color("#7ef0ff") }
        },
        vertexShader: VERTEX,
        fragmentShader: GLOW_FRAGMENT,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false
    });
    const glowGeometry = new THREE.PlaneGeometry(SIZE.w + 2 * GLOW_PAD, SIZE.h + 2 * GLOW_PAD);
    const glow = new THREE.Mesh(glowGeometry, glowMaterial);
    glow.name = "crm-holo-glow";
    glow.renderOrder = 2;
    glow.position.z = -0.01;
    glow.visible = false;

    const group = new THREE.Group();
    group.name = "crm-holo";
    group.position.set(0, 0, FACE_Z);
    group.add(glow, face);
    terminal.add(group);
    group.updateMatrixWorld(true);

    const frustum = new THREE.Frustum();
    const viewProjection = new THREE.Matrix4();
    const bounds = new THREE.Box3();
    const inView = (cam) => {
        viewProjection.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
        frustum.setFromProjectionMatrix(viewProjection);
        bounds.setFromObject(face);
        return frustum.intersectsBox(bounds);
    };
    const center = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const toCamera = new THREE.Vector3();
    face.getWorldPosition(center);
    normal.set(0, 0, 1).transformDirection(face.matrixWorld);

    // ---- estado ----
    let holoState = "standby";
    let revealTween = null;
    let lastFrame = -1;
    let last = performance.now();
    let lastDraw = 0;
    let distance = Infinity;
    let session = null;          // AbortController dos ouvintes (só ativo)
    let cursorSet = false;
    let expanded = false;        // projeção aberta: a face não recebe ponteiro nem apaga
    let pulseTween = null;
    const canvasEl = renderer ? renderer.domElement : null;

    const setReveal = (value) => {
        uniforms.uReveal.value = value;
        glowMaterial.uniforms.uIntensity.value = 0.65 * smoothstep(0.35, 1, value);
        glow.visible = value > 0.35;
    };

    // ---- interação (raycast na face) ----
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const toLogical = (event) => {
        const rect = canvasEl.getBoundingClientRect();
        ndc.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
        camera.updateMatrixWorld();
        raycaster.setFromCamera(ndc, camera);
        const hit = raycaster.intersectObject(face, false)[0];
        if(!hit || !hit.uv) return null;
        return { u: hit.uv.x, v: hit.uv.y, x: hit.uv.x * LW, y: (1 - hit.uv.y) * LH };
    };
    const setCursor = (pointer) => {
        if(!canvasEl) return;
        if(pointer){
            canvasEl.style.cursor = "pointer";
            cursorSet = true;
        }else if(cursorSet){
            canvasEl.style.cursor = "";
            cursorSet = false;
        }
    };
    const onMove = (event) => {
        if(uniforms.uReveal.value < 0.95 || expanded) return;
        const p = toLogical(event);
        if(!p){
            dashboard.pointer(null);
            uniforms.uCursorOn.value = 0;
            setCursor(false);
            return;
        }
        dashboard.pointer(p.x, p.y);
        uniforms.uCursor.value.set(p.u, p.v);
        uniforms.uCursorOn.value = 1;
        // toda a face é clicável (fora dos cards, abre a projeção)
        setCursor(true);
    };
    const onLeave = () => {
        dashboard.pointer(null);
        uniforms.uCursorOn.value = 0;
        setCursor(false);
    };
    const onDown = (event) => {
        if(event.button !== 0 || uniforms.uReveal.value < 0.95 || expanded) return;
        const p = toLogical(event);
        if(!p) return;
        // toque: realça o que foi tocado (não há hover) e reage
        dashboard.pointer(p.x, p.y);
        uniforms.uCursor.value.set(p.u, p.v);
        uniforms.uCursorOn.value = event.pointerType === "mouse" ? 1 : 0;
        if(dashboard.press(p.x, p.y) === "expand" && onExpand){
            pulse(p.u, p.v);
            onExpand({ u: p.u, v: p.v, pointerType: event.pointerType });
        }
    };
    const pulse = (u, v) => {
        if(pulseTween) pulseTween.kill();
        uniforms.uPulseAt.value.set(u, v);
        if(reducedMotion){
            uniforms.uPulse.value = -1;
            return;
        }
        uniforms.uPulse.value = 0;
        pulseTween = gsap.to(uniforms.uPulse, { value: 1, duration: 0.9, ease: "power1.out", onComplete: () => { uniforms.uPulse.value = -1; } });
    };
    const listen = (on) => {
        if(!canvasEl) return;
        if(on && !session){
            session = new AbortController();
            const { signal } = session;
            canvasEl.addEventListener("pointermove", onMove, { signal });
            canvasEl.addEventListener("pointerleave", onLeave, { signal });
            canvasEl.addEventListener("pointerdown", onDown, { signal });
        }else if(!on && session){
            session.abort();
            session = null;
            onLeave();
        }
    };

    // ---- standby ↔ ativo ----
    const activate = () => {
        holoState = "active";
        if(revealTween) revealTween.kill();
        if(uniforms.uReveal.value === 0) dashboard.restart();
        listen(true);
        if(reducedMotion){
            setReveal(1);
            return;
        }
        revealTween = gsap.to(uniforms.uReveal, {
            value: 1,
            duration: REVEAL_IN * (1 - uniforms.uReveal.value),
            ease: "power1.inOut",
            onUpdate: () => setReveal(uniforms.uReveal.value)
        });
    };
    const deactivate = () => {
        holoState = "standby";
        if(revealTween) revealTween.kill();
        listen(false);
        if(reducedMotion){
            setReveal(0);
            return;
        }
        revealTween = gsap.to(uniforms.uReveal, {
            value: 0,
            duration: REVEAL_OUT * uniforms.uReveal.value,
            ease: "power2.in",
            onUpdate: () => setReveal(uniforms.uReveal.value)
        });
    };

    const proximity = (cam) => {
        face.getWorldPosition(center);
        normal.set(0, 0, 1).transformDirection(face.matrixWorld);
        toCamera.subVectors(cam.position, center);
        distance = toCamera.length();
        const facing = toCamera.dot(normal) / Math.max(1e-6, distance);
        if(holoState === "standby" && distance < NEAR && facing > FACING) activate();
        else if(holoState === "active" && !expanded && (distance > FAR || facing < FACING * 0.5)) deactivate();
    };

    // quadro a quadro, só quando o vidro é desenhado (terminal no quadro)
    face.onBeforeRender = (r, s, cam) => {
        const frame = r.info.render.frame;
        if(frame === lastFrame) return;
        lastFrame = frame;
        const now = performance.now();
        const dt = Math.min(0.1, (now - last) / 1000);
        last = now;
        proximity(cam);
        if(uniforms.uReveal.value <= 0 && !expanded) return;
        state.update(dt, { booted: dashboard.booted });
        if(onTick) onTick(dt);
        dashboard.update(dt);
        // fora do quadro o estado continua, mas a textura não é redesenhada nem enviada
        if(dashboard.dirty && now - lastDraw >= FRAME_MS && inView(cam)){
            lastDraw = now;
            dashboard.draw();
            texture.needsUpdate = true;
        }
    };

    // primeiro desenho e envio à GPU agora (montagem, durante a viagem), programas compilados:
    // nada sobe nem compila quando o holograma acende
    dashboard.draw();
    texture.needsUpdate = true;
    if(renderer){
        renderer.initTexture(texture);
        renderer.compileAsync(group, camera, scene).catch((error) => console.error("[CoreFlow] Holograma do CRM: falha ao pré-compilar.", error));
    }
    if(document.fonts && document.fonts.load && !FONTS.every((font) => document.fonts.check(font))){
        Promise.all(FONTS.map((font) => document.fonts.load(font)))
            .then(() => {
                dashboard.refreshFonts();
                dashboard.draw();
                texture.needsUpdate = true;
            })
            .catch(() => {});
    }

    // ponto da face (coordenadas do dashboard) projetado na tela, em px (testes e diagnóstico)
    const projected = new THREE.Vector3();
    const screenPoint = (x, y) => {
        projected.set((x / LW - 0.5) * SIZE.w, (0.5 - y / LH) * SIZE.h, 0).applyMatrix4(face.matrixWorld).project(camera);
        return [(projected.x * 0.5 + 0.5) * window.innerWidth, (-projected.y * 0.5 + 0.5) * window.innerHeight];
    };

    return {
        group,
        dashboard,
        screenPoint,
        get state(){ return holoState; },
        get expanded(){ return expanded; },
        // projeção aberta/fechada: o holograma não recebe ponteiro e não apaga por distância
        setExpanded(on){
            expanded = !!on;
            if(expanded) onLeave();
        },
        // 0 (face normal) … 1 (eco translúcido enquanto a projeção está fora)
        setDetach(value){
            uniforms.uDetach.value = value;
        },
        pulse,
        // cantos da face na tela (px): sup. esq., sup. dir., inf. dir., inf. esq.
        quad(){
            return [screenPoint(0, 0), screenPoint(LW, 0), screenPoint(LW, LH), screenPoint(0, LH)];
        },
        get reveal(){ return uniforms.uReveal.value; },
        get distance(){ return distance; },
        thresholds: Object.freeze({ near: NEAR, far: FAR }),
        dispose(){
            listen(false);
            if(revealTween) revealTween.kill();
            if(pulseTween) pulseTween.kill();
            dashboard.dispose();
            group.removeFromParent();
            for(const item of [texture, faceMaterial, faceGeometry, glowMaterial, glowGeometry]) item.dispose();
        }
    };
}
