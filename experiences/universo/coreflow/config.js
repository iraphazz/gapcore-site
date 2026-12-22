// CONFIGURAÇÃO DO COREFLOW
// Valores calibrados contra o último frame real do coreflow-dimension.mp4 (1920×1080).

import * as THREE from "three";

export const FRAME = {
    image: "assets/hero/coreflow/coreflow-last-frame.jpg",
    depth: "assets/hero/coreflow/coreflow-last-frame-depth.png", // Depth Anything V2 (offline), branco = perto
    aspect: 16 / 9
};

// PONTO ZERO — pose da câmera no último frame do vídeo.
// A roda aparece achatada na vertical (302/325 px): câmera ~21,7° abaixo do plano do núcleo,
// olhando para cima, com o núcleo no centro do quadro. Unidades do mundo: raio da roda = 14,2.
const ELEVATION = THREE.MathUtils.degToRad(21.68);
const DISTANCE = 65;

export const POSE_ZERO = Object.freeze({
    position: new THREE.Vector3(0, -DISTANCE * Math.sin(ELEVATION), DISTANCE * Math.cos(ELEVATION)),
    target: new THREE.Vector3(0, 0, 0),
    fov: 40 // vertical, medido no quadro 16:9
});

// CASA — onde a câmera repousa no Core Hub depois da entrada: a pose zero avançada alguns
// metros ao longo da linha de visão (mesmo enquadramento, mais perto)
const HOME_DOLLY = 3.2;
const homeForward = POSE_ZERO.target.clone().sub(POSE_ZERO.position).normalize();

export const HOME_SHOT = Object.freeze({
    position: POSE_ZERO.position.clone().addScaledVector(homeForward, HOME_DOLLY),
    target: POSE_ZERO.target.clone(),
    fov: POSE_ZERO.fov
});

// disparidade do mapa (0 longe … 1 perto) → distância à câmera do ponto zero.
// Linear em profundidade inversa: núcleo (0,56) a 65 u, borda frontal do disco (0,99) a ~35 u;
// o espaço ao fundo satura em `far`.
export const DEPTH = Object.freeze({ a: -0.0018, b: 0.03067, far: 500 });

// paleta: roxo = energia/identidade GapCore, cyan = dados e sistemas ativos
export const COLORS = Object.freeze({
    background: 0x000000,
    fog: 0x040208,
    purple: 0x9d4edd,
    violet: 0x7b2cbf,
    lavender: 0xdcc2ff,
    cyan: 0x45e3ff,
    ice: 0xc8f7ff,
    white: 0xffffff,
    metal: 0x3a3842,
    metalDark: 0x17161c,
    rock: 0x2a2530
});
