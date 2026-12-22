// NÚCLEO — o coração do Core Hub
// Carcaça escura de frente para a câmera, íris cyan (shader), anéis tracejados girando em
// sentidos opostos e um pulso que se expande periodicamente, como uma batida.

import * as THREE from "three";
import { COLORS } from "../../config.js";
import { instances, aroundXY, box } from "./kit.js";
import { random } from "../random.js";

const FACE_Z = 1.7;          // face frontal da carcaça
const PULSE_PERIOD = 6.5;    // s entre batidas
const PULSE_DURATION = 3.4;  // s de expansão

export function createCore(materials){

    const group = new THREE.Group();
    group.name = "core";
    const rand = random(5);

    // carcaça: cilindro deitado (eixo Z), com aros metálicos
    const housing = new THREE.Mesh(new THREE.CylinderGeometry(5.0, 5.4, 3.4, 64, 1), materials.metalDark);
    housing.rotation.x = Math.PI / 2;
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(5.05, 0.34, 14, 96), materials.metal);
    bezel.position.z = FACE_Z;
    const innerBezel = new THREE.Mesh(new THREE.TorusGeometry(3.05, 0.16, 10, 96), materials.metalLight);
    innerBezel.position.z = FACE_Z + 0.05;
    const backPlate = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 1.2, 48, 1), materials.metal);
    backPlate.rotation.x = Math.PI / 2;
    backPlate.position.z = -2.2;

    // íris
    const iris = new THREE.Mesh(new THREE.CircleGeometry(2.85, 96), materials.iris({ radius: 2.85 }));
    iris.position.z = FACE_Z + 0.02;

    // anéis tracejados (aditivos) — dados girando em volta da íris
    const dashA = new THREE.Mesh(
        new THREE.RingGeometry(3.25, 3.55, 160, 1),
        materials.dashRing({ color: COLORS.ice, inner: 3.25, outer: 3.55, segments: 64, duty: 0.55, spin: 0.012, intensity: 1.6 })
    );
    const dashB = new THREE.Mesh(
        new THREE.RingGeometry(3.85, 4.2, 160, 1),
        materials.dashRing({ color: COLORS.purple, inner: 3.85, outer: 4.2, segments: 24, duty: 0.72, spin: -0.008, intensity: 2.2 })
    );
    const dashC = new THREE.Mesh(
        new THREE.RingGeometry(4.45, 4.58, 160, 1),
        materials.dashRing({ color: COLORS.cyan, inner: 4.45, outer: 4.58, segments: 120, duty: 0.35, spin: 0.004, intensity: 1.4 })
    );
    for(const ring of [dashA, dashB, dashC]) ring.position.z = FACE_Z + 0.04;

    // parafusos/módulos na borda da carcaça (instanciados)
    const studs = instances(box(0.55, 0.9, 0.5), materials.metalLight,
        aroundXY(28, 5.45, { z: FACE_Z - 0.2, jitter: () => ({ scale: new THREE.Vector3(1, 0.6 + rand() * 0.8, 1) }) }));

    // pulso: anel fino que se expande e apaga
    const pulseMaterial = materials.glowRing({ color: COLORS.cyan, radius: 1, width: 0.03, intensity: 0 });
    const pulse = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.2, 128, 1), pulseMaterial);
    pulse.position.z = FACE_Z + 0.06;

    // halo (bloom falso) e brilho de borda da íris
    const halo = new THREE.Sprite(materials.halo({ color: COLORS.cyan, opacity: 0.32 }));
    halo.scale.setScalar(15);
    halo.position.z = FACE_Z + 0.3;
    const irisGlow = new THREE.Mesh(
        new THREE.RingGeometry(1.8, 4.2, 128, 1),
        materials.glowRing({ color: COLORS.cyan, radius: 2.6, width: 0.55, intensity: 0.35 })
    );
    irisGlow.position.z = FACE_Z + 0.08;

    // escotilha traseira selada: a entrada futura do AI Core (só sinalização, mundo não construído)
    const BACK_Z = -2.85;
    const hatch = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.14, 10, 80), materials.metalLight);
    hatch.position.z = BACK_Z;
    const seal = new THREE.Mesh(
        new THREE.RingGeometry(1.5, 2.2, 128, 1),
        materials.dashRing({ color: COLORS.purple, inner: 1.5, outer: 2.2, segments: 12, duty: 0.8, spin: -0.006, intensity: 1.4 })
    );
    seal.position.z = BACK_Z - 0.02;
    seal.rotation.y = Math.PI; // face voltada para trás
    const sealGlow = new THREE.Mesh(
        new THREE.RingGeometry(0.5, 3.4, 96, 1),
        materials.glowRing({ color: COLORS.violet, radius: 1.85, width: 0.7, intensity: 0.28 })
    );
    sealGlow.position.z = BACK_Z - 0.04;
    sealGlow.rotation.y = Math.PI;

    group.add(housing, bezel, innerBezel, backPlate, iris, dashA, dashB, dashC, studs, pulse, halo, irisGlow, hatch, seal, sealGlow);

    const energy = materials.shared.uEnergy;

    return {
        group,
        anchor: new THREE.Vector3(0, 0, FACE_Z),
        update(dt, t){
            const beat = 0.85 + 0.15 * Math.sin(t * 1.3);
            halo.material.opacity = 0.32 * beat * energy.value;

            // batida: expansão com desaceleração; some ao chegar na roda
            const phase = (t % PULSE_PERIOD) / PULSE_DURATION;
            if(phase <= 1){
                const eased = 1 - Math.pow(1 - phase, 3);
                pulse.visible = true;
                pulse.scale.setScalar(3 + eased * 10.5);
                pulseMaterial.uniforms.uIntensity.value = 0.22 * (1 - phase) * (1 - phase);
            }else{
                pulse.visible = false;
            }
        }
    };
}
