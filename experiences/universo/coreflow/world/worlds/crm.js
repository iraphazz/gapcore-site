// CRM — mundo do destino 03 (terminal do braço esquerdo)
// Contrato (ver navigation.js): prepare(context) uma vez → mundo.
//   prepare → um estado do CRM (crm/state.js: dados e motion) e duas superfícies que o leem:
//             o holograma na face do terminal existente (crm/holo.js + crm/dashboard.js, Canvas
//             2D), em standby, e a projeção Full HD (crm/projection.js, HTML), fechada.
//   o holograma acende e apaga sozinho pela proximidade da câmera (com histerese); um clique na
//   face (fora dos cards) expande a projeção, que volta ao holograma pelo X, Esc ou numa viagem.
//   Nada de vídeo: tudo é desenhado e animado por código.
// Não dispara "coreflow:world-ready": a interface do HUD não tem o que ligar aqui.
// dispose: projeção e holograma removidos, recursos liberados.

import { createCrmState } from "./crm/state.js";
import { createCrmHolo } from "./crm/holo.js";
import { createCrmProjection } from "./crm/projection.js";

export const id = "crm";

export function prepare({ terminals, camera, renderer, scene, reducedMotion }){
    if(!terminals || !terminals.left) return null;
    const state = createCrmState({ reducedMotion });
    let projection = null;
    const holo = createCrmHolo({
        terminal: terminals.left.group,
        camera,
        renderer,
        scene,
        state,
        reducedMotion,
        onExpand: () => projection && projection.open(),
        onTick: () => projection && projection.frame()
    });
    projection = createCrmProjection({ state, holo, reducedMotion });
    return {
        crmHolo: holo,
        crmState: state,
        crmProjection: projection,
        dispose(){
            projection.dispose();
            holo.dispose();
        }
    };
}
