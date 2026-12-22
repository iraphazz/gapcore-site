// AUTOMATION CORE — destino-filho do Automation (fase A1: passagem e câmara provisória)
// prepare → monta a passagem (automation-core/passage.js) e registra a zona no portal. A navegação
//           prepara este mundo depois da chegada ao Automation (ou na hora, num link direto), e a
//           viagem só começa com ele pronto. Monta também os painéis holográficos da câmara
//           (automation-core/holo-panels.js: WhatsApp, IA, Central, CRM) e o ambiente iluminado da
//           câmara (automation-core/room.js: faixas de luz, piso polido, luz dos hologramas), dentro
//           do grupo interior.
// A boca da bateria é aberta e fixa (sem tampa): a parada diante dela e a espera são da navegação
// (`passage.gate` em destinations.js); a passagem só decide, quadro a quadro, a camada da câmera.
// enter → "coreflow:world-ready" (o HUD liga a seleção dos painéis)
// leave → painel em foco volta à origem enquanto a câmera parte
// update/lateUpdate → painéis (pacotes do fluxo; foco preso à pose final da câmera)
// dispose: painéis removidos, corpo original de volta e zona removida.

import { createDestinations } from "../../destinations.js";
import { createPassage } from "./automation-core/passage.js";
import { createHoloPanels } from "./automation-core/holo-panels.js";
import { createRoom } from "./automation-core/room.js";
import { HOLO_CONTENT } from "./automation-core/holo-content.js";

export const id = "automation-core";

export function prepare({ scene, materials, anchors, terminals, portal, camera, renderer, reducedMotion }){

    const destination = createDestinations(anchors).find((d) => d.id === id);
    const passage = createPassage({
        scene,
        materials,
        terminal: terminals.right,
        points: destination.passage.points,
        shot: destination.shot
    });
    const removeZone = portal.add(passage.zone);
    const holo = createHoloPanels({
        parent: passage.interior,
        content: HOLO_CONTENT,
        shot: destination.shot,
        materials,
        camera,
        renderer,
        scene,
        reducedMotion
    });
    const room = createRoom({
        parent: passage.interior,
        shot: destination.shot,
        materials,
        holo,
        camera,
        renderer,
        scene,
        reducedMotion
    });

    const world = {
        passage,
        holo,
        enter(){
            window.dispatchEvent(new CustomEvent("coreflow:world-ready", { detail: { id, world } }));
        },
        leave(){
            holo.leave();
        },
        update(dt, t){
            holo.update(dt, t);
            room.update();
        },
        lateUpdate(){
            holo.lateUpdate();
        },
        dispose(){
            room.dispose();
            holo.dispose();
            removeZone();
            passage.dispose();
        }
    };
    return world;
}
