// AUTOMATION — mundo do destino 02 (terminal do braço direito)
// Contrato (ver navigation.js): prepare(context) uma vez → { enter, leave, focus, anchors, dispose }.
//   prepare → monta o banco de módulos (automation/terminal.js) preso ao terminal existente,
//             RECOLHIDO e invisível: o Core Hub e o ponto zero continuam idênticos
//   enter   → chegada: tirantes descem, trilho abre, baias desdobram, luzes ligam (~1,7 s)
//   leave   → partida: tudo recolhe (~0,7 s) e o banco sai da cena desenhada (visible = false)
//   focus   → realça um módulo (ou null); usado pela interface do terminal (hud/module-panel.js)
//   interface.modules → módulos com conteúdo (automation/content.js) + âncora no mundo
// Montagem completa → evento "coreflow:world-ready" (detail: { id, world }): só então a
// interface oferece os módulos. A partida apaga o realce (a próxima visita começa neutra).
// Sem update(): telas, anéis e o fluxo de dados animam na GPU pelo relógio compartilhado
// (uTime); com o banco invisível nada disso é desenhado. Movimento reduzido: troca seca.

import { createTerminal } from "./automation/terminal.js";
import { CONTENT } from "./automation/content.js";

export const id = "automation";

export function prepare({ scene, materials, anchors, reducedMotion }){

    const gsap = window.gsap;
    const terminal = createTerminal(materials);
    terminal.group.position.copy(anchors.right);
    terminal.group.visible = false;
    scene.add(terminal.group);

    // pontos de interação dos módulos no espaço do mundo (para a interface ancorada)
    const moduleAnchors = Object.fromEntries(Object.entries(terminal.faces).map(([key, local]) => [key, local.clone().add(anchors.right)]));

    // uma propriedade por baia (o GSAP trata arrays como vários alvos, não como índices)
    const BAYS = ["b0", "b1", "b2", "b3"];
    const state = { struts: 0, rail: 0, b0: 0, b1: 0, b2: 0, b3: 0, power: 0 };
    const apply = () => terminal.setDeploy({ struts: state.struts, rail: state.rail, bays: BAYS.map((key) => state[key]), power: state.power });
    const settle = (value) => Object.assign(state, { struts: value, rail: value, power: value }, ...BAYS.map((key) => ({ [key]: value })));
    apply();

    const focusState = terminal.focusFactors(null);
    let deploy = null;
    let focusTween = null;

    const run = (timeline) => {
        if(deploy) deploy.kill();
        deploy = timeline;
    };

    // realce de um módulo (id) ou nenhum (null)
    const focus = (moduleId) => {
        if(focusTween) focusTween.kill();
        const target = terminal.focusFactors(moduleId);
        if(reducedMotion){
            Object.assign(focusState, target);
            terminal.setFocus(focusState);
            return;
        }
        focusTween = gsap.to(focusState, { ...target, duration: 0.35, ease: "power2.out", onUpdate: () => terminal.setFocus(focusState) });
    };

    // montagem completa: a interface pode oferecer os módulos
    const ready = () => window.dispatchEvent(new CustomEvent("coreflow:world-ready", { detail: { id, world } }));

    const world = {
        anchors: moduleAnchors,
        modules: terminal.ids,
        // módulos com conteúdo, na ordem física; índice "02.n" = destino 02, baia n
        interface: {
            modules: terminal.ids
                .filter((key) => CONTENT[key])
                .map((key) => ({ id: key, index: `02.${terminal.ids.indexOf(key) + 1}`, anchor: moduleAnchors[key], ...CONTENT[key] }))
        },

        enter(){
            terminal.group.visible = true;
            if(reducedMotion){
                run(null);
                settle(1);
                apply();
                ready();
                return;
            }
            // continua de onde estiver (uma saída interrompida não salta)
            const timeline = gsap.timeline({ onUpdate: apply, onComplete: ready })
                .to(state, { struts: 1, duration: 0.5, ease: "power2.out" }, 0)
                .to(state, { rail: 1, duration: 0.45, ease: "power3.out" }, 0.35)
                .to(state, { power: 1, duration: 0.7, ease: "power1.inOut" }, 1.0);
            BAYS.forEach((key, i) => {
                timeline.to(state, { [key]: 1, duration: 0.45, ease: "back.out(1.4)" }, 0.6 + i * 0.1);
            });
            run(timeline);
        },

        leave(){
            focus(null);
            const hide = () => { terminal.group.visible = false; };
            if(reducedMotion){
                run(null);
                settle(0);
                apply();
                hide();
                return;
            }
            const timeline = gsap.timeline({ onUpdate: apply, onComplete: hide })
                .to(state, { power: 0, duration: 0.25, ease: "power1.in" }, 0)
                .to(state, { rail: 0, duration: 0.25, ease: "power2.in" }, 0.4)
                .to(state, { struts: 0, duration: 0.25, ease: "power2.in" }, 0.5);
            [...BAYS].reverse().forEach((key, k) => {
                timeline.to(state, { [key]: 0, duration: 0.25, ease: "power2.in" }, 0.1 + k * 0.05);
            });
            run(timeline);
        },

        focus,

        dispose(){
            if(deploy) deploy.kill();
            if(focusTween) focusTween.kill();
            terminal.dispose();
        }
    };
    return world;
}
