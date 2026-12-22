// METAIS DE REFERÊNCIA (PBR) — só para comparação (?metal=pbr ou ?calibrate&metal-compare)
// Cópia fiel dos metais originais (MeshStandardMaterial + mapa de ambiente PMREM), usando as
// MESMAS texturas de painel da produção. Carregado sob demanda; nunca entra no fluxo normal.

import * as THREE from "three";
import { COLORS } from "../config.js";

// ambiente para reflexos do metal: escuro, com painéis roxos e cyan e um recorte frio
function createEnvironmentMap(renderer){
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x010103);

    const panel = (color, intensity, w, h, position) => {
        const mesh = new THREE.Mesh(
            new THREE.PlaneGeometry(w, h),
            new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide })
        );
        mesh.position.copy(position);
        mesh.lookAt(0, 0, 0);
        scene.add(mesh);
    };

    panel(0xc9d2e6, 1.1, 8, 5, new THREE.Vector3(-6, 10, 8));
    panel(0x8f97ad, 0.5, 18, 3, new THREE.Vector3(0, -9, 6));
    panel(COLORS.purple, 0.7, 12, 2, new THREE.Vector3(0, 9, -7));
    panel(COLORS.violet, 0.18, 6, 6, new THREE.Vector3(-10, 4, -10));
    panel(COLORS.cyan, 0.5, 2, 8, new THREE.Vector3(10, -1, 4));

    const pmrem = new THREE.PMREMGenerator(renderer);
    const texture = pmrem.fromScene(scene, 0.04).texture;
    pmrem.dispose();
    scene.traverse((object) => {
        if(object.isMesh){
            object.geometry.dispose();
            object.material.dispose();
        }
    });
    return texture;
}

export function createReferenceMetals(renderer, materials){

    const { panels, panelsDark } = materials.textures;
    const envMap = createEnvironmentMap(renderer);
    const energy = materials.shared.uEnergy;

    const metal = new THREE.MeshStandardMaterial({
        color: COLORS.metal, metalness: 0.62, roughness: 0.46, envMap, envMapIntensity: 1.0,
        map: panels.albedo, emissiveMap: panels.emissive, emissive: 0xffffff, emissiveIntensity: 0.9
    });
    const metalDark = new THREE.MeshStandardMaterial({
        color: COLORS.metalDark, metalness: 0.6, roughness: 0.6, envMap, envMapIntensity: 0.7,
        map: panelsDark.albedo, emissiveMap: panelsDark.emissive, emissive: 0xffffff, emissiveIntensity: 0.6
    });
    const metalLight = new THREE.MeshStandardMaterial({
        color: 0x6a6478, metalness: 0.92, roughness: 0.28, envMap, envMapIntensity: 1.2
    });
    const panelLights = [[metal, 0.9], [metalDark, 0.6]];

    return {
        envMap,
        metal,
        metalDark,
        metalLight,
        update(){
            for(const [material, base] of panelLights) material.emissiveIntensity = base * energy.value;
        }
    };
}
