// NAVEGAÇÃO — navigateTo(id)
// Máquina de estados mínima: idle → traveling → idle (arrived).
//   • monta a viagem a partir da pose atual (uma nova ordem no meio do voo redireciona sem salto)
//   • carrega o módulo do mundo do destino em paralelo ao voo
//   • hash na URL (#automation) com pushState: link direto e botão voltar do navegador
//   • eventos no window: "coreflow:travelstart" e "coreflow:arrive" (detail: { from, to })
//   • destino-filho (`parent`, ex.: Automation Core): preparado com folga depois da chegada ao pai;
//     a viagem até ele só começa com o mundo pronto, e a rota segue a passagem (passage-route.js)
//   • entrada do filho (`passage.gate`): quando a rota passa pelo ponto de entrada, a viagem para
//     diante da boca aberta, espera `hold` s e então atravessa. Sem intervenção do visitante; uma
//     nova ordem interrompe qualquer etapa. "coreflow:travelstart" leva `gate: true` nessa viagem
//   • navigateTo(id, { follow: true }) (marcador da interface): se o destino declara `follow`,
//     depois da chegada e da montagem do mundo ("coreflow:world-ready") e de `pause` s, segue
//     sozinho para `follow.to`. Qualquer nova ordem nesse meio-tempo cancela a continuação
// Destino desconhecido ou mundo que falha ao carregar → console.error claro, nada trava.
//
// CONTRATO DO MUNDO (world/worlds/<id>.js) — todos os métodos opcionais:
//   prepare(context) → chamado UMA vez, no primeiro voo para o destino; monta os recursos e
//                      devolve o mundo (ou null). context = { scene, materials, anchors, reducedMotion }
//   enter()          → o visitante chegou (depois do "arrive"); o mundo passa a participar
//   leave()          → o visitante partiu (no início da próxima viagem); o mundo recolhe
//   update(dt, t)    → só é chamado enquanto o mundo está ativo, pelo loop único (via update abaixo)
//   lateUpdate(dt, t)→ idem, depois da câmera (o que acompanha a pose final, ex.: painel em foco)
//   dispose()        → liberação explícita (a navegação não descarrega mundos hoje)
// Falha no import, no prepare ou num método → console.error; o destino continua navegável.

import * as THREE from "three";
import { passageRoute } from "./passage-route.js";

// corredor em frente ao núcleo: toda rota entre dois destinos passa por aqui
// (os caminhos de cada destino partem da casa e nenhum atravessa a estação)
const HUB_CORRIDOR = new THREE.Vector3(0, -14, 40);

// destinos-filhos são preparados depois que o visitante chega ao pai, com folga para o mundo do
// pai montar e em tempo ocioso — nunca no boot nem durante o vídeo
const CHILD_PREPARE_DELAY = 1800; // ms
// continuação (`follow`) de um mundo que não avisa a montagem (ex.: falhou ao carregar): segue
// depois deste tempo de chegada mais a pausa
const FOLLOW_FALLBACK = 4000; // ms
const whenIdle = (fn) => (window.requestIdleCallback ? window.requestIdleCallback(fn, { timeout: 2000 }) : setTimeout(fn, 0));

