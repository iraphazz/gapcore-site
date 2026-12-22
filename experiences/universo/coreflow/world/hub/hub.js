// CORE HUB — composição da estação
// Cada parte é um módulo independente com update(dt, t); o hub só monta e repassa.
// As âncoras expostas aqui são os pontos físicos onde os destinos se prendem (Fase 2).

import * as THREE from "three";
import { createCore } from "./core.js";
import { createWheel } from "./wheel.js";
import { createArms } from "./arms.js";
import { createCrown } from "./crown.js";
import { createDrones } from "./drones.js";

export function createHub(scene, materials, quality, display){

    const group = new THREE.Group();
    group.name = "core-hub";

    const parts = [
        createCore(materials),
        createWheel(materials, quality),
        createArms(materials),
        createCrown(materials, quality),
        createDrones(materials, quality, display)
    ];
    const [core, , arms, , drones] = parts;

    for(const part of parts) group.add(part.group);
    scene.add(group);

    return {
        group,
        anchors: {
            core: core.anchor.clone(),
            right: arms.anchors.right.clone(),
            left: arms.anchors.left.clone(),
            // interior profundo: a face traseira do núcleo, por onde se entra no AI Core (futuro)
            deep: new THREE.Vector3(0, 0, -4)
        },
        // peças dos terminais, só leitura (arms.js)
        terminals: arms.terminals,
        // tier mais baixo em execução: a estação em si não muda; só os drones distantes
        setDetail(tier){
            drones.setCount(tier.drones);
        },
        update(dt, t){
            for(const part of parts) part.update(dt, t);
        }
    };
}
