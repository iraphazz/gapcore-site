// VIAGEM CINEMATOGRÁFICA
// A trajetória inteira é definida antes de começar; o tempo só a percorre.
//   posição → CatmullRom (centrípeta) pela pose atual, pontos de passagem e chegada
//   olhar   → sai do alvo atual, passa a olhar PARA ONDE A CÂMERA VAI (um pouco à frente na
//             curva) e, perto do fim, assenta no alvo do destino
//   tempo   → um único tween 0→1 com aceleração e desaceleração (power2.inOut)
//   corpo   → roll proporcional à curva lateral, FOV abre levemente na velocidade máxima,
//             drift/parallax recolhem durante o voo
// Uma nova viagem durante outra parte da pose ATUAL: nunca há salto.
// Opções por viagem (ex.: o túnel do Automation Core): sem opções, valem exatamente os valores abaixo.
// Movimento reduzido: corte suave curto (véu escuro), sem voo.

import * as THREE from "three";

const LOOK_AHEAD = 0.07;      // fração da curva à frente para onde a câmera olha
const DESTINATION_PULL = 0.25; // quanto o destino puxa o olhar durante todo o voo
const AHEAD_RESPONSE = 1.5;   // 1/s — inércia do "olhar para a frente"
const BANK = 0.075;           // rad de roll por unidade de curvatura lateral
const FOV_KICK = 5;           // graus a mais no meio da viagem
// padrões = comportamento de toda viagem; uma viagem pode trocar alguns valores só para ela
const DEFAULTS = Object.freeze({
    bank: BANK,
    fovKick: FOV_KICK,
    lookAhead: LOOK_AHEAD,
    aheadResponse: AHEAD_RESPONSE,
    pull: DESTINATION_PULL,
    settle: [0.62, 0.98],                   // trecho (u) em que o olhar assenta no alvo do destino
    flight: { drift: 0.25, parallax: 0.2 }, // respiração durante o voo
    arrive: { drift: 1, parallax: 1 },      // respiração na chegada
    arrival: [0.7, 0.35],                   // início e duração (frações do voo) da volta à respiração
    timing: [3, 0.05, 3.6, 9]               // duração: base + s/u × comprimento, entre mínimo e máximo
});
const withDefaults = (options) => ({
    ...DEFAULTS,
    ...options,
    flight: { ...DEFAULTS.flight, ...(options && options.flight) },
    arrive: { ...DEFAULTS.arrive, ...(options && options.arrive) }
});
const smoothstep = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
};

// interpolação esférica entre duas direções unitárias (setFromUnitVectors trata as opostas)
const IDENTITY = new THREE.Quaternion();
const turnFull = new THREE.Quaternion();
const turnPart = new THREE.Quaternion();
function slerpDirection(from, to, t, out){
    turnFull.setFromUnitVectors(from, to);
    turnPart.slerpQuaternions(IDENTITY, turnFull, t);
    return out.copy(from).applyQuaternion(turnPart);
}

