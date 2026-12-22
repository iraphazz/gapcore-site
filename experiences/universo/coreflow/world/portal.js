// PORTAL — exterior × ambientes internos pela posição da câmera
// O three.js só desenha um objeto se a camada dele está ligada na câmera, e o teste não é herdado
// (cada malha tem a sua; os filhos são percorridos sempre). A estação inteira fica na camada 0,
// como sempre; ambientes internos na 1; a passagem entre eles, nas duas. O portal troca só a
// camada da CÂMERA: nenhum objeto da estação muda, não há nada a restaurar.
// Zonas (ex.: a passagem do Automation Core) decidem a cada quadro, já com a pose final da câmera:
// true = interior, false = exterior, undefined = sem opinião (vale o estado anterior).
// Sem zona registrada: exterior. As luzes ficam nas duas camadas, uma vez: o estado de iluminação
// do three.js (usado pelos asteroides) não muda na travessia.

import * as THREE from "three";

export const EXTERIOR = 0;
export const INTERIOR = 1;
const JUMP = 4; // u num quadro: corte (movimento reduzido) — a zona reclassifica pelo volume

export function createPortal({ camera, lights }){

    lights.traverse((object) => object.layers.enable(INTERIOR));

    const zones = new Set();
    const forward = new THREE.Vector3();
    const last = new THREE.Vector3();
    let started = false;
    let interior = false;

    const apply = (next) => {
        if(next === interior) return;
        interior = next;
        camera.layers.set(next ? INTERIOR : EXTERIOR);
    };

    return {
        EXTERIOR,
        INTERIOR,
        get interior(){ return interior; },
        // registra uma zona; devolve a função que a remove
        add(zone){
            zones.add(zone);
            return () => { zones.delete(zone); };
        },
        update(){
            const position = camera.position;
            const jumped = !started || last.distanceTo(position) > JUMP;
            started = true;
            last.copy(position);
            camera.getWorldDirection(forward);
            let next = zones.size ? interior : false;
            for(const zone of zones){
                const decision = zone.frame({ position, forward, interior, jumped });
                if(decision !== undefined) next = decision;
            }
            apply(next);
        }
    };
}
