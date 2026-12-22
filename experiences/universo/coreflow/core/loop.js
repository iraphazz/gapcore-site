// LOOP ÚNICO
// Roda no ticker do GSAP: tweens da câmera/intro e render acontecem no mesmo quadro,
// com um só requestAnimationFrame na página. Cada sistema expõe update(dt, t).
// O navegador já para o rAF com a aba oculta; o tempo da cena não salta ao voltar.
// Ouvintes de quadro (regulador de qualidade, painel de debug) recebem o intervalo real
// entre quadros e o custo de CPU do quadro (updates + envio do render).

export function createLoop({ renderer, scene, camera }){

    const systems = [];
    const listeners = [];
    let time = 0;
    let running = false;

    const tick = (_time, deltaMs) => {
        const start = performance.now();
        // limitado para a cena não "pular" depois de um engasgo
        const dt = Math.min(deltaMs / 1000, 1 / 20);
        time += dt;

        for(const system of systems) system.update(dt, time);
        renderer.render(scene, camera);

        const cpuMs = performance.now() - start;
        for(const listener of listeners) listener(deltaMs, cpuMs);
    };

    return {
        add(...items){ systems.push(...items); },
        onFrame(listener){ listeners.push(listener); },
        get time(){ return time; },
        start(){
            if(running) return;
            running = true;
            window.gsap.ticker.add(tick);
        },
        stop(){
            running = false;
            window.gsap.ticker.remove(tick);
        },
        // quadro avulso (antes do start), com dt zero: estado inicial exato
        renderOnce(){
            for(const system of systems) system.update(0, time);
            renderer.render(scene, camera);
        },
        // quadro avulso num instante fixo (calibração/comparação reproduzível; loop parado)
        renderAt(t){
            time = t;
            this.renderOnce();
        }
    };
}
