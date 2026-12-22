// RODA — o anel vertical em volta do núcleo
// Banda de módulos metálicos instanciados com faixas de luz lavanda nas duas faces, aros finos,
// a cruz de conduítes cyan (dados) e raios diagonais com descargas elétricas.
// Gira muito devagar em torno do próprio eixo.

import * as THREE from "three";
import { COLORS } from "../../config.js";
import { instances, aroundXY, box, tube, beam } from "./kit.js";
import { random } from "../random.js";

export const WHEEL_RADIUS = 14.2;

export function createWheel(materials, quality){

    const group = new THREE.Group();
    group.name = "wheel";
    const rotor = new THREE.Group(); // parte que gira
    group.add(rotor);

    const rand = random(17);
    const N = quality.wheelModules;
    const R = WHEEL_RADIUS;
    const segment = (2 * Math.PI * R) / N;

    // banda estrutural
    const modules = instances(box(1.7, segment * 0.94, 2.6), materials.metal, aroundXY(N, R));
    const greebles = instances(box(1, 1, 1), materials.metalDark, aroundXY(N * 2, R, {
        // fora da faixa central de luz: só nas bordas interna/externa da banda
        jitter: (i) => ({
            radius: (rand() < 0.5 ? -1 : 1) * (0.62 + rand() * 0.3),
            z: (i % 2 ? 1 : -1) * (1.35 + rand() * 0.25),
            scale: new THREE.Vector3(0.3 + rand() * 0.5, segment * (0.25 + rand() * 0.4), 0.2 + rand() * 0.3)
        })
    }));

    // faixas de luz: núcleo claro + borda roxa, nas duas faces; algumas apagadas (descontinuidade)
    // faixa central quase contínua (segmentos longos, juntas estreitas) + filetes roxos com falhas
    const lightItems = (z) => aroundXY(N * 2, R + 0.05, { z, skip: () => rand() < 0.06 });
    const phase = () => rand();
    const coreStripMaterial = materials.energy({ color: COLORS.lavender, intensity: 2.2, flicker: 0.1, speed: 0.9 });
    const rimStripMaterial = materials.energy({ color: COLORS.purple, intensity: 1.8, flicker: 0.2, speed: 1.4 });
    const front = 1.32;
    const strips = [
        instances(box(0.3, segment * 0.46, 0.06), coreStripMaterial, lightItems(front), { phases: phase }),
        instances(box(0.3, segment * 0.46, 0.06), coreStripMaterial, lightItems(-front), { phases: phase }),
        instances(box(0.07, segment * 0.3, 0.06), rimStripMaterial, aroundXY(N * 2, R + 0.6, { z: front, skip: () => rand() < 0.4 }), { phases: phase }),
        instances(box(0.07, segment * 0.3, 0.06), rimStripMaterial, aroundXY(N * 2, R - 0.56, { z: front, skip: () => rand() < 0.4 }), { phases: phase })
    ];

    // brilho da banda (bloom falso) nas duas faces
    const glowMaterial = materials.glowRing({ color: COLORS.purple, radius: R, width: 0.9, intensity: 0.32 });
    const glowFront = new THREE.Mesh(new THREE.RingGeometry(R - 4, R + 4, 192, 1), glowMaterial);
    glowFront.position.z = front + 0.1;
    const glowBack = glowFront.clone();
    glowBack.position.z = -front - 0.1;

    // aros finos
    const outerRim = new THREE.Mesh(new THREE.TorusGeometry(R + 1.05, 0.12, 8, 200), materials.metalLight);
    const innerRim = new THREE.Mesh(new THREE.TorusGeometry(R - 1.0, 0.1, 8, 200), materials.metalLight);

    rotor.add(modules, greebles, ...strips, glowFront, glowBack, outerRim, innerRim);

    // raios diagonais: escoras escuras + descargas
    const CORE_R = 5.4;
    for(let k = 0; k < 4; k++){
        const angle = Math.PI / 4 + (k * Math.PI) / 2;
        const dir = new THREE.Vector3(Math.cos(angle), Math.sin(angle), 0);
        const from = dir.clone().multiplyScalar(CORE_R);
        const to = dir.clone().multiplyScalar(R - 1.1);
        rotor.add(beam(from, to, 0.11, materials.metalDark, 6));

        const points = 24;
        const positions = new Float32Array(points * 3);
        const ts = new Float32Array(points);
        for(let i = 0; i < points; i++){
            const t = i / (points - 1);
            const p = from.clone().lerp(to, t);
            positions.set([p.x, p.y, p.z + 0.25], i * 3);
            ts[i] = t;
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute("aT", new THREE.BufferAttribute(ts, 1));
        const perpendicular = new THREE.Vector3(-dir.y, dir.x, 0);
        rotor.add(new THREE.Line(geometry, materials.lightning({ color: COLORS.lavender, perpendicular, amplitude: 0.55, seed: k * 13.1 })));
    }

    // cruz de conduítes cyan (fixa, não gira): para cima/baixo dentro da roda;
    // os braços horizontais continuam em arms.js
    const conduit = (from, to, repeat, offset) => tube(from, to, 0.34,
        materials.flow({ color: COLORS.cyan, repeat, speed: 0.22, phase: offset }));
    const z = 0.95;
    group.add(
        conduit(new THREE.Vector3(0, CORE_R, z), new THREE.Vector3(0, R + 1.4, z), 3, 0),
        conduit(new THREE.Vector3(0, -CORE_R, z), new THREE.Vector3(0, -R - 1.4, z), 3, 0.5),
        beam(new THREE.Vector3(0, CORE_R, 0), new THREE.Vector3(0, R, 0), 0.75, materials.metal),
        beam(new THREE.Vector3(0, -CORE_R, 0), new THREE.Vector3(0, -R, 0), 0.75, materials.metal)
    );

    return {
        group,
        update(dt){
            rotor.rotation.z += dt * 0.012;
        }
    };
}
