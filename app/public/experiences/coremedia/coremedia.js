// COREMEDIA: ENTRADA CINEMATOGRÁFICA AUTOMÁTICA + CENAS CONTROLADAS PELA ROLAGEM (vídeos 2K)
//
// Aberta pelo portal 02 do site (site.js, initCoreMediaEntry). Só os vídeos: nada sobre o palco.
// Seis vídeos numa linha do tempo só, cada um continuando o anterior:
//   transição  3 vídeos (193 + 193 + 97 = 483 quadros) que tocam SOZINHOS, a 24 fps, assim que a página
//              abre: nenhuma rolagem é pedida (e ela fica travada enquanto tocam)
//   cenas      3 vídeos (145 + 145 + 97 = 387 quadros) controlados pela rolagem. A transição termina
//              no quadro 0 da cena 1 e ele fica parado até o primeiro movimento de rolagem; rolar para
//              baixo avança, para cima volta (até o quadro 0 da cena 1: a transição não volta)
//
// Mesmo mecanismo do Hero (site.js §136–520), sem um segundo motor nem <video>:
//   motor    hero-frames.worker.js, o mesmo arquivo, com a lista de vídeos desta página (mandada no
//            <head> do coremedia.html). Baixa (MP4 fragmentado, um GOP por fragmento), decodifica
//            (WebCodecs) e desenha (OffscreenCanvas), tudo fora da thread principal; cache com teto
//            pela memória do aparelho, pré-carga na direção do movimento, liberação do que fica longe.
//            Na transição, a pré-carga para a frente já prepara as cenas; quando ela acaba, o motor
//            solta os três vídeos da transição (floor): bytes, frames e rede
//   relógio  a transição avança pelo ticker do GSAP no ritmo do vídeo (24 fps) e só passa para o
//            quadro seguinte depois que o atual está na tela: se a rede ou o decodificador atrasarem,
//            ela espera em vez de pular quadros. Um dono por vez: o relógio na transição, a rolagem
//            depois dela
//   rolagem  Lenis dirigido pelo ticker do GSAP; um ScrollTrigger fixa o palco (pin) pelas cenas e
//            converte a posição em "quadro N das cenas". A mesma densidade do Hero: 150% da altura da
//            tela para cada 193 quadros (8 s)
//
// Sem o motor (navegador sem WebCodecs/OffscreenCanvas), sem as bibliotecas, com movimento reduzido
// ou se o motor falhar: fica o quadro 0 da cena 1 (o início da experiência) como imagem parada, sem
// pin. Sem tela de carregamento: o poster (quadro 0 da transição) é a imagem da página desde a
// primeira pintura e o canvas assume no primeiro quadro decodificado.

"use strict";

const CM_INTRO = [193, 193, 97];         // quadros da transição (toca sozinha)
const CM_SCENES = [145, 145, 97];        // quadros das cenas (rolagem)
const CM_FPS = 24;                       // dos seis vídeos
const CM_SCROLL_PER_FRAME = 150 / 193;   // % da altura da tela por quadro (a densidade do Hero)
const CM_DPR_MAX = 2;

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const sum = (list) => list.reduce((a, b) => a + b, 0);

function initScrollLibraries(){
    if(typeof window.gsap === "undefined" || typeof window.ScrollTrigger === "undefined") return false;
    gsap.registerPlugin(ScrollTrigger);
    // barra de endereço do mobile não deve recalcular o pin a cada aparição
    ScrollTrigger.config({ ignoreMobileResize: true });
    return true;
}

// rolagem suave: a mesma do site (Lenis no ticker do GSAP)
function initSmoothScroll(hasScrollLibs){
    if(!hasScrollLibs || prefersReducedMotion || typeof window.Lenis === "undefined") return null;
    const lenis = new Lenis();
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
    return lenis;
}

