// BRAÇOS — as treliças horizontais que saem da roda
// Viga principal, trilhos, colares instanciados, conduíte cyan com pacotes de dados correndo
// para fora, um módulo de junção e um TERMINAL em cada ponta. Os terminais são as âncoras
// físicas dos destinos: braço direito → AUTOMATION, braço esquerdo → CRM (Fase 2).

import * as THREE from "three";
import { COLORS } from "../../config.js";
import { instances, box, tube, beam } from "./kit.js";
import { WHEEL_RADIUS } from "./wheel.js";
import { random } from "../random.js";

const START = 5.4;            // borda do núcleo
const JOINT = 27;             // módulo de junção
const TERMINAL = 54;          // centro do terminal

function createTerminal(side, materials, rand){
    const group = new THREE.Group();
    group.position.x = side * TERMINAL;

    const body = new THREE.Mesh(box(7, 5.2, 5.6), materials.metal);
    // tampa na ponta externa: só no terminal esquerdo (CRM). O direito fica sem tampa — a boca da
    // bateria é a entrada aberta do Automation Core (world/worlds/automation-core/passage.js)
    const cap = side < 0 ? new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.2, 2.2, 12), materials.metalDark) : null;
    if(cap){
        cap.rotation.z = Math.PI / 2;
        cap.position.x = side * 4.6;
    }

    // anéis em volta do eixo do braço
    const ringGeometry = new THREE.TorusGeometry(3.6, 0.28, 10, 48);
    const rings = [-2.4, 0, 2.4].map((x) => {
        const ring = new THREE.Mesh(ringGeometry, materials.metalLight);
        ring.rotation.y = Math.PI / 2;
        ring.position.x = x;
        return ring;
    });

    // painéis e faixas de luz
    const panels = instances(box(1, 1, 1), materials.metalDark, Array.from({ length: 18 }, () => ({
        position: new THREE.Vector3((rand() - 0.5) * 6.4, (rand() < 0.5 ? -1 : 1) * (2.6 + rand() * 0.5), (rand() - 0.5) * 5),
        scale: new THREE.Vector3(0.6 + rand() * 1.4, 0.3 + rand() * 0.7, 0.6 + rand() * 1.6)
    })));
    const lights = instances(box(1, 0.12, 0.12), materials.energy({ color: COLORS.purple, intensity: 2.6, flicker: 0.25, speed: 1.1 }),
        Array.from({ length: 6 }, (_, i) => ({
            position: new THREE.Vector3((i - 2.5) * 1.1, i % 2 ? 1.6 : -1.6, 2.85),
            scale: new THREE.Vector3(0.8, 1, 1)
        })), { phases: () => rand() });

    const beacon = new THREE.Sprite(materials.halo({ color: COLORS.purple, opacity: 0.45 }));
    beacon.scale.setScalar(9);
    beacon.position.set(side * 5.8, 0, 0);

    // soquete onde o conduíte entra no terminal: anel de dados + face de contato iluminada
    const socket = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.09, 8, 40), materials.energy({ color: COLORS.cyan, intensity: 2.4, flicker: 0.2, speed: 2 }));
    socket.rotation.y = Math.PI / 2;
    socket.position.set(-side * 3.52, 0, 0.95);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 0.6, 16), materials.metalLight);
    collar.rotation.z = Math.PI / 2;
    collar.position.set(-side * 3.7, 0, 0.95);

    // faixas verticais na face voltada para a câmera (lê o volume do terminal à distância)
    const faceLights = instances(box(0.08, 1, 0.08), materials.energy({ color: COLORS.lavender, intensity: 1.8, flicker: 0.18, speed: 0.7 }),
        Array.from({ length: 9 }, (_, i) => ({
            position: new THREE.Vector3((i - 4) * 0.72, 0, 2.84),
            scale: new THREE.Vector3(1, 2.2 + (i % 3) * 0.6, 1)
        })), { phases: () => rand() });

    group.add(body, ...(cap ? [cap] : []), ...rings, panels, lights, beacon, socket, collar, faceLights);
    // corpo exposto só para leitura: a passagem do Automation Core o substitui por uma casca idêntica
    // com a boca aberta e o devolve intacto no dispose (world/worlds/automation-core.js)
    return { group, beacon, body, cap };
}

