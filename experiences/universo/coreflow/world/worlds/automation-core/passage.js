// PASSAGEM DO AUTOMATION CORE (fase A1) — a bateria como entrada física, em blocos
// Coordenadas locais do terminal do braço direito (centro do corpo = origem; arms.js):
//   casca (camada 0)    → o corpo com uma boca redonda na face +X, idêntico por fora ao original;
//                         substitui o original desde o prepare (a face +X fica de costas para toda
//                         pose fora da viagem ao Core: a troca não aparece). Sem tampa: a boca fica
//                         aberta, com aro metálico fixo e anel de luz roxa.
//   tubo (camadas 0 e 1)→ furo + túnel: UM tubo redondo da boca da bateria até a câmara, a MESMA
//                         superfície nos dois lados da troca de camada — trocar não muda nada em
//                         volta da câmera. O trecho fora do corpo só existe com a câmera dentro da
//                         passagem (de fora, um tubo visto por dentro mostraria a parede do fundo).
//   membrana (0 e 1)    → plano luminoso opaco dentro do furo; a troca de camada acontece nela
//                         (portal.js): o que muda entre as camadas (o mundo além da boca) fica atrás dela
//   câmara (camada 1)   → provisória, no fim do túnel (a sala é a A2)
// Movimento reduzido: a câmera só corta (nunca atravessa); a boca aberta é a mesma.

import * as THREE from "three";
import { COLORS } from "../../../config.js";
import { instances } from "../../hub/kit.js";
import { INTERIOR } from "../../portal.js";

// corpo da bateria: box(7, 5.2, 5.6) em arms.js
const HALF = { x: 3.5, y: 2.6, z: 2.8 };
const SIZE = { x: 7, y: 5.2, z: 5.6 };
const RADIUS = 1.5;               // furo e túnel
const SIDES = 24;                 // lados do tubo (furo e túnel)
// bocas redondas (face +X da casca e painel da câmara) um pouco menores que o polígono inscrito do
// tubo: a face sempre cobre a borda do tubo, sem frestas entre os dois polígonos
const OPENING = RADIUS * Math.cos(Math.PI / SIDES) * 0.995;
const BORE_END = -3.0;            // último anel do furo sempre visível: bem dentro do corpo (face −X em
                                  // −3,5; colar e soquete da estação entram até −3,4)
const INNER_REACH = 0.98;         // do lado de dentro, a faixa não sai do corpo: fora dele o exterior
                                  // desenharia o braço da estação em volta da câmera
const MEMBRANE_X = -2.45;         // membrana: a troca de camada acontece aqui
const MEMBRANE_SIZE = 3.6;        // cobre o furo; as sobras ficam dentro da casca
const NEAR = 0.5;                 // corte de proximidade da câmera (rig.js)
const BAND = NEAR + 0.05;         // margem sobre o corte de proximidade
const MAX_REACH = 2;              // do lado de fora, a faixa nunca vai além disto (furo dentro do corpo)
const SECTION = 1.75;             // seção do furo em que a membrana decide
const RIB_SPACING = 1.6;
// aro da boca: raio externo (OPENING + 2 × RIM) abaixo da meia-altura do corpo (2,6): de trás, o
// corpo o esconde
const RIM = 0.12;
// câmara provisória (a sala é a A2)
const CHAMBER = { x: -8, z: -24, floor: -19.5, height: 8, radius: 9 };
const GAP = Math.asin((RADIUS + 0.25) / CHAMBER.radius); // meia-abertura da parede para o túnel

