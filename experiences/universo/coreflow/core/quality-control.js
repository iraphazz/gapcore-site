// CONTROLE DE QUALIDADE EM EXECUÇÃO (seletor do HUD)
//   AUTO          → tier detectado no carregamento + regulador (governor.js) livre para ajustar
//   LOW/MED/HIGH  → tier fixo: o regulador para de amostrar e a resolução fica no teto do tier
// Aplica na hora tudo o que o tier controla e que existe em execução: faixa de resolução,
// filtragem anisotrópica, estrelas, poeira, rochas e drones — nada é recriado, a câmera, a
// animação, a navegação e o HUD seguem sem interrupção.
// O que só existe na criação (antialias = atributo do contexto WebGL; módulos da roda e da
// coroa = geometria montada pelo N do tier) não é fingido: fica em `pending` e vale na
// próxima visita (a escolha é salva).

import { TIERS, storeQuality } from "./quality.js";

const STRUCTURAL = ["antialias", "wheelModules", "ringModules"];

export function createQualityControl({ quality, display, environment, hub, materials, governor }){

    // como a página foi montada (o que não muda sem recarregar)
    const built = Object.fromEntries(STRUCTURAL.map((key) => [key, quality[key]]));
    const auto = { tier: quality.detected, reason: quality.detectedReason };
    const listeners = new Set();
    let mode = quality.forced || "auto";
    let slow = null; // fps medido de um tier fixo lento (só informa)

    const emit = () => { for(const listener of listeners) listener(); };

    const apply = (tier, reason) => {
        Object.assign(quality, TIERS[tier]);
        quality.tier = tier;
        quality.reason = reason;
        display.useTier(TIERS[tier]);
        environment.setDetail(quality);
        hub.setDetail(quality);
        materials.setAnisotropy(quality.anisotropy);
    };

    return {
        get mode(){ return mode; },
        get tier(){ return quality.tier; },
        // o regulador só age no AUTO
        get adaptive(){ return mode === "auto"; },
        // o que a próxima visita montaria diferente desta página (só vale ao recarregar). Compara
        // com o que a próxima carga vai de fato montar: no AUTO, o tier detectado (o regulador
        // descendo em execução nunca mexe nisso); fixo, o tier escolhido
        get pending(){
            const next = TIERS[mode === "auto" ? auto.tier : mode];
            return STRUCTURAL.filter((key) => next[key] !== built[key]);
        },
        set(next){
            if(next === mode) return;
            if(next === "auto"){
                apply(auto.tier, auto.reason);
                // janela de medição limpa: o regulador recomeça do teto do tier detectado
                governor.rest();
            }else if(TIERS[next]){
                apply(next, "escolhido no seletor");
            }else{
                return;
            }
            mode = next;
            storeQuality(next);
            emit();
        },
        // tier fixo abaixo de 20 fps medido (viability.js): o seletor só SUGERE o AUTO; null = voltou ao normal
        get slow(){ return mode === "auto" ? null : slow; },
        reportSlow(fps){
            const next = mode === "auto" ? null : fps;
            if(next === slow) return;
            slow = next;
            emit();
        },
        // o regulador desceu um tier por conta própria (AUTO)
        notify: emit,
        onChange(listener){
            listeners.add(listener);
            return () => listeners.delete(listener);
        }
    };
}
