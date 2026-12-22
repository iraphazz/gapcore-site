// KIT MODULAR
// Poucas geometrias-base, muitas instâncias. Tudo o que se repete na estação (painéis,
// módulos, faixas de luz, colares de treliça) passa por aqui como InstancedMesh.

import * as THREE from "three";

const dummy = new THREE.Object3D();

// cria um InstancedMesh a partir de uma lista de transformações {position, rotation, scale}
// e, opcionalmente, uma fase por instância (aPhase) para os shaders de energia
export function instances(geometry, material, items, { phases = null } = {}){
    const geo = phases ? geometry.clone() : geometry;
    const mesh = new THREE.InstancedMesh(geo, material, items.length);
    items.forEach((item, i) => {
        dummy.position.copy(item.position);
        dummy.rotation.copy(item.rotation || new THREE.Euler());
        dummy.scale.copy(item.scale || new THREE.Vector3(1, 1, 1));
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if(phases){
        geo.setAttribute("aPhase", new THREE.InstancedBufferAttribute(Float32Array.from(items, (_, i) => phases(i)), 1));
    }
    mesh.computeBoundingSphere();
    return mesh;
}

// N posições num círculo do plano XY (roda vertical): o eixo X local de cada peça aponta
// para fora (radial), Y é tangente, Z é a espessura
export function aroundXY(count, radius, { z = 0, skip = null, jitter = null } = {}){
    const items = [];
    for(let i = 0; i < count; i++){
        if(skip && skip(i)) continue;
        const angle = (i / count) * Math.PI * 2;
        const extra = jitter ? jitter(i) : {};
        const r = radius + (extra.radius || 0);
        items.push({
            position: new THREE.Vector3(Math.cos(angle) * r, Math.sin(angle) * r, z + (extra.z || 0)),
            rotation: new THREE.Euler(0, 0, angle),
            scale: extra.scale
        });
    }
    return items;
}

// N posições num círculo do plano XZ (anel horizontal): X local radial, Y altura, Z tangente
export function aroundXZ(count, radius, { y = 0, skip = null, jitter = null } = {}){
    const items = [];
    for(let i = 0; i < count; i++){
        if(skip && skip(i)) continue;
        const angle = (i / count) * Math.PI * 2;
        const extra = jitter ? jitter(i) : {};
        const r = radius + (extra.radius || 0);
        items.push({
            position: new THREE.Vector3(Math.cos(angle) * r, y + (extra.y || 0), Math.sin(angle) * r),
            rotation: new THREE.Euler(0, -angle, 0),
            scale: extra.scale
        });
    }
    return items;
}

// tubo reto entre dois pontos (conduítes)
export function tube(from, to, radius, material, radialSegments = 10){
    const curve = new THREE.LineCurve3(from, to);
    return new THREE.Mesh(new THREE.TubeGeometry(curve, 1, radius, radialSegments, false), material);
}

// cilindro entre dois pontos (vigas, treliças)
export function beam(from, to, radius, material, radialSegments = 12){
    const direction = new THREE.Vector3().subVectors(to, from);
    const length = direction.length();
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, radialSegments, 1), material);
    mesh.position.copy(from).addScaledVector(direction, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    return mesh;
}

export const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