// Casca do corpo: as 5 faces sem boca são os MESMOS triângulos do BoxGeometry original (mesmos
// vértices, mesma diagonal, mesma ordem): a imagem não muda. Só a face +X — virada para fora,
// na ponta do braço — é refeita com uma boca redonda, e a textura segue a regra do BoxGeometry
// (buildPlane da face +X: u = (−z + W/2)/W, v = 1 − (−y + H/2)/H), caindo no mesmo ladrilho.
function shellGeometry(){
    const box = new THREE.BoxGeometry(SIZE.x, SIZE.y, SIZE.z).toNonIndexed();
    const FACE_VERTICES = 6; // grupo 0 do BoxGeometry = face +X (2 triângulos)
    const positions = Array.from(box.attributes.position.array.slice(FACE_VERTICES * 3));
    const normals = Array.from(box.attributes.normal.array.slice(FACE_VERTICES * 3));
    const uvs = Array.from(box.attributes.uv.array.slice(FACE_VERTICES * 2));
    box.dispose();

    // face +X com a boca: a forma é desenhada no plano (z, y) da face
    const shape = new THREE.Shape();
    shape.moveTo(-HALF.z, -HALF.y);
    shape.lineTo(HALF.z, -HALF.y);
    shape.lineTo(HALF.z, HALF.y);
    shape.lineTo(-HALF.z, HALF.y);
    shape.closePath();
    const mouth = new THREE.Path();
    mouth.absarc(0, 0, OPENING, 0, Math.PI * 2, false);
    shape.holes.push(mouth);
    const face = new THREE.ShapeGeometry(shape, 48);
    const flat = face.attributes.position;
    const index = face.index.array;
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    const toFace = (i, out) => out.set(HALF.x, flat.getY(i), flat.getX(i));
    for(let i = 0; i < index.length; i += 3){
        toFace(index[i], a);
        toFace(index[i + 1], b);
        toFace(index[i + 2], c);
        // sentido do triângulo com a normal para +X
        const ordered = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).x >= 0 ? [a, b, c] : [a, c, b];
        for(const p of ordered){
            positions.push(p.x, p.y, p.z);
            normals.push(1, 0, 0);
            uvs.push((-p.z + HALF.z) / SIZE.z, 1 - (-p.y + HALF.y) / SIZE.y);
        }
    }
    face.dispose();

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geometry.computeBoundingSphere();
    return geometry;
}

// superfície vista por dentro: inverte o sentido dos triângulos e as normais (sem BackSide, que
// criaria outra variante de programa para os metais)
function inward(geometry){
    const index = geometry.index.array;
    for(let i = 0; i < index.length; i += 3){
        const swap = index[i + 1];
        index[i + 1] = index[i + 2];
        index[i + 2] = swap;
    }
    const normal = geometry.attributes.normal.array;
    for(let i = 0; i < normal.length; i++) normal[i] = -normal[i];
    return geometry;
}

// trecho [a, b] de uma curva, reparametrizado em [0, 1]
class SubCurve extends THREE.Curve {
    constructor(curve, a, b){
        super();
        this.curve = curve;
        this.a = a;
        this.b = b;
    }
    getPoint(t, target = new THREE.Vector3()){
        return this.curve.getPoint(this.a + (this.b - this.a) * t, target);
    }
}

