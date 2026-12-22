// DESTINOS — dados, não código
// Cada destino declara onde fica (anchor), como se chega (via: pontos de passagem da viagem)
// e o enquadramento de chegada (shot). Criar um mundo novo = preencher `world` com um import
// dinâmico de world/worlds/<id>.js; navegação, câmera e HUD não mudam.
//
//   01 CORE HUB   → o núcleo, coração da estação (casa)
//   02 AUTOMATION → terminal do braço direito
//   03 CRM        → terminal do braço esquerdo
//   04 AI CORE    → interior profundo, atrás do núcleo (destino futuro)
//   AUTOMATION CORE → destino-filho do Automation (sem marcador): entra-se pela boca aberta na
//                     ponta do terminal, atravessando os três anéis (rota em passage-route.js)

import * as THREE from "three";
import { HOME_SHOT } from "./config.js";

const v = (x, y, z) => new THREE.Vector3(x, y, z);

export function createDestinations(anchors){

    // pontos relativos ao terminal do braço direito (centro do corpo da bateria, em anchors.right)
    const r = (x, y, z) => anchors.right.clone().add(v(x, y, z));

    return [
        {
            id: "core-hub",
            index: "01",
            label: "CORE HUB",
            status: "SYSTEM ONLINE",
            anchor: anchors.core,
            shot: { position: HOME_SHOT.position.clone(), target: HOME_SHOT.target.clone(), fov: HOME_SHOT.fov },
            via: [],
            world: null // o próprio hub
        },
        {
            id: "automation",
            index: "02",
            label: "AUTOMATION",
            status: "STANDBY",
            anchor: anchors.right,
            // desce pela direita, passa rente ao módulo de junção e segue o braço até o terminal
            shot: { position: v(40, -4.5, 15), target: anchors.right.clone(), fov: 40 },
            via: [v(10, -14, 42), v(22, -5, 12)],
            // pedido pelo marcador: chegou, a bancada montou ("coreflow:world-ready") e, depois de
            // `pause` s, a viagem segue sozinha para dentro da bateria (entrada do Automation Core).
            // Voltar ao Automation por outro caminho (navegador, saída do Core) não segue.
            follow: { to: "automation-core", pause: 2 },
            world: () => import("./world/worlds/automation.js")
        },
        {
            id: "crm",
            index: "03",
            label: "CRM",
            status: "STANDBY",
            anchor: anchors.left,
            shot: { position: v(-40, -4.5, 15), target: anchors.left.clone(), fov: 40 },
            via: [v(-10, -14, 42), v(-22, -5, 12)],
            world: () => import("./world/worlds/crm.js")
        },
        {
            id: "ai-core",
            index: "04",
            label: "AI CORE",
            status: "LOCKED",
            // o ponto do marcador fica na área escura da roda, fora da íris (legível);
            // a viagem mira o interior real, atrás do núcleo
            anchor: anchors.deep.clone().add(v(6.5, -6.5, 0)),
            // contorna a roda pela direita, passa rente sob o braço e abre por trás do núcleo
            // até ficar de frente para a face traseira dele
            shot: { position: v(4, -2.5, -22), target: anchors.deep.clone(), fov: 42 },
            via: [v(20, -10, 30), v(24, -4.5, 3), v(24, -4, -16)],
            world: () => import("./world/worlds/ai-core.js")
        },
        {
            id: "automation-core",
            index: "02",
            label: "AUTOMATION CORE",
            status: "ONLINE",
            hidden: true,
            parent: "automation",
            anchor: r(-8, -17, -24),
            shot: { position: r(-8, -16.2, -17.5), target: r(-8, -17, -26), fov: 50 },
            // a rota sai da passagem (passage-route.js); `via` fica vazio
            via: [],
            passage: {
                // da pose do Automation até a câmara: contorna a ponta externa, para no eixo da
                // boca aberta (entrada), atravessa os anéis (x = 2,4 / 0 / −2,4), cruza a membrana
                // (x = −2,45) e desce pela rampa. Os pontos do eixo são colineares: a curva é reta
                // dentro do furo.
                points: [
                    r(6, -3.5, 11), r(14, -0.5, 3.5), r(10.5, 0, 0), r(8, 0, 0), r(5, 0, 0),
                    r(2.4, 0, 0), r(0, 0, 0), r(-1.2, 0, 0), r(-3.7, 0, 0),
                    r(-5.4, -1, -1.4), r(-6.8, -3.4, -4.2), r(-7.7, -6.6, -7.4),
                    r(-8, -10, -10.4), r(-8, -13.2, -12.8), r(-8, -15.3, -14.6)
                ],
                // entrada: a viagem para em points[point], no eixo, de frente para a boca aberta
                // (aro e luz roxa a 7 u), espera `hold` s e segue para dentro. Só quando o caminho
                // restante passa pela entrada (passage-route.js); movimento reduzido corta direto.
                gate: {
                    point: 2,
                    target: r(0, 0, 0),
                    fov: 50,
                    hold: 3,
                    // aproximação: o olhar fica preso no terminal (nunca no vazio) e assenta no eixo;
                    // a respiração assenta junto com a câmera, então a espera conta da parada real.
                    // Duração proporcional à distância: vinda do Automation, ~4,5 s;
                    // a poucos metros da entrada (voltou e pediu o Core de novo), ~1,2 s
                    approach: {
                        timing: [1.2, 0.1, 1.2, 9],
                        pull: 0.85,
                        bank: 0.04,
                        fovKick: 2,
                        arrive: { drift: 0.3, parallax: 0.15 },
                        arrival: [0.65, 0.35]
                    }
                },
                // opções de viagem do túnel (camera/travel.js); o que não aparece fica no padrão
                // dentro da bateria o olhar acompanha o eixo: olhar-à-frente curto e pouca inércia
                enter: {
                    bank: 0,
                    fovKick: 1.5,
                    pull: 0,
                    lookAhead: 0.025,
                    aheadResponse: 5,
                    settle: [0.9, 0.99],
                    flight: { drift: 0.1, parallax: 0.05 },
                    arrive: { drift: 0.3, parallax: 0.15 }
                },
                exit: {
                    bank: 0,
                    fovKick: 1.5,
                    pull: 0,
                    lookAhead: 0.025,
                    aheadResponse: 5,
                    flight: { drift: 0.1, parallax: 0.05 }
                }
            },
            world: () => import("./world/worlds/automation-core.js")
        }
    ];
}
