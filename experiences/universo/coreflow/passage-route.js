// ROTA DA PASSAGEM — viagens que envolvem um destino-filho (hoje: Automation Core)
// O filho declara `parent` e `passage.points` (da pose do pai até a dele, sem as duas). A rota
// segue esses pontos a partir de onde a câmera está: entrada e saída completas, redirecionamento
// no meio do túnel e link direto vindo de qualquer lugar.
// Devolve null quando a viagem não envolve a passagem: a navegação usa a rota de sempre.
// Entrada (`passage.gate`): numa ida ao filho cujo caminho restante passa pelo ponto de entrada,
// `gate` traz a rota partida nele — `approach` até a parada diante da boca (`shot`) e `via`
// dali até o filho. A navegação para ali (com voo) ou segue pela rota inteira (movimento reduzido).

import * as THREE from "three";

const ON_PATH = 3; // u: mais perto que isto do caminho = a câmera está na passagem

const segment = new THREE.Line3();
const closest = new THREE.Vector3();

// segmento do caminho mais próximo da posição (índice do segmento e distância até ele)
function locate(path, position){
    let index = 0;
    let distance = Infinity;
    for(let i = 0; i < path.length - 1; i++){
        segment.set(path[i], path[i + 1]).closestPointToPoint(position, true, closest);
        const d = closest.distanceTo(position);
        if(d < distance){
            distance = d;
            index = i;
        }
    }
    return { index, distance };
}

export function passageRoute({ byId, from, current, to, midFlight, position, route }){

    const child = [to, from, current].find((destination) => destination && destination.passage);
    if(!child) return null;

    const parent = byId.get(child.parent);
    const points = child.passage.points;
    // caminho completo: pose do pai → pontos → pose do filho; segmento i liga path[i] a path[i + 1]
    const { index, distance } = locate([parent.shot.position, ...points, child.shot.position], position);
    const onPath = distance < ON_PATH;

    if(to === child){
        // já na passagem: segue em frente; fora dela: rota normal até o pai e então a passagem
        const via = onPath ? points.slice(index) : [...route(from, parent, midFlight), parent.shot.position, ...points];
        const spec = child.passage.gate;
        const entry = spec ? via.indexOf(points[spec.point]) : -1;
        const gate = entry < 0 ? null : {
            approach: via.slice(0, entry),
            via: via.slice(entry + 1),
            shot: { position: points[spec.point], target: spec.target, fov: spec.fov },
            options: spec.approach,
            hold: spec.hold
        };
        return { via, options: child.passage.enter, gate };
    }

    // saindo (ou redirecionado a partir da passagem): volta pelos pontos já percorridos
    if(!onPath) return null;
    const out = points.slice(0, index).reverse();
    const via = to === parent ? out : [...out, parent.shot.position, ...route(parent, to, false)];
    return { via, options: child.passage.exit };
}