export function createPassage({ scene, materials, terminal, points, shot }){

    terminal.group.updateWorldMatrix(true, false);
    const toWorld = terminal.group.matrixWorld.clone();
    const toLocal = toWorld.clone().invert();
    const local = (p) => p.clone().applyMatrix4(toLocal);
    const created = { geometries: [], materials: [] };
    const keep = (item, list) => {
        list.push(item);
        return item;
    };
    const group = (name) => {
        const g = new THREE.Group();
        g.name = name;
        g.matrixAutoUpdate = false;
        g.matrix.copy(toWorld);
        return g;
    };

    // a curva da câmera, da boca da bateria até a pose da câmara: furo e túnel seguem ESTA curva
    const path = points.map(local);
    const start = path.findIndex((p) => p.x <= HALF.x + 2);
    const control = [...path.slice(start), local(shot.position)];
    const curve = new THREE.CatmullRomCurve3(control, false, "centripetal");
    const at = new THREE.Vector3();
    // primeiro parâmetro em que a curva passa do limite (x e z só decrescem a partir da boca)
    const first = (axis, limit, from = 0) => {
        let t = from;
        for(; t <= 1; t += 0.0005) if(curve.getPoint(t, at)[axis] <= limit) break;
        return Math.min(t, 1);
    };
    const mouthT = first("x", HALF.x);
    const membraneT = first("x", MEMBRANE_X);
    const wallEdgeZ = CHAMBER.z + CHAMBER.radius * Math.cos(GAP);
    const panelZ = wallEdgeZ + 0.02;
    const tunnelEndT = first("z", panelZ - 0.4, membraneT); // entra um pouco na câmara

    // UM tubo só, da boca da bateria até a câmara, dividido pelo índice em furo (dentro do corpo,
    // sempre) e túnel (fora do corpo, só com a câmera na passagem): mesmos vértices no anel da divisão
    const TUBE_SEGMENTS = 200;
    const tubeCurve = new SubCurve(curve, mouthT, tunnelEndT);
    const tubeGeometry = keep(inward(new THREE.TubeGeometry(tubeCurve, TUBE_SEGMENTS, RADIUS, SIDES, false)), created.geometries);
    // anel da divisão: o último ainda bem dentro do corpo
    const lengths = tubeCurve.getLengths(TUBE_SEGMENTS);
    let inner = 1;
    while(inner < TUBE_SEGMENTS - 2 && tubeCurve.getPointAt((inner + 1) / TUBE_SEGMENTS).x >= BORE_END) inner++;
    const split = (from, to) => {
        const g = new THREE.BufferGeometry();
        for(const name of ["position", "normal", "uv"]) g.setAttribute(name, tubeGeometry.attributes[name]);
        g.setIndex(Array.from(tubeGeometry.index.array.slice(from * SIDES * 6, to * SIDES * 6)));
        g.computeBoundingSphere();
        return keep(g, created.geometries);
    };
    const boreGeometry = split(0, inner);
    const tunnelGeometry = split(inner, TUBE_SEGMENTS);

    // ---- casca aberta, aro, furo e membrana (no lugar do corpo original desde o prepare) ----

    const twin = group("automation-core-twin");

    const shell = new THREE.Mesh(keep(shellGeometry(), created.geometries), terminal.body.material);
    shell.position.copy(terminal.body.position);
    shell.quaternion.copy(terminal.body.quaternion);
    shell.scale.copy(terminal.body.scale);

    // boca aberta: aro metálico fixo rente à face +X e, logo à frente, um anel de luz roxa
    const rim = new THREE.Mesh(keep(new THREE.TorusGeometry(OPENING + RIM, RIM, 10, 48), created.geometries), materials.metalLight);
    rim.rotation.y = Math.PI / 2;
    rim.position.x = HALF.x;
    const mouthGlowMaterial = keep(materials.energy({ color: COLORS.purple, intensity: 2.4, flicker: 0.15, speed: 1.1 }), created.materials);
    const mouthGlow = new THREE.Mesh(keep(new THREE.TorusGeometry(OPENING + 0.02, 0.045, 6, 48), created.geometries), mouthGlowMaterial);
    mouthGlow.rotation.y = Math.PI / 2;
    mouthGlow.position.x = HALF.x + RIM;

    // furo: o mesmo nos dois lados da troca
    const bore = new THREE.Mesh(boreGeometry, terminal.body.material);
    bore.layers.enable(INTERIOR);
    // túnel e nervuras: fora do corpo, só com a câmera dentro da passagem (ver zone.frame)
    const tunnelGroup = new THREE.Group();
    tunnelGroup.name = "automation-core-tunnel";
    tunnelGroup.visible = false;
    const tunnel = new THREE.Mesh(tunnelGeometry, materials.metalDark);

    // campo de energia ciano, não um clarão: a travessia não estoura a tela para branco
    const membraneMaterial = keep(materials.energy({ color: COLORS.cyan, intensity: 0.75, flicker: 0, speed: 0 }), created.materials);
    const membraneGeometry = keep(new THREE.PlaneGeometry(MEMBRANE_SIZE, MEMBRANE_SIZE), created.geometries);
    const membrane = [Math.PI / 2, -Math.PI / 2].map((yaw) => {
        const mesh = new THREE.Mesh(membraneGeometry, membraneMaterial);
        mesh.position.x = MEMBRANE_X;
        mesh.rotation.y = yaw; // +π/2: face para +X (exterior); −π/2: face para −X (interior)
        mesh.layers.enable(INTERIOR);
        return mesh;
    });

    twin.add(shell, rim, mouthGlow, bore, tunnelGroup, ...membrane);
    scene.add(twin);
    terminal.body.visible = false;

    // ---- interior (camada 1): túnel + câmara provisória ----

    const interior = group("automation-core-interior");

    const tunnelCurve = new SubCurve(curve, membraneT, tunnelEndT); // volume interno

    // nervuras de luz ao longo do túnel (fora do corpo)
    const ribMaterial = keep(materials.energy({ color: COLORS.cyan, intensity: 2, flicker: 0.2, speed: 1.6 }), created.materials);
    const tubeLength = lengths[TUBE_SEGMENTS];
    const ribs = [];
    const tangent = new THREE.Vector3();
    const zAxis = new THREE.Vector3(0, 0, 1);
    for(let s = lengths[inner] + 1.2; s < tubeLength - 0.5; s += RIB_SPACING){
        const u = s / tubeLength;
        const position = tubeCurve.getPointAt(u);
        tubeCurve.getTangentAt(u, tangent);
        ribs.push({ position, rotation: new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(zAxis, tangent)) });
    }
    const ribGeometry = keep(new THREE.TorusGeometry(RADIUS - 0.06, 0.04, 6, 48), created.geometries);
    const ribMesh = instances(ribGeometry, ribMaterial, ribs, { phases: (i) => i * 0.13 });
    created.geometries.push(ribMesh.geometry); // instances() clona a geometria quando há fases

    // câmara
    const wallGeometry = keep(inward(new THREE.CylinderGeometry(CHAMBER.radius, CHAMBER.radius, CHAMBER.height, 72, 1, true, GAP, Math.PI * 2 - 2 * GAP)), created.geometries);
    const wall = new THREE.Mesh(wallGeometry, materials.metalDark);
    wall.position.set(CHAMBER.x, CHAMBER.floor + CHAMBER.height / 2, CHAMBER.z);

    // piso e teto passam por baixo da parede: sem emenda entre os polígonos (lados em ângulos diferentes)
    const discGeometry = keep(new THREE.CircleGeometry(CHAMBER.radius + 0.4, 72), created.geometries);
    const floor = new THREE.Mesh(discGeometry, materials.metal);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(CHAMBER.x, CHAMBER.floor, CHAMBER.z);
    const ceiling = new THREE.Mesh(discGeometry, materials.metalDark);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(CHAMBER.x, CHAMBER.floor + CHAMBER.height, CHAMBER.z);

    // painel que fecha a fenda da parede, com o furo do túnel (centro = eixo do túnel no plano)
    curve.getPoint(first("z", panelZ, membraneT), at);
    const panelWidth = 2 * CHAMBER.radius * Math.sin(GAP) + 0.6;
    const shape = new THREE.Shape();
    shape.moveTo(-panelWidth / 2, -CHAMBER.height / 2);
    shape.lineTo(panelWidth / 2, -CHAMBER.height / 2);
    shape.lineTo(panelWidth / 2, CHAMBER.height / 2);
    shape.lineTo(-panelWidth / 2, CHAMBER.height / 2);
    shape.closePath();
    const hole = new THREE.Path();
    // o painel é girado 180° em Y: o x da forma é o −x local
    hole.absarc(-(at.x - CHAMBER.x), at.y - (CHAMBER.floor + CHAMBER.height / 2), OPENING, 0, Math.PI * 2, false);
    shape.holes.push(hole);
    const panelGeometry = keep(new THREE.ShapeGeometry(shape, 48), created.geometries);
    const panelUv = panelGeometry.attributes.uv;
    for(let i = 0; i < panelUv.count; i++){
        panelUv.setXY(i, panelUv.getX(i) / panelWidth + 0.5, panelUv.getY(i) / CHAMBER.height + 0.5);
    }
    const panel = new THREE.Mesh(panelGeometry, materials.metalDark);
    panel.rotation.y = Math.PI; // face para dentro da câmara (−Z)
    panel.position.set(CHAMBER.x, CHAMBER.floor + CHAMBER.height / 2, panelZ);

    // marcações provisórias: anel no piso, bloco central, faixa de luz na parede
    const ringMaterial = keep(materials.energy({ color: COLORS.cyan, intensity: 2.4, flicker: 0.1, speed: 0.8 }), created.materials);
    const ring = new THREE.Mesh(keep(new THREE.RingGeometry(2.6, 2.78, 72), created.geometries), ringMaterial);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(CHAMBER.x, CHAMBER.floor + 0.02, CHAMBER.z);
    const block = new THREE.Mesh(keep(new THREE.BoxGeometry(1.4, 2.6, 1.4), created.geometries), materials.metal);
    block.position.set(CHAMBER.x, CHAMBER.floor + 1.3, CHAMBER.z);
    const bandMaterial = keep(materials.energy({ color: COLORS.lavender, intensity: 1.8, flicker: 0.1, speed: 0.7 }), created.materials);
    const band = new THREE.Mesh(keep(new THREE.BoxGeometry(1.48, 0.08, 1.48), created.geometries), bandMaterial);
    band.position.set(CHAMBER.x, CHAMBER.floor + 2.1, CHAMBER.z);
    const glow = new THREE.Mesh(keep(new THREE.TorusGeometry(CHAMBER.radius - 0.08, 0.04, 6, 128), created.geometries), bandMaterial);
    glow.rotation.x = Math.PI / 2;
    glow.position.set(CHAMBER.x, CHAMBER.floor + CHAMBER.height - 0.6, CHAMBER.z);

    tunnelGroup.add(tunnel, ribMesh);
    tunnelGroup.traverse((object) => object.layers.enable(INTERIOR));
    interior.add(wall, floor, ceiling, panel, ring, block, band, glow);
    interior.traverse((object) => object.layers.set(INTERIOR));
    scene.add(interior);

    // volume interno (reclassificação depois de um corte): furo além da membrana, túnel e câmara
    const samples = Array.from({ length: 200 }, (_, i) => tunnelCurve.getPointAt(i / 199));
    const inside = (p) => {
        if(p.x < MEMBRANE_X && p.x > -HALF.x && Math.hypot(p.y, p.z) < RADIUS) return true;
        const dx = p.x - CHAMBER.x;
        const dz = p.z - CHAMBER.z;
        if(dx * dx + dz * dz < CHAMBER.radius * CHAMBER.radius && p.y > CHAMBER.floor && p.y < CHAMBER.floor + CHAMBER.height) return true;
        if(p.x > MEMBRANE_X) return false;
        return samples.some((s) => s.distanceToSquared(p) < RADIUS * RADIUS);
    };

    // ---- zona do portal ----

    const point = new THREE.Vector3();
    const direction = new THREE.Vector3();
    const zone = {
        frame({ position, forward, interior: wasInterior, jumped }){
            point.copy(position).applyMatrix4(toLocal);
            direction.copy(forward).transformDirection(toLocal);
            let decision;
            const inSection = Math.abs(point.y) < SECTION && Math.abs(point.z) < SECTION && point.x > MEMBRANE_X - 2 && point.x < HALF.x + 0.5;
            if(inSection){
                const d = point.x - MEMBRANE_X;
                // perto da membrana vale para onde a câmera olha: o corte de proximidade a alcança a
                // BAND / |cos| do plano (mais cedo olhando em diagonal). De lado, sem "para dentro"
                // claro, e fora da faixa: o lado da membrana em que a câmera está.
                // o plano de proximidade corta a membrana primeiro na borda do furo: profundidade
                // d·cosθ − R·senθ. A troca acontece antes disso, com a membrana inteira na tela.
                const facing = Math.abs(direction.x);
                const lateral = Math.sqrt(Math.max(0, 1 - facing * facing));
                const reach = Math.min(d < 0 ? INNER_REACH : MAX_REACH, (BAND + RADIUS * lateral) / Math.max(facing, 0.5));
                decision = Math.abs(d) < reach && facing > 0.3 ? direction.x < 0 : d < 0;
            }else if(jumped){
                decision = inside(point);
            }
            const interiorNow = decision === undefined ? wasInterior : decision;
            // túnel fora do corpo: só com a câmera dentro da passagem
            tunnelGroup.visible = inSection || interiorNow;
            return decision;
        }
    };

    return {
        zone,
        twin,
        interior,
        dispose(){
            terminal.body.visible = true;
            twin.removeFromParent();
            interior.removeFromParent();
            // só o que foi criado aqui: os metais são da estação
            for(const geometry of created.geometries) geometry.dispose();
            for(const material of created.materials) material.dispose();
        }
    };
}
