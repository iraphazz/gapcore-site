// TERMINAL DO CORE AUTOMATION — banco de quatro módulos físicos sob o terminal do braço direito
// Coordenadas locais do terminal (centro do corpo em anchors.right; corpo 7 × 5,2 × 5,6, ver
// hub/arms.js). Os anéis do terminal (raio 3,6 em x = −2,4 / 0 / 2,4) descem até y ≈ −3,9: o banco
// fica ABAIXO deles, pendurado em dois tirantes em x = ±3,1 (fora do alcance dos anéis) presos à
// base do corpo — nada atravessa a geometria existente e a silhueta do terminal fica intacta.
//
//   tirantes → trilho (faixa de luz + conduíte de dados) → 4 baias voltadas para a câmera do
//   destino. Cada baia: carcaça, tampa, moldura, tela, anel holográfico, faixa de status.
//
// Só materiais existentes (metais C1, energy, flow, dashRing): nenhum programa novo.
// As peças metálicas das baias (carcaça, tampa, moldura, botões) são instanciadas por tipo — 4
// chamadas de desenho para as quatro baias; telas e luzes ficam por baia (cada uma tem a sua
// intensidade de foco).
// Desdobramento: cada parte cresce a partir do seu ponto de fixação (tirantes a partir do corpo,
// trilho a partir do centro, baias a partir do trilho) — de escala zero, nada "aparece do nada".

import * as THREE from "three";
import { COLORS } from "../../../config.js";
import { box, beam, tube } from "../../hub/kit.js";

// ordem física da esquerda para a direita (como a câmera do destino vê)
export const MODULES = [
    { id: "workflow", color: COLORS.cyan },
    { id: "whatsapp", color: COLORS.lavender },
    { id: "scheduling", color: COLORS.ice },
    { id: "ai", color: COLORS.purple }
];

const BODY_BOTTOM = -2.6;
const STRUT_X = 3.1;
const STRUT_Z = 0.2;
const RAIL_Y = -5.6;          // topo do trilho em −5,48: bem abaixo do fundo dos anéis (−3,88)
const RAIL_Z = 0.9;
const RAIL_TOP = RAIL_Y + 0.12;
const BAY_X = [-2.4, -0.8, 0.8, 2.4];
const BAY_Z = 1.1;
const BAY_YAW = -0.55;        // baias giradas para a câmera do destino (que chega pela esquerda)
const BAY_HEIGHT = 1.4;

// realce de foco: módulo escolhido acende, os outros recuam
// (moderado: acima disso a tela estoura para branco e perde a cor do módulo)
const FOCUS_ON = 1.6;
const FOCUS_OFF = 0.55;

const placed = (mesh, x, y, z) => {
    mesh.position.set(x, y, z);
    return mesh;
};

// peças metálicas de uma baia, no espaço do corpo da baia (instanciadas por tipo, ver acima)
const BAY_PARTS = [
    { key: "housing", size: [1.25, BAY_HEIGHT, 1.0], material: "metal", at: [[0, 0, 0]] },
    { key: "cap", size: [1.35, 0.12, 1.1], material: "metalDark", at: [[0, BAY_HEIGHT / 2 + 0.06, 0]] },
    { key: "frame", size: [1.05, 1.1, 0.06], material: "metalDark", at: [[0, 0, 0.52]] },
    { key: "knobs", size: [0.14, 0.1, 0.06], material: "metalLight", at: [[-0.3, -0.55, 0.54], [0, -0.55, 0.54], [0.3, -0.55, 0.54]] }
];

function createBay(module, materials){
    // pivô na base (topo do trilho): a baia desdobra para cima a partir do trilho
    const bay = new THREE.Group();
    const body = new THREE.Group();
    body.position.y = BAY_HEIGHT / 2;
    body.rotation.y = BAY_YAW;
    bay.add(body);

    const screen = materials.energy({ color: module.color, intensity: 0, flicker: 0.05, speed: 0.6 });
    const halo = materials.dashRing({ color: module.color, inner: 0.16, outer: 0.24, segments: 12, duty: 0.6, spin: 0.03, intensity: 0 });
    const status = materials.energy({ color: module.color, intensity: 0, flicker: 0.12, speed: 1.4 });

    // tela fraca com um anel holográfico girando sobre ela; faixa de status embaixo
    body.add(
        placed(new THREE.Mesh(box(0.85, 0.5, 0.04), screen), 0, 0.18, 0.56),
        placed(new THREE.Mesh(new THREE.RingGeometry(0.16, 0.24, 40), halo), 0, 0.18, 0.585),
        placed(new THREE.Mesh(box(0.85, 0.07, 0.05), status), 0, -0.38, 0.56)
    );

    return {
        id: module.id,
        group: bay,
        body,
        // ponto de interação: frente da tela
        face: new THREE.Vector3(0, 0.18, 0.6),
        lights: [
            // tela = vidro escuro tingido: quem carrega a luz é o anel e a faixa de status
            { uniform: screen.uniforms.uIntensity, base: 0.2 },
            { uniform: halo.uniforms.uIntensity, base: 1.6 },
            { uniform: status.uniforms.uIntensity, base: 2.2 }
        ],
        materials: [screen, halo, status]
    };
}