export function createArms(materials){

    const group = new THREE.Group();
    group.name = "arms";
    const rand = random(29);
    const beacons = [];
    const anchors = {};
    const terminals = {};

    for(const side of [-1, 1]){
        const s = (x) => side * x;

        group.add(
            beam(new THREE.Vector3(s(WHEEL_RADIUS), 0, 0), new THREE.Vector3(s(TERMINAL - 3.5), 0, 0), 0.8, materials.metal),
            beam(new THREE.Vector3(s(WHEEL_RADIUS + 1), 1.15, 0), new THREE.Vector3(s(TERMINAL - 3.5), 1.15, 0), 0.2, materials.metalDark, 8),
            beam(new THREE.Vector3(s(WHEEL_RADIUS + 1), -1.15, 0), new THREE.Vector3(s(TERMINAL - 3.5), -1.15, 0), 0.2, materials.metalDark, 8),
            beam(new THREE.Vector3(s(START), 0, -0.6), new THREE.Vector3(s(WHEEL_RADIUS), 0, -0.6), 0.6, materials.metal)
        );

        // conduíte cyan: do núcleo até o terminal, pacotes correndo para fora
        group.add(tube(new THREE.Vector3(s(START), 0, 0.95), new THREE.Vector3(s(TERMINAL - 3.5), 0, 0.95), 0.3,
            materials.flow({ color: COLORS.cyan, repeat: 9, speed: side > 0 ? 0.18 : -0.18, phase: side > 0 ? 0 : 0.37 })));

        // colares da treliça
        const collars = [];
        for(let x = WHEEL_RADIUS + 2.4; x < TERMINAL - 4; x += 1.7){
            if(Math.abs(x - JOINT) < 3) continue;
            collars.push({
                position: new THREE.Vector3(s(x), 0, 0),
                scale: new THREE.Vector3(1, 0.85 + rand() * 0.3, 0.85 + rand() * 0.3)
            });
        }
        group.add(instances(box(0.34, 3.0, 2.2), materials.metal, collars));

        // módulo de junção
        const joint = new THREE.Group();
        joint.position.x = s(JOINT);
        joint.add(
            new THREE.Mesh(box(3.6, 3.4, 3.2), materials.metal),
            new THREE.Mesh(box(2.2, 4.6, 2.2), materials.metalDark),
            instances(box(1, 1, 1), materials.metalLight, Array.from({ length: 8 }, () => ({
                position: new THREE.Vector3((rand() - 0.5) * 3.2, (rand() - 0.5) * 4.4, 1.6 + rand() * 0.4),
                scale: new THREE.Vector3(0.3 + rand() * 0.6, 0.2 + rand() * 0.5, 0.2 + rand() * 0.3)
            }))),
            instances(box(0.1, 1.2, 0.1), materials.energy({ color: COLORS.cyan, intensity: 2.4, flicker: 0.3, speed: 2.2 }),
                [-1.2, -0.6, 0, 0.6, 1.2].map((x) => ({ position: new THREE.Vector3(x, 0, 1.7) })), { phases: () => rand() })
        );
        group.add(joint);

        const terminal = createTerminal(side, materials, rand);
        group.add(terminal.group);
        beacons.push(terminal.beacon);
        anchors[side > 0 ? "right" : "left"] = new THREE.Vector3(s(TERMINAL), 0, 0);
        terminals[side > 0 ? "right" : "left"] = { group: terminal.group, body: terminal.body, cap: terminal.cap };
    }

    const energy = materials.shared.uEnergy;

    return {
        group,
        anchors,
        terminals,
        update(dt, t){
            beacons.forEach((beacon, i) => {
                beacon.material.opacity = 0.45 * energy.value * (0.7 + 0.3 * Math.sin(t * 0.9 + i * 2.1));
            });
        }
    };
}
