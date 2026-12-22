// ILUMINAÇÃO
// Controle total, pouco custo: a "luz" visível da estação são os materiais emissivos.
// Luzes reais só para dar forma ao metal: ambiente muito baixo, uma chave fria, um recorte roxo
// por trás e a luz do núcleo (pulsando junto com a íris). Sem sombras em tempo real.

import * as THREE from "three";
import { COLORS } from "../config.js";

export function createLighting(scene, materials){

    const group = new THREE.Group();
    group.name = "lighting";

    const ambient = new THREE.AmbientLight(0x1d1a26, 0.5);

    const key = new THREE.DirectionalLight(0xd4dcf0, 1.7);
    key.position.set(-45, 55, 60);

    // recorte neutro por trás/acima: separa silhuetas sem tingir faces (roxo é só emissivo)
    const rim = new THREE.DirectionalLight(0xa9b2d6, 0.7);
    rim.position.set(10, 40, -80);

    const under = new THREE.DirectionalLight(0x5b5470, 0.6);
    under.position.set(0, -60, 20);

    // luz do núcleo com alcance limitado: banha a roda, não tinge a estação inteira
    const core = new THREE.PointLight(0xb48cff, 180, 24, 2);
    core.position.set(0, 0, 3.5);

    const data = new THREE.PointLight(COLORS.cyan, 60, 16, 2);
    data.position.set(0, 0, 6);

    group.add(ambient, key, rim, under, core, data);
    scene.add(group);

    // os metais (shader próprio) leem estas mesmas luzes por uniforms compartilhados
    const syncMetals = materials.bindLights({ ambient, key, rim, under, core, data });
    const energy = materials.shared.uEnergy;

    return {
        group,
        update(dt, t){
            const pulse = 0.85 + 0.15 * Math.sin(t * 1.3);
            core.intensity = 180 * pulse * energy.value;
            data.intensity = 60 * (0.9 + 0.1 * Math.sin(t * 2.1 + 1)) * energy.value;
            syncMetals();
        }
    };
}