export function createTravel({ rig, stage, reducedMotion }){

    const gsap = window.gsap;
    let active = null;
    let settle = null; // resolve da viagem em curso: interrompida, ela termina (sem ficar pendente)
    let veil = null;

    const kill = () => {
        if(active){
            active.kill();
            active = null;
        }
        if(settle){
            const resolve = settle;
            settle = null;
            resolve();
        }
    };

    const finish = (resolve) => () => {
        active = null;
        settle = null;
        resolve();
    };

    const cut = (shot) => new Promise((resolve) => {
        if(!veil){
            veil = document.createElement("div");
            veil.className = "cf-veil";
            stage.appendChild(veil);
        }
        kill();
        settle = resolve;
        active = gsap.timeline({ onComplete: finish(resolve) })
            .to(veil, { opacity: 1, duration: 0.3, ease: "power1.in" })
            .call(() => {
                rig.shot.position.copy(shot.position);
                rig.shot.target.copy(shot.target);
                rig.shot.fov = shot.fov;
                rig.shot.roll = 0;
            })
            .to(veil, { opacity: 0, duration: 0.45, ease: "power1.out" });
    });

    const fly = (shot, via, options) => new Promise((resolve) => {

        const o = withDefaults(options);
        kill();
        settle = resolve;

        const fromTarget = rig.shot.target.clone();
        const fromFov = rig.shot.fov;
        const fromRoll = rig.shot.roll;
        const path = new THREE.CatmullRomCurve3([rig.shot.position.clone(), ...via, shot.position.clone()], false, "centripetal");
        const length = path.getLength();
        const duration = THREE.MathUtils.clamp(o.timing[0] + length * o.timing[1], o.timing[2], o.timing[3]);

        const ahead = new THREE.Vector3();
        const look = new THREE.Vector3();
        const dirFrom = new THREE.Vector3();
        const dirTo = new THREE.Vector3();
        const desiredAhead = new THREE.Vector3();
        // começa olhando para onde a câmera já olha: a inércia parte do repouso
        const dirAhead = new THREE.Vector3().subVectors(fromTarget, rig.shot.position).normalize();
        let lastTime = performance.now();
        const tangent = new THREE.Vector3();
        const nextTangent = new THREE.Vector3();
        const state = { u: 0 };

        active = gsap.timeline({ onComplete: finish(resolve) })
            .to(rig.motion, { ...o.flight, duration: duration * 0.3, ease: "sine.inOut" }, 0)
            .to(state, {
                u: 1,
                duration,
                ease: "power2.inOut",
                onUpdate: () => {
                    const u = state.u;
                    path.getPointAt(u, rig.shot.position);

                    // olhar: alvo atual → frente da trajetória (sempre com parte do destino no
                    // quadro, para nunca encarar o vazio) → alvo do destino.
                    // Interpola DIREÇÕES (slerp), não pontos: o ponto de olhar nunca atravessa a
                    // câmera, então não há giro brusco mesmo entre direções opostas.
                    path.getPointAt(Math.min(1, u + o.lookAhead), ahead);
                    if(u + o.lookAhead > 1) ahead.add(path.getTangentAt(1, tangent).multiplyScalar((u + o.lookAhead - 1) * length));
                    const position = rig.shot.position;
                    dirFrom.subVectors(fromTarget, position).normalize();
                    // "olhar para a frente" com inércia de operador: curvas fechadas da trajetória
                    // não viram chicotadas de câmera (o peso desta componente vai a zero no fim)
                    const now = performance.now();
                    const dt = Math.min(0.1, (now - lastTime) / 1000);
                    lastTime = now;
                    desiredAhead.subVectors(ahead, position);
                    // trajetória de comprimento ~0 (redirecionamento imediato): mantém a direção
                    if(desiredAhead.lengthSq() > 1e-8){
                        slerpDirection(dirAhead, desiredAhead.normalize(), 1 - Math.exp(-dt * o.aheadResponse), dirAhead);
                    }
                    dirTo.subVectors(shot.target, position);
                    const reach = THREE.MathUtils.lerp(fromTarget.distanceTo(position), dirTo.length(), u);
                    dirTo.normalize();
                    // (o puxão cresce junto com a saída do alvo atual: em u = 0 o olhar é exatamente o de antes)
                    const leave = smoothstep(0, 0.22, u);
                    const pull = o.pull * leave;
                    slerpDirection(dirFrom, dirAhead, leave, look);
                    slerpDirection(look, dirTo, pull + (1 - pull) * smoothstep(o.settle[0], o.settle[1], u), look);
                    rig.shot.target.copy(position).addScaledVector(look, reach);

                    // inclinação na curva: mudança de direção no plano horizontal
                    path.getTangentAt(Math.max(0, u - 0.02), tangent);
                    path.getTangentAt(Math.min(1, u + 0.02), nextTangent);
                    const turn = tangent.x * nextTangent.z - tangent.z * nextTangent.x;
                    const bank = THREE.MathUtils.clamp(turn * o.bank * 40, -0.12, 0.12);
                    const envelope = Math.sin(Math.PI * u);
                    rig.shot.roll = fromRoll * (1 - u) + bank * envelope;

                    rig.shot.fov = THREE.MathUtils.lerp(fromFov, shot.fov, smoothstep(0, 1, u)) + o.fovKick * envelope * envelope;
                }
            }, 0)
            // na chegada, volta ao estado de exploração (vale também se esta viagem interrompeu outra)
            .to(rig.motion, { ...o.arrive, duration: duration * o.arrival[1], ease: "sine.inOut" }, duration * o.arrival[0]);
    });

    // parada na pose atual (ex.: diante da boca do Automation Core): a respiração continua como a
    // chegada a deixou; uma nova viagem a interrompe e ela termina (sem ficar pendente)
    const wait = (seconds) => new Promise((resolve) => {
        kill();
        settle = resolve;
        active = gsap.delayedCall(seconds, finish(resolve));
    });

    return {
        get busy(){ return !!active; },
        // pose-base atual da câmera (a rota da passagem parte dela)
        get position(){ return rig.shot.position; },
        // movimento reduzido: corte com véu, como sempre (trajetória e opções não se aplicam)
        to(shot, via = [], options = null){
            return reducedMotion ? cut(shot) : fly(shot, via, options);
        },
        wait,
        cancel: kill
    };
}
