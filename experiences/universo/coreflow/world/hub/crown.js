// COROA — o grande anel horizontal acima do núcleo (o disco visto por baixo no frame)
// Módulos instanciados de alturas variadas, maquinário no topo, duas fileiras de faixas
// roxas na face de baixo (a que a câmera vê) e uma faixa contínua na borda externa.
// Uma espinha central sobe do topo da roda até um cubo suspenso, ligado ao anel por
// quatro tirantes. Gira muito devagar em torno do eixo vertical.

import * as THREE from "three";
import { COLORS } from "../../config.js";
import { instances, aroundXZ, box, beam, tube } from "./kit.js";
import { WHEEL_RADIUS } from "./wheel.js";
import { random } from "../random.js";

// calibrado contra o frame (ver config.js / ?calibrate)
export const CROWN = { radius: 28, y: 5, z: -2 };

export function createCrown(materials, quality){

    const group = new THREE.Group();
    group.name = "crown";
    group.position.set(0, CROWN.y, CROWN.z);
    const rotor = new THREE.Group();
    group.add(rotor);

    const rand = random(41);
    const N = quality.ringModules;
    const R = CROWN.radius;
    const segment = (2 * Math.PI * R) / N;

    // corpo: módulos com variação de altura/profundidade (silhueta irregular de estrutura industrial)
    const body = instances(box(4.4, 2.2, segment * 0.96), materials.metal, aroundXZ(N, R, {
        jitter: () => ({ scale: new THREE.Vector3(0.85 + rand() * 0.3, 0.8 + rand() * 0.6, 1) })
    }));
    const machinery = instances(box(1, 1, 1), materials.metalDark, aroundXZ(Math.round(N * 1.6), R, {
        jitter: () => ({
            radius: (rand() - 0.5) * 3.6,
            y: 1.2 + rand() * 0.8,
            scale: new THREE.Vector3(0.4 + rand() * 1.4, 0.4 + Math.pow(rand(), 2) * 2.6, segment * (0.3 + rand() * 0.6))
        })
    }));
    const inner = new THREE.Mesh(new THREE.TorusGeometry(R - 2.3, 0.3, 10, 240), materials.metalLight);
    inner.rotation.x = Math.PI / 2;
    const outer = new THREE.Mesh(new THREE.TorusGeometry(R + 2.3, 0.22, 10, 240), materials.metalLight);
    outer.rotation.x = Math.PI / 2;

    // luz: fileiras na face inferior + borda externa
    const phase = () => rand();
    const under = materials.energy({ color: COLORS.lavender, intensity: 2.4, flicker: 0.14, speed: 0.8 });
    const rim = materials.energy({ color: COLORS.purple, intensity: 2.0, flicker: 0.22, speed: 1.3 });
    // faixas finas e densas, com falhas — luz de serviço, não painéis
    const lights = [
        instances(box(0.22, 0.06, segment * 0.62), under, aroundXZ(N * 2, R - 1.3, { y: -1.16, skip: () => rand() < 0.35 }), { phases: phase }),
        instances(box(0.22, 0.06, segment * 0.62), under, aroundXZ(N * 2, R + 1.3, { y: -1.16, skip: () => rand() < 0.35 }), { phases: phase }),
        instances(box(0.06, 0.18, segment * 0.85), rim, aroundXZ(N, R + 2.25, { y: -0.5, skip: () => rand() < 0.12 }), { phases: phase })
    ];

    // bloom falso sob o anel (plano horizontal)
    const glow = new THREE.Mesh(
        new THREE.RingGeometry(R - 5, R + 5, 240, 1),
        materials.glowRing({ color: COLORS.purple, radius: R, width: 1.3, intensity: 0.12 })
    );
    glow.rotation.x = Math.PI / 2;
    glow.position.y = -1.25;

    rotor.add(body, machinery, inner, outer, ...lights, glow);

    // espinha e cubo suspenso (no referencial do mundo, não gira)
    const hubY = 22 - CROWN.y;
    const spine = beam(new THREE.Vector3(0, WHEEL_RADIUS + 1 - CROWN.y, -CROWN.z), new THREE.Vector3(0, hubY, -CROWN.z), 1.1, materials.metal);
    const spineConduit = tube(new THREE.Vector3(0, WHEEL_RADIUS + 1.4 - CROWN.y, 0.95 - CROWN.z), new THREE.Vector3(0, hubY - 1.6, 0.95 - CROWN.z), 0.3,
        materials.flow({ color: COLORS.cyan, repeat: 2, speed: 0.25, phase: 0.2 }));
    const hub = new THREE.Group();
    hub.position.set(0, hubY, -CROWN.z);
    hub.add(
        new THREE.Mesh(new THREE.CylinderGeometry(4.2, 5.2, 3.2, 16), materials.metal),
        new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 6, 12), materials.metalDark)
    );
    const hubLights = instances(box(0.9, 0.12, 0.12), materials.energy({ color: COLORS.purple, intensity: 2.2, flicker: 0.2 }),
        Array.from({ length: 12 }, (_, i) => {
            const a = (i / 12) * Math.PI * 2;
            return { position: new THREE.Vector3(Math.cos(a) * 4.75, -1.3, Math.sin(a) * 4.75), rotation: new THREE.Euler(0, -a + Math.PI / 2, 0) };
        }), { phases: phase });
    hub.add(hubLights);

    // tirantes do cubo até o anel
    const tethers = [];
    for(let k = 0; k < 4; k++){
        const a = Math.PI / 4 + (k * Math.PI) / 2;
        tethers.push(beam(new THREE.Vector3(0, hubY - 1, -CROWN.z), new THREE.Vector3(Math.cos(a) * (R - 2.2), 0.8, Math.sin(a) * (R - 2.2)), 0.32, materials.metalDark, 8));
    }

    group.add(spine, spineConduit, hub, ...tethers);

    return {
        group,
        update(dt){
            rotor.rotation.y += dt * 0.006;
        }
    };
}
