// ENTRADA — imagem → profundidade → 3D → exploração
// O coreflow-dimension.mp4 termina com a câmera ainda avançando (~9,6% de zoom por segundo nos
// últimos quadros). A cena 3D CONTINUA esse movimento desde o primeiro quadro, sem espera:
// 1. Ponto zero → embalo: a câmera parte da pose do último frame com a mesma velocidade do vídeo
//    e desacelera suavemente até a casa (mesmo enquadramento, mais perto). O mapa de
//    profundidade da placa dá paralaxe real enquanto ela ainda cobre a estação.
// 2. Conversão (já no começo do embalo): uma varredura nasce no núcleo e converte a placa na
//    estação 3D, enquanto a energia sobe (o sistema "liga"); depois o fundo espacial.
// 3. Exploração: drift e parallax completos; a placa é descartada da memória; HUD.
// Movimento reduzido: sem avanço nem varredura — troca suave curta, câmera parada, sem espera.

import { HOME_SHOT, POSE_ZERO } from "./config.js";

// velocidade da câmera no fim do vídeo (u/s): zoom medido nos últimos quadros × distância do núcleo
const VIDEO_END_SPEED = 0.096 * POSE_ZERO.position.distanceTo(POSE_ZERO.target);
const SETTLE = 4; // s até pousar na casa

// desaceleração exponencial que começa exatamente na velocidade do vídeo:
// f(p) = (1 − e^(−k·p)) / (1 − e^(−k)), com f'(0)·distância/SETTLE = VIDEO_END_SPEED
function arrivalEase(distance){
    const target = (VIDEO_END_SPEED * SETTLE) / distance;
    let k = target;
    for(let i = 0; i < 20; i++) k = target * (1 - Math.exp(-k));
    const norm = 1 - Math.exp(-k);
    return (p) => (1 - Math.exp(-k * p)) / norm;
}

export function runIntro({ rig, plate, materials, reducedMotion, onComplete }){

    const gsap = window.gsap;
    const energy = materials.shared.uEnergy;
    const finish = () => {
        plate.dispose();
        if(onComplete) onComplete();
    };

    if(reducedMotion){
        return gsap.timeline({ onComplete: finish })
            .to(plate.uniforms.uOpacity, { value: 0, duration: 1.2, ease: "power1.inOut" }, 0)
            .to(energy, { value: 1, duration: 1.2, ease: "power1.inOut" }, 0);
    }

    // avanço ao longo da linha de visão do ponto zero até a casa (sem mudar o enquadramento)
    const end = HOME_SHOT.position;
    const ease = arrivalEase(rig.shot.position.distanceTo(end));

    return gsap.timeline({ onComplete: finish })
        // embalo do vídeo → pouso na casa; a respiração entra por baixo
        .to(rig.shot.position, { x: end.x, y: end.y, z: end.z, duration: SETTLE, ease }, 0)
        .to(rig.motion, { drift: 0.4, parallax: 0.3, duration: 2.5, ease: "sine.inOut" }, 0)
        // conversão: a estação, do núcleo para fora (u do mundo); depois o fundo espacial
        .to(plate.uniforms.uReveal, { value: 70, duration: 2.8, ease: "power1.inOut" }, 0.25)
        .to(energy, { value: 1, duration: 2.8, ease: "power2.out" }, 0.5)
        .to(plate.uniforms.uBackdrop, { value: 1, duration: 2.4, ease: "sine.inOut" }, 0.9)
        // exploração
        .to(rig.motion, { drift: 1, parallax: 1, duration: 2.5, ease: "sine.inOut" }, 3.2);
}