export function createNavigation({ destinations, travel, context = {} }){

    const byId = new Map(destinations.map((d) => [d.id, d]));
    const home = destinations[0];

    // rota: volta pelo caminho de origem, passa pelo corredor do hub e segue o caminho do destino.
    // Redirecionado no meio de um voo, segue direto pelo caminho do destino.
    const route = (from, to, midFlight) => {
        const back = midFlight ? [] : [...from.via].reverse();
        if(from === home || midFlight) return to.via;
        if(to === home) return back;
        return [...back, HUB_CORRIDOR, ...to.via];
    };
    let current = home.id;
    let target = null;
    let enabled = false;
    const mounted = new Map(); // id → Promise<mundo | null> (um prepare por destino)
    let active = null;         // mundo do destino atual, se ele entrou
    let orders = 0;            // número da ordem de navegação mais recente
    let trips = 0;             // número da viagem em curso (uma etapa só continua se ainda for a dela)

    const emit = (type, detail) => window.dispatchEvent(new CustomEvent(type, { detail }));

    // chamada defensiva: um mundo com erro não derruba a navegação
    const call = (world, method, ...args) => {
        if(!world || typeof world[method] !== "function") return;
        try{
            world[method](...args);
        }catch(error){
            console.error(`[CoreFlow] Mundo: falha em ${method}().`, error);
        }
    };

    const loadWorld = (destination) => {
        if(!destination.world) return null;
        if(!mounted.has(destination.id)){
            mounted.set(destination.id, destination.world()
                .then((module) => (module.prepare ? module.prepare(context) : null) || null)
                .catch((error) => {
                    // nova tentativa no próximo voo
                    mounted.delete(destination.id);
                    console.error(`[CoreFlow] Falha ao carregar o mundo "${destination.id}".`, error);
                    return null;
                }));
        }
        return mounted.get(destination.id);
    };

    // entra só se o visitante ainda está parado neste destino quando o mundo fica pronto
    // (um mundo lento para carregar entra assim que termina; uma nova viagem cancela a entrada)
    const enterWorld = (id, ready) => {
        if(!ready) return;
        ready.then((world) => {
            if(!world || world === active || current !== id || target !== null) return;
            active = world;
            call(world, "enter");
        });
    };

    // filhos do destino em que o visitante acabou de chegar: preparados antes do pedido de entrada
    const preloadChildren = (id) => {
        const children = destinations.filter((d) => d.parent === id);
        if(!children.length) return;
        setTimeout(() => whenIdle(() => {
            if(current === id && target === null) for(const child of children) loadWorld(child);
        }), CHILD_PREPARE_DELAY);
    };

    // chegada pedida com `follow`: espera o mundo montar, pausa e segue — só se nada mudou
    const followAfter = (destination) => {
        const { to, pause } = destination.follow;
        const order = orders;
        let timer = null;
        const go = () => {
            window.removeEventListener("coreflow:world-ready", onReady);
            if(order === orders && current === destination.id && target === null) navigateTo(to);
        };
        const onReady = (event) => {
            if(event.detail.id !== destination.id) return;
            window.removeEventListener("coreflow:world-ready", onReady);
            clearTimeout(timer);
            timer = setTimeout(go, pause * 1000);
        };
        window.addEventListener("coreflow:world-ready", onReady);
        timer = setTimeout(go, FOLLOW_FALLBACK + pause * 1000);
    };

    const leaveWorld = () => {
        if(!active) return;
        const world = active;
        active = null;
        call(world, "leave");
    };

    const navigateTo = async (id, { updateHash = true, follow = false } = {}) => {

        const destination = byId.get(id);
        if(!destination){
            console.error(`[CoreFlow] navigateTo: destino desconhecido "${id}". Destinos: ${[...byId.keys()].join(", ")}.`);
            return false;
        }
        if(!enabled) return false;
        // a ordem mais recente vale: invalida a espera de um destino-filho pedido antes
        const order = ++orders;
        if(id === target || (id === current && target === null)) return true;

        // destino-filho: a viagem só começa com o mundo (e a passagem) prontos — a câmera nunca
        // chega à entrada antes deles. Preparado com antecedência, a espera é nula. Durante a
        // espera nada muda (sem evento, hash ou movimento); outra ordem a cancela; falha recusa.
        let child = null;
        if(destination.parent){
            const world = child = await loadWorld(destination);
            if(order !== orders) return false;
            if(!world){
                console.error(`[CoreFlow] navigateTo: "${id}" não pôde ser preparado; a viagem não começa.`);
                return false;
            }
            if(id === target || (id === current && target === null)) return true;
        }

        const midFlight = target !== null;
        const from = target || current;
        // viagem que envolve um destino-filho: segue a passagem a partir de onde a câmera está;
        // qualquer outra usa a rota de sempre (passageRoute devolve null)
        const passage = passageRoute({ byId, from: byId.get(from), current: byId.get(current), to: destination, midFlight, position: travel.position, route });
        // para na entrada só com voo (movimento reduzido corta até o destino)
        const gate = passage && passage.gate && child && !context.reducedMotion ? passage.gate : null;
        const trip = ++trips;
        target = id;
        leaveWorld();
        emit("coreflow:travelstart", { from, to: id, gate: !!gate });
        if(updateHash) history.pushState({ coreflow: id }, "", id === home.id ? window.location.pathname + window.location.search : `#${id}`);

        const ready = loadWorld(destination);
        if(gate){
            // aproximação → parada diante da boca aberta → travessia
            const still = () => trip === trips;
            await travel.to(gate.shot, gate.approach, gate.options);
            if(still()) await travel.wait(gate.hold);
            if(still()) await travel.to(destination.shot, gate.via, passage.options);
        }else{
            await travel.to(destination.shot, passage ? passage.via : route(byId.get(from), destination, midFlight), passage ? passage.options : null);
        }

        // outra ordem chegou durante o voo: esta viagem foi substituída
        if(target !== id) return false;
        current = id;
        target = null;
        emit("coreflow:arrive", { from, to: id });
        enterWorld(id, ready);
        preloadChildren(id);
        if(follow && destination.follow) followAfter(destination);
        return true;
    };

    const fromHash = () => {
        const id = decodeURIComponent(window.location.hash.slice(1)) || home.id;
        return byId.has(id) ? id : home.id;
    };

    window.addEventListener("popstate", () => navigateTo(fromHash(), { updateHash: false }));

    return {
        navigateTo,
        destinations,
        get current(){ return current; },
        get traveling(){ return target !== null; },
        // mundo já preparado de um destino (Promise<mundo | null>), ou null se ainda não carregado
        world(id){
            return mounted.get(id) || null;
        },
        // sistema do loop único: só o mundo ativo é atualizado (inativos não custam nada)
        update(dt, t){
            if(active) call(active, "update", dt, t);
        },
        // depois da câmera (main.js): o mundo ativo ajusta o que acompanha a pose final
        lateUpdate(dt, t){
            if(active) call(active, "lateUpdate", dt, t);
        },
        // liberada depois da entrada; um hash na URL leva direto ao destino
        enable(){
            enabled = true;
            const initial = fromHash();
            if(initial !== home.id) navigateTo(initial, { updateHash: false });
        }
    };
}
