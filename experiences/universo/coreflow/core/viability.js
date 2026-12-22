// VIABILIDADE DO 3D — medida, não presumida
// O nome da GPU e o aviso do navegador dizem se a renderização é por software; só o tempo REAL entre
// quadros diz se a cena é utilizável. Dois sinais, sempre com confirmação:
//   crítico → quadros acima de 100 ms (menos de 10 fps) várias vezes seguidas E, além disso,
//             renderização por software OU o regulador (AUTO) já no piso de resolução e tier.
//             O 3D pausa: volta o frame estático (o mesmo <img> do ponto zero) com um aviso discreto e
//             "Tentar 3D mesmo assim". Nada fica bloqueado: o pedido vale para o resto da sessão.
//   lento   → tier fixo no seletor abaixo de 20 fps por várias janelas: o seletor SUGERE o AUTO.
//             A escolha do visitante nunca é trocada sozinha.
// O tempo é medido aqui (performance.now): o delta do ticker do GSAP passa pelo lagSmoothing e
// esconde quadros longos — um quadro de 1 s chega ao loop como ~33 ms.

import { mark } from "./trace.js";

const CRITICAL_MS = 100;
const CRITICAL_FRAMES = 4;          // seguidos…
const CRITICAL_MIN_SPAN_MS = 1500;  // …e cobrindo pelo menos este tempo
const SLOW_MS = 50;                 // 20 fps
const SLOW_WINDOW_MS = 1500;
const SLOW_WINDOWS = 3;
const SKIP_FRAMES = 3;              // aquecimento (primeiros quadros, ativação, volta de aba)
const GAP_IGNORE_MS = 3000;         // aba oculta ou pausa do navegador: não é desempenho
const RETRY_KEY = "coreflow-3d-pedido"; // sessionStorage: o visitante pediu o 3D nesta sessão

export function createViability({ stage, quality, display, control, pause, resume, enabled = true }){

    let retried = false;
    try{
        retried = sessionStorage.getItem(RETRY_KEY) === "1";
    }catch{
        // sem storage: o pedido vale só para esta página
    }

    let watching = enabled && !retried;
    let last = 0;
    let skip = SKIP_FRAMES;
    let run = 0;
    let runStart = 0;
    let criticalMarked = false;
    let slowSum = 0;
    let slowFrames = 0;
    let slowWindows = 0;
    let notice = null;

    // AUTO já fez tudo o que podia: resolução no piso e o tier mais baixo
    const exhausted = () => control.adaptive && quality.tier === "low" && display.dpr <= display.range.floor;

    function rest(){
        last = 0;
        skip = SKIP_FRAMES;
        run = 0;
        slowSum = 0;
        slowFrames = 0;
        slowWindows = 0;
    }

    document.addEventListener("visibilitychange", () => {
        if(!document.hidden) rest();
    });

    const build = () => {
        notice = document.createElement("div");
        notice.className = "cf-lite";
        notice.setAttribute("role", "status");
        notice.innerHTML = `
            <p class="cf-lite-key">3D em pausa</p>
            <p class="cf-lite-text"></p>
            <button class="cf-lite-retry" type="button">Tentar 3D mesmo assim</button>`;
        notice.querySelector(".cf-lite-retry").addEventListener("click", retry);
        stage.appendChild(notice);
    };

    const showLite = (fps) => {
        watching = false;
        if(!notice) build();
        notice.querySelector(".cf-lite-text").textContent = quality.hardware.software
            ? `Este navegador está desenhando o 3D sem aceleração de hardware (cerca de ${fps} fps). ` +
              "Ative “Usar aceleração de hardware” nas configurações do navegador para a experiência completa."
            : `O 3D ficou abaixo de 10 fps neste dispositivo (cerca de ${fps} fps), mesmo na qualidade mais leve.`;
        notice.hidden = false;
        stage.classList.add("is-lite");
        pause();
        mark("viabilidade:modo-leve");
        console.warn(`[CoreFlow] 3D inviável medido (~${fps} fps${quality.hardware.software ? ", renderização por software" : ""}): modo leve.`);
    };

    function retry(){
        try{
            sessionStorage.setItem(RETRY_KEY, "1");
        }catch{
            // sem storage: vale só para esta página
        }
        notice.hidden = true;
        stage.classList.remove("is-lite");
        rest();
        resume();
        mark("viabilidade:3d-retomado");
    }

    return {
        rest,
        get lite(){ return Boolean(notice && !notice.hidden); },
        // chamado a cada quadro do loop
        sample(){
            const now = performance.now();
            const delta = last ? now - last : 0;
            last = now;
            if(!delta || delta > GAP_IGNORE_MS) return;
            if(skip > 0){
                skip--;
                return;
            }

            if(watching){
                if(delta > CRITICAL_MS){
                    if(run++ === 0) runStart = now - delta;
                    if(run >= CRITICAL_FRAMES && now - runStart >= CRITICAL_MIN_SPAN_MS){
                        if(!criticalMarked){
                            criticalMarked = true;
                            mark("viabilidade:critico");
                        }
                        if(quality.hardware.software || exhausted()){
                            showLite(Math.max(1, Math.round(run * 1000 / (now - runStart))));
                            return;
                        }
                    }
                }else{
                    run = 0;
                }
            }

            // tier fixo lento: só a sugestão no seletor (o AUTO tem o regulador)
            if(control.adaptive){
                slowSum = 0;
                slowFrames = 0;
                slowWindows = 0;
                return;
            }
            slowSum += delta;
            slowFrames++;
            if(slowSum < SLOW_WINDOW_MS) return;
            const average = slowSum / slowFrames;
            slowSum = 0;
            slowFrames = 0;
            if(average > SLOW_MS){
                if(++slowWindows >= SLOW_WINDOWS) control.reportSlow(Math.round(1000 / average));
            }else{
                slowWindows = 0;
                control.reportSlow(null);
            }
        }
    };
}