// motor de frames: o worker nasce no <head> (window.gcFrames), que já mandou a lista de vídeos e a
// configuração do aparelho e guarda as mensagens dele até aqui. Aqui o canvas é transferido para ele.
// Mesmo protocolo do createHeroFrames do site.js. null: sem motor
function createFrames(stage){

    const boot = window.gcFrames;
    const canvas = stage.querySelector(".cm-canvas");
    if(!boot || boot.failed || !canvas) return null;

    const offscreen = canvas.transferControlToOffscreen();

    let info = null;          // { codec, hw, mode, frames:[...], bytes }
    let sent = null;          // último alvo enviado
    let wanted = { clip: 0, frame: 0 };
    let dest = null;          // quadro onde a rolagem suave vai parar (null: o próprio alvo)
    let drawn = null;
    let resolveFailed;
    const failed = new Promise((resolve) => { resolveFailed = resolve; });

    const size = () => {
        const rect = canvas.getBoundingClientRect();
        return { width: rect.width || innerWidth, height: rect.height || innerHeight, dpr: Math.min(window.devicePixelRatio || 1, CM_DPR_MAX) };
    };

    const receive = (m) => {
        if(m.drawn){
            // primeiro quadro na tela: o canvas cobre o poster (é a mesma imagem)
            if(!drawn) stage.classList.add("has-frames");
            drawn = m.drawn;
        }else if(m.ready){
            info = m.ready;
            push();
        }else if(m.fatal){
            resolveFailed(m.fatal);
        }
    };

    const initial = size();
    boot.post({ init: true, canvas: offscreen, width: initial.width, height: initial.height, dpr: initial.dpr }, [offscreen]);

    // alvo: no máximo uma mensagem por mudança de quadro
    const push = () => {
        if(!info) return;
        if(sent && sent.clip === wanted.clip && sent.frame === wanted.frame) return;
        sent = wanted;
        boot.post({ target: wanted, dest });
    };

    // mensagens que chegaram antes deste script (ready, fatal) e as próximas
    boot.receive = receive;
    boot.onfail = () => resolveFailed("worker");
    boot.queue.splice(0).forEach(receive);

    // redimensionamento: o worker refaz o recorte (object-fit: cover) e redecodifica o GOP da tela
    let sizeQueued = false;
    const resize = new ResizeObserver(() => {
        if(sizeQueued) return;
        sizeQueued = true;
        requestAnimationFrame(() => {
            sizeQueued = false;
            boot.post({ size: size() });
        });
    });
    resize.observe(canvas);

    const onVisibility = () => boot.post({ visible: !document.hidden });
    document.addEventListener("visibilitychange", onVisibility);

    // posição na linha do tempo inteira (vídeos anteriores + quadro)
    const global = (at) => {
        if(!at) return -1;
        const counts = info ? info.frames : CM_INTRO.concat(CM_SCENES);
        return sum(counts.slice(0, at.clip)) + at.frame;
    };

    return {
        failed,
        get info(){ return info; },
        get drawn(){ return drawn; },
        global,
        // quadros de cada vídeo: os do motor (lidos do índice dos arquivos) ou os esperados
        counts(){ return info ? info.frames : CM_INTRO.concat(CM_SCENES); },
        // vídeo e quadro pedidos; `end`: vídeo e quadro onde a rolagem vai parar
        seek(at, end){
            dest = end || null;
            if(wanted.clip === at.clip && wanted.frame === at.frame) return;
            wanted = at;
            push();
        },
        // os vídeos antes de `clip` não voltam mais: o motor solta bytes e frames deles
        release(clip){ boot.post({ floor: clip }); },
        kill(){
            resize.disconnect();
            document.removeEventListener("visibilitychange", onVisibility);
            boot.terminate();
            stage.classList.remove("has-frames");
        }
    };
}

// quadro `g` contado a partir do vídeo `first` → vídeo e quadro
function clipAt(g, counts, first){
    for(let clip = first; clip < counts.length; clip++){
        if(g < counts[clip]) return { clip, frame: g };
        g -= counts[clip];
    }
    return { clip: counts.length - 1, frame: counts[counts.length - 1] - 1 };
}

// posição (0..1) nas cenas → vídeo e quadro. Os quadros dos vídeos se sucedem: o último da cena 1 e o
// primeiro da cena 2 são vizinhos na linha do tempo, então a troca de vídeo é só mais um quadro
function sceneAt(progress, counts){
    const first = CM_INTRO.length;
    const total = sum(counts.slice(first));
    const g = Math.max(0, Math.min(total - 1, Math.round(progress * (total - 1))));
    return clipAt(g, counts, first);
}

