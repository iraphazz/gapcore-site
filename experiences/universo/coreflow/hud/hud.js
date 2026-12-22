// HUD — interface de navegação integrada ao mundo
// Identificação discreta do local atual (índice, nome, status) + marcadores dos destinos.
// Escuta os eventos da navegação; não conhece câmera nem cena além do que os marcadores projetam.
// Painel dos módulos (module-panel.js): ligado quando um mundo termina de montar, solto em
// qualquer viagem.
// Aparece só depois da entrada (a primeira impressão é a cena, sem interface por cima).

import { createMarkers } from "./markers.js";
import { createModulePanel } from "./module-panel.js";
import { createHoloOverlay } from "./holo-overlay.js";

export function createHud({ root, destinations, camera, frame, navigation, reducedMotion }){

    const index = root.querySelector(".cf-hud-index");
    const title = root.querySelector(".cf-hud-title");
    const status = root.querySelector(".cf-hud-status-text");
    const byId = new Map(destinations.map((d) => [d.id, d]));

    const markers = createMarkers({
        container: root.querySelector(".cf-markers"),
        // destinos escondidos (Automation Core) não têm marcador: entra-se pelo Automation
        // (o clique pede `follow`: um destino com continuação segue sozinho depois da chegada)
        destinations: destinations.filter((destination) => !destination.hidden),
        camera,
        onSelect: (id) => navigation.navigateTo(id, { follow: true })
    });

    const modules = createModulePanel({ root, camera, frame, reducedMotion });
    // painéis holográficos do Automation Core (holo-overlay.js): mesmo ciclo do painel dos módulos
    const holo = createHoloOverlay({ root, camera });

    const show = (destination, state) => {
        index.textContent = `[${destination.index}]`;
        title.textContent = destination.label;
        status.textContent = state || destination.status;
        root.dataset.status = state ? "transit" : destination.status.toLowerCase().replace(/\s+/g, "-");
    };

    show(byId.get(navigation.current));
    markers.setCurrent(navigation.current);

    window.addEventListener("coreflow:travelstart", (event) => {
        show(byId.get(event.detail.to), "IN TRANSIT");
        markers.setCurrent(null);
        modules.detach();
        holo.detach();
        root.classList.add("is-traveling");
    });

    window.addEventListener("coreflow:arrive", (event) => {
        show(byId.get(event.detail.to));
        markers.setCurrent(event.detail.to);
        root.classList.remove("is-traveling");
    });

    // mundo montado: só vale se o visitante ainda está parado nele
    window.addEventListener("coreflow:world-ready", (event) => {
        const { id, world } = event.detail;
        if(navigation.current === id && !navigation.traveling){
            modules.attach(world);
            holo.attach(world);
        }
    });

    return {
        modules,
        holo,
        reveal(){
            root.hidden = false;
            // um quadro depois, para a transição de entrada do CSS acontecer
            requestAnimationFrame(() => root.classList.add("is-visible"));
            if(reducedMotion) root.classList.add("is-visible");
        },
        update(){
            if(root.hidden) return;
            markers.update();
            modules.update();
            holo.update();
        }
    };
}
