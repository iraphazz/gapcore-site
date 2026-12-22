// REGULADOR DE QUALIDADE (em execução)
// Mede o intervalo real entre quadros em janelas de ~1,5 s e age com histerese:
//   lento  → reduz a resolução um degrau; já no piso por duas janelas seguidas → desce um tier
//            (só detalhes secundários: partículas, rochas, drones e a faixa de resolução)
//   folgado→ depois de várias janelas confortáveis, devolve resolução (nunca acima do teto)
// Cada mudança tem carência: nada oscila. Ignora o aquecimento inicial e a volta de aba oculta.

import { TIERS, lowerTier } from "./quality.js";

const TARGET_FPS = 50;
const BUDGET_MS = 1000 / TARGET_FPS;   // 20 ms
const WINDOW_FRAMES = 90;
const COOLDOWN_MS = 3000;
const WARMUP_MS = 2500;
const SLOW = BUDGET_MS * 1.05;
const FAST = BUDGET_MS * 0.65;
const FAST_WINDOWS_TO_RAISE = 4;
const FLOOR_WINDOWS_TO_STEP_TIER = 2;

export function createGovernor({ display, quality, onTierChange }){

    let restUntil = performance.now() + WARMUP_MS;
    let lastChange = 0;
    let frames = 0;
    let sum = 0;
    let fastWindows = 0;
    let floorWindows = 0;
    const history = []; // últimas decisões (painel de debug)

    const log = (action) => {
        history.unshift({ at: Math.round(performance.now() / 100) / 10, action });
        history.length = Math.min(history.length, 6);
    };

    const evaluate = (average, now) => {
        if(average > SLOW){
            fastWindows = 0;
            if(now - lastChange < COOLDOWN_MS) return;
            if(display.lowerDpr()){
                floorWindows = 0;
                lastChange = now;
                log(`DPR ↓ ${display.dpr} (${average.toFixed(1)} ms)`);
                return;
            }
            // já no piso de resolução
            if(++floorWindows >= FLOOR_WINDOWS_TO_STEP_TIER){
                const next = lowerTier(quality.tier);
                floorWindows = 0;
                if(!next) return;
                quality.tier = next;
                Object.assign(quality, TIERS[next]);
                display.setRange(TIERS[next]);
                onTierChange(next);
                lastChange = now;
                log(`tier ↓ ${next.toUpperCase()} (${average.toFixed(1)} ms)`);
            }
        }else if(average < FAST){
            floorWindows = 0;
            if(++fastWindows >= FAST_WINDOWS_TO_RAISE && now - lastChange > COOLDOWN_MS){
                fastWindows = 0;
                if(display.raiseDpr()){
                    lastChange = now;
                    log(`DPR ↑ ${display.dpr} (${average.toFixed(1)} ms)`);
                }
            }
        }else{
            fastWindows = 0;
            floorWindows = 0;
        }
    };

    // volta de aba oculta: o primeiro intervalo é enorme e não representa a cena
    document.addEventListener("visibilitychange", () => {
        if(!document.hidden) rest();
    });

    function rest(ms = 1000){
        restUntil = performance.now() + ms;
        frames = 0;
        sum = 0;
    }

    return {
        budgetMs: BUDGET_MS,
        history,
        rest,
        sample(deltaMs){
            const now = performance.now();
            if(now < restUntil) return;
            sum += deltaMs;
            if(++frames < WINDOW_FRAMES) return;
            evaluate(sum / frames, now);
            frames = 0;
            sum = 0;
        }
    };
}