// transição de abertura: toca sozinha do quadro 0 ao quadro 0 da cena 1 e chama `done`. O relógio é o
// ticker do GSAP; cada quadro só é pedido depois que o anterior foi desenhado (sem pular quadros)
function playIntro(frames, done){
    const first = CM_INTRO.length;
    let head = 0;               // posição do relógio, em quadros da transição (fracionária)
    let running = true;

    const tick = (time, deltaTime) => {
        if(!running || !frames.info || !frames.drawn || document.hidden) return;
        const counts = frames.counts();
        const end = sum(counts.slice(0, first));      // índice do quadro 0 da cena 1
        const shown = frames.global(frames.drawn);
        const asked = Math.floor(head);
        // o motor já mostra o quadro pedido: o relógio anda (no máximo um quadro além do que está na
        // tela por volta, para um ticker atrasado não virar salto); senão, espera
        if(shown >= asked) head = Math.min(head + deltaTime * CM_FPS / 1000, shown + 1.999);
        const g = Math.min(end, Math.floor(head));
        frames.seek(g >= end ? { clip: first, frame: 0 } : clipAt(g, counts, 0), null);
        if(g >= end && shown === end){
            running = false;
            gsap.ticker.remove(tick);
            frames.release(first);
            done();
        }
    };
    gsap.ticker.add(tick);
    return () => {
        if(!running) return;
        running = false;
        gsap.ticker.remove(tick);
    };
}

function initJourney(hasScrollLibs, lenis){

    const root = document.documentElement;
    const journey = document.querySelector(".cm-journey");
    const stage = journey && journey.querySelector(".cm-stage");

    // o <head> já ligou o modo cinematográfico e o motor; sem bibliotecas (ou movimento reduzido), desfaz
    const frames = hasScrollLibs && !prefersReducedMotion && stage ? createFrames(stage) : null;
    if(!frames){
        if(window.gcFrames && window.gcFrames.worker) window.gcFrames.terminate();
        root.classList.remove("cm-cinematic");
        return null;
    }

    // a transição sempre começa no topo e sem rolagem: posição antiga (recarregar, voltar) não vale aqui
    if("scrollRestoration" in history) history.scrollRestoration = "manual";
    window.scrollTo(0, 0);
    if(lenis){
        lenis.scrollTo(0, { immediate: true, force: true });
        lenis.stop();
    }
    root.classList.add("cm-intro");

    const length = sum(CM_SCENES) * CM_SCROLL_PER_FRAME;
    let trigger = null;
    let scenes = false;         // a rolagem só manda depois da transição

    // onde a rolagem suave vai parar, no mesmo mapa posição → quadro
    const destination = () => {
        if(!lenis || !trigger) return null;
        const span = trigger.end - trigger.start;
        const progress = span > 0 ? (lenis.targetScroll - trigger.start) / span : 0;
        return sceneAt(Math.max(0, Math.min(1, progress)), frames.counts());
    };

    const render = (progress) => {
        if(scenes) frames.seek(sceneAt(progress, frames.counts()), destination());
    };

    // palco fixo pelas cenas; a posição nelas é o quadro
    trigger = ScrollTrigger.create({
        trigger: journey,
        start: "top top",
        end: `+=${length}%`,
        pin: stage,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onUpdate: (self) => render(self.progress)
    });

    // o refresh reaplica a posição: ressincroniza o quadro
    ScrollTrigger.addEventListener("refresh", () => {
        if(trigger) render(trigger.progress);
    });
    ScrollTrigger.refresh();

    // fim da transição: quadro 0 da cena 1 na tela, rolagem liberada (ele fica até ela se mexer)
    const stopIntro = playIntro(frames, () => {
        scenes = true;
        root.classList.remove("cm-intro");
        if(lenis) lenis.start();
        ScrollTrigger.refresh();
    });

    // falha do motor (codec, rede, arquivos): fica o quadro 0 da cena 1, sem pin, rolagem livre
    frames.failed.then(() => {
        if(!trigger) return;
        stopIntro();
        root.classList.remove("cm-cinematic", "cm-intro");
        if(lenis) lenis.start();
        trigger.kill(true);
        trigger = null;
        frames.kill();
        ScrollTrigger.refresh();
    });

    if(document.readyState !== "complete"){
        window.addEventListener("load", () => ScrollTrigger.refresh(), { once: true });
    }

    return frames;
}

const hasScrollLibs = initScrollLibraries();
const smoothScroll = initSmoothScroll(hasScrollLibs);
initJourney(hasScrollLibs, smoothScroll);
