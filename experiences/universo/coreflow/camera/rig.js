// CÂMERA EM CAMADAS
// A pose final é a soma de camadas independentes; cada sistema mexe só na sua:
//   shot     → pose base (position/target/fov/roll). A intro e as viagens animam esta camada.
//   drift    → respiração lenta (somas de senos de baixa frequência), nunca câmera morta.
//   parallax → mouse desloca a câmera alguns centímetros, com inércia.
//   frame    → enquadramento da interface (painel dos módulos aberto): translada posição E alvo
//              no plano da câmera — mesma direção de olhar, a cena desliza na tela. Não toca o
//              shot: as viagens continuam partindo da pose-base. Quem anima é o hud/module-panel.js.
// motion.drift / motion.parallax (0…1) dosam as duas últimas: no ponto zero são 0, então a
// câmera está exatamente na pose do último frame do vídeo.
//
// "Cover": o FOV vertical é o do quadro 16:9. Em telas mais largas que 16:9 ele encolhe,
// como o object-fit: cover do vídeo — o recorte da cena é sempre o mesmo recorte do frame.

import * as THREE from "three";
import { FRAME, POSE_ZERO } from "../config.js";

const DRIFT_POSITION = 0.55;  // u
const DRIFT_TARGET = 0.22;    // u
const PARALLAX_X = 1.6;       // u no deslocamento lateral máximo
const PARALLAX_Y = 0.9;
const PARALLAX_DAMPING = 2.4; // 1/s — inércia do mouse

export function coverFov(fov, aspect){
    if(aspect <= FRAME.aspect) return fov;
    const half = THREE.MathUtils.degToRad(fov) / 2;
    return THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(half) * FRAME.aspect / aspect));
}

export function createCameraRig({ reducedMotion }){

    const camera = new THREE.PerspectiveCamera(POSE_ZERO.fov, FRAME.aspect, 0.5, 2400);

    const shot = {
        position: POSE_ZERO.position.clone(),
        target: POSE_ZERO.target.clone(),
        fov: POSE_ZERO.fov,
        roll: 0
    };

    const motion = { drift: 0, parallax: 0 };

    // u, nos eixos direita/cima da câmera
    const frame = { x: 0, y: 0 };

    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    let aspect = FRAME.aspect;
    let appliedFov = -1;
    let appliedAspect = -1;

    const forward = new THREE.Vector3();
    const right = new THREE.Vector3();
    const up = new THREE.Vector3();
    const position = new THREE.Vector3();
    const target = new THREE.Vector3();
    const WORLD_UP = new THREE.Vector3(0, 1, 0);

    // só mouse (pointer fino) e sem movimento reduzido; um listener passivo
    let onPointerMove = null;
    if(!reducedMotion && window.matchMedia("(hover: hover) and (pointer: fine)").matches){
        onPointerMove = (event) => {
            pointer.tx = (event.clientX / window.innerWidth) * 2 - 1;
            pointer.ty = (event.clientY / window.innerHeight) * 2 - 1;
        };
        window.addEventListener("pointermove", onPointerMove, { passive: true });
    }

    const update = (dt, t) => {

        const k = 1 - Math.exp(-dt * PARALLAX_DAMPING);
        pointer.x += (pointer.tx - pointer.x) * k;
        pointer.y += (pointer.ty - pointer.y) * k;

        // base local da câmera a partir do shot (sem o roll)
        forward.subVectors(shot.target, shot.position).normalize();
        right.crossVectors(forward, WORLD_UP).normalize();
        up.crossVectors(right, forward);

        const d = reducedMotion ? 0 : motion.drift;
        const p = reducedMotion ? 0 : motion.parallax;

        // frequências incomensuráveis: o movimento nunca se repete de forma perceptível
        const dx = (Math.sin(t * 0.131) * 0.6 + Math.sin(t * 0.067 + 1.3) * 0.4) * d;
        const dy = (Math.sin(t * 0.097 + 0.7) * 0.6 + Math.sin(t * 0.053 + 2.1) * 0.4) * d;
        const dz = Math.sin(t * 0.043 + 0.4) * d;

        const ox = dx * DRIFT_POSITION - pointer.x * PARALLAX_X * p;
        const oy = dy * DRIFT_POSITION + pointer.y * PARALLAX_Y * p;

        position.copy(shot.position)
            .addScaledVector(right, ox + frame.x)
            .addScaledVector(up, oy + frame.y)
            .addScaledVector(forward, dz * DRIFT_POSITION);

        target.copy(shot.target)
            .addScaledVector(right, dx * DRIFT_TARGET + frame.x)
            .addScaledVector(up, dy * DRIFT_TARGET + frame.y);

        camera.position.copy(position);
        camera.up.copy(WORLD_UP);
        camera.lookAt(target);
        if(shot.roll) camera.rotateZ(shot.roll);

        if(shot.fov !== appliedFov || aspect !== appliedAspect){
            appliedFov = shot.fov;
            appliedAspect = aspect;
            camera.aspect = aspect;
            camera.fov = coverFov(shot.fov, aspect);
            camera.updateProjectionMatrix();
        }
    };

    return {
        camera,
        shot,
        motion,
        frame,
        update,
        setAspect(value){ aspect = value; },
        dispose(){
            if(onPointerMove) window.removeEventListener("pointermove", onPointerMove);
        }
    };
}