export function createTerminal(materials){

    const group = new THREE.Group();
    group.name = "automation-terminal";

    // tirantes: pivô na base do corpo, crescem para baixo
    const length = BODY_BOTTOM - RAIL_Y;
    const conduitMaterial = materials.flow({ color: COLORS.cyan, repeat: 2, speed: -0.35, phase: 0.1 });
    const struts = [-1, 1].map((side) => {
        const strut = new THREE.Group();
        strut.position.set(side * STRUT_X, BODY_BOTTOM, STRUT_Z);
        strut.add(
            beam(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -length, 0), 0.16, materials.metalDark, 8),
            // sapata de fixação na base do corpo
            placed(new THREE.Mesh(box(0.7, 0.18, 0.7), materials.metal), 0, -0.09, 0)
        );
        return strut;
    });
    // conduíte de dados descendo pelo tirante esquerdo (pacotes cyan saindo do terminal)
    struts[0].add(tube(new THREE.Vector3(0.28, 0, 0), new THREE.Vector3(0.28, -length + 0.1, 0), 0.07, conduitMaterial, 8));

    // trilho: pivô no centro, abre para os lados
    const rail = new THREE.Group();
    rail.position.set(0, RAIL_Y, RAIL_Z);
    const railLight = materials.energy({ color: COLORS.lavender, intensity: 0, flicker: 0.1, speed: 0.8 });
    rail.add(
        new THREE.Mesh(box(6.8, 0.24, 2.4), materials.metal),
        placed(new THREE.Mesh(box(6.4, 0.06, 0.06), railLight), 0, 0, 1.22)
    );

    const bays = MODULES.map((module, i) => {
        const bay = createBay(module, materials);
        bay.group.position.set(BAY_X[i], RAIL_TOP, BAY_Z);
        return bay;
    });

    group.add(...struts, rail, ...bays.map((bay) => bay.group));

    // peças metálicas das quatro baias: uma InstancedMesh por tipo, matrizes = baia × corpo × peça
    const parts = BAY_PARTS.map((part) => {
        const mesh = new THREE.InstancedMesh(box(...part.size), materials[part.material], part.at.length * bays.length);
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        mesh.frustumCulled = false; // objeto pequeno; dispensa recalcular a esfera a cada desdobramento
        group.add(mesh);
        return { mesh, local: part.at.map((p) => new THREE.Matrix4().makeTranslation(...p)) };
    });
    const bayToGroup = new THREE.Matrix4();
    const partMatrix = new THREE.Matrix4();
    const writeParts = () => {
        bays.forEach((bay, b) => {
            // baia (posição + escala de desdobramento) × corpo (altura + giro), no espaço do terminal
            bay.group.updateMatrix();
            bay.body.updateMatrix();
            bayToGroup.multiplyMatrices(bay.group.matrix, bay.body.matrix);
            for(const part of parts){
                part.local.forEach((local, k) => {
                    partMatrix.multiplyMatrices(bayToGroup, local);
                    part.mesh.setMatrixAt(b * part.local.length + k, partMatrix);
                });
            }
        });
        for(const part of parts) part.mesh.instanceMatrix.needsUpdate = true;
    };
    writeParts();

    // pontos de interação de cada módulo (coordenadas locais do terminal, montagem completa)
    group.updateMatrixWorld(true);
    const faces = Object.fromEntries(bays.map((bay) => [bay.id, bay.body.localToWorld(bay.face.clone())]));

    const railLights = [{ uniform: railLight.uniforms.uIntensity, base: 1.4 }];
    const focus = Object.fromEntries(bays.map((bay) => [bay.id, 1]));
    let power = 0;

    const applyLights = () => {
        for(const light of railLights) light.uniform.value = light.base * power;
        for(const bay of bays){
            for(const light of bay.lights) light.uniform.value = light.base * power * focus[bay.id];
        }
    };

    return {
        group,
        faces,
        ids: bays.map((bay) => bay.id),
        // estado de montagem: cada parte de 0 (recolhida) a 1 (montada) + luzes (0 a 1)
        setDeploy({ struts: s, rail: r, bays: b, power: p }){
            for(const strut of struts) strut.scale.y = Math.max(s, 1e-4);
            rail.scale.x = Math.max(r, 1e-4);
            bays.forEach((bay, i) => bay.group.scale.setScalar(Math.max(b[i], 1e-4)));
            writeParts();
            power = p;
            applyLights();
        },
        // fator de foco por módulo (1 = neutro); aplicado junto com a energia das luzes
        setFocus(factors){
            Object.assign(focus, factors);
            applyLights();
        },
        focusFactors: (id) => Object.fromEntries(bays.map((bay) => [bay.id, id === null ? 1 : (bay.id === id ? FOCUS_ON : FOCUS_OFF)])),
        dispose(){
            group.traverse((object) => {
                if(object.isMesh) object.geometry.dispose();
            });
            // só os materiais criados aqui; os metais são compartilhados com a estação
            for(const material of [conduitMaterial, railLight, ...bays.flatMap((bay) => bay.materials)]) material.dispose();
            group.removeFromParent();
        }
    };
}
