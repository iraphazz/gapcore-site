// PLACA DO PONTO ZERO (ponte imagem → profundidade → 3D)
// O último frame do vídeo vira uma malha no espaço: cada vértice é empurrado ao longo do raio
// da câmera do ponto zero até a distância lida no mapa de profundidade (Depth Anything, offline).
// A cor é PROJETADA a partir dessa câmera (projective texturing), e não interpolada por UV:
// vista da pose zero, a placa reproduz o frame exatamente, qualquer que seja a profundidade.
// Quando a câmera sai da pose, a profundidade gera paralaxe real.
//
// Conversão para a cena 3D, em duas partes:
//   estação → frente esférica que nasce no núcleo (uReveal, em unidades do mundo). Dentro da
//             esfera a placa some e a geometria 3D já está ali; na frente, uma linha de energia
//             de espessura constante EM PIXELS (fwidth), nunca uma mancha.
//   fundo   → o espaço (tudo além de STATION_LIMIT do núcleo) esvazia de uma vez (uBackdrop).
// A placa é desenhada por cima de tudo (sem depth test): com uReveal = uBackdrop = 0 o quadro
// é só ela.

import * as THREE from "three";
import { DEPTH, FRAME, POSE_ZERO, COLORS } from "../config.js";

const STATION_LIMIT = 55; // u do núcleo: além disso é fundo espacial

function loadImage(src){
    return new Promise((resolve, reject) => {
        const image = new Image();
        image.decoding = "async";
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error(`[CoreFlow] Falha ao carregar "${src}".`));
        image.src = src;
    });
}

function readDepth(image){
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.drawImage(image, 0, 0);
    const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height);
    // amostragem bilinear em coordenadas normalizadas (u → direita, v → baixo)
    return (u, v) => {
        const x = Math.min(width - 1.001, Math.max(0, u * (width - 1)));
        const y = Math.min(height - 1.001, Math.max(0, v * (height - 1)));
        const x0 = Math.floor(x), y0 = Math.floor(y);
        const fx = x - x0, fy = y - y0;
        const at = (px, py) => data[(py * width + px) * 4] / 255;
        const top = at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx;
        const bottom = at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx;
        return top * (1 - fy) + bottom * fy;
    };
}

function distanceFromDisparity(d){
    return 1 / Math.max(DEPTH.a + DEPTH.b * d, 1 / DEPTH.far);
}

export async function createPlate({ renderer, segments }){

    const [frameImage, depthImage] = await Promise.all([loadImage(FRAME.image), loadImage(FRAME.depth)]);

    // câmera de projeção: exatamente a pose zero no quadro 16:9 original
    const projector = new THREE.PerspectiveCamera(POSE_ZERO.fov, FRAME.aspect, 0.5, 2400);
    projector.position.copy(POSE_ZERO.position);
    projector.lookAt(POSE_ZERO.target);
    projector.updateMatrixWorld(true);
    projector.updateProjectionMatrix();

    // malha: vértices sobre os raios do projetor, na distância do mapa de profundidade
    const [cols, rows] = segments;
    const sample = readDepth(depthImage);
    const tanY = Math.tan(THREE.MathUtils.degToRad(POSE_ZERO.fov) / 2);
    const tanX = tanY * FRAME.aspect;
    const positions = new Float32Array((cols + 1) * (rows + 1) * 3);
    const point = new THREE.Vector3();

    let i = 0;
    for(let row = 0; row <= rows; row++){
        const v = row / rows; // 0 = topo da imagem
        for(let col = 0; col <= cols; col++){
            const u = col / cols;
            const z = distanceFromDisparity(sample(u, v));
            point.set((u * 2 - 1) * tanX * z, (1 - v * 2) * tanY * z, -z).applyMatrix4(projector.matrixWorld);
            positions[i++] = point.x;
            positions[i++] = point.y;
            positions[i++] = point.z;
        }
    }

    const indices = [];
    for(let row = 0; row < rows; row++){
        for(let col = 0; col < cols; col++){
            const a = row * (cols + 1) + col;
            const b = a + 1;
            const c = a + cols + 1;
            const d = c + 1;
            indices.push(a, c, b, b, c, d);
        }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.computeBoundingSphere();

    const texture = new THREE.Texture(frameImage);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    texture.needsUpdate = true;

    const uniforms = {
        uFrame: { value: texture },
        uProjView: { value: new THREE.Matrix4().multiplyMatrices(projector.projectionMatrix, projector.matrixWorldInverse) },
        uCore: { value: POSE_ZERO.target.clone() },
        uReveal: { value: 0 },
        uRevealWidth: { value: 2.5 },
        uBackdrop: { value: 0 },
        uEdge: { value: new THREE.Color(COLORS.lavender) },
        uOpacity: { value: 1 }
    };

    const material = new THREE.ShaderMaterial({
        uniforms,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        toneMapped: false, // cores idênticas às do frame
        side: THREE.DoubleSide,
        vertexShader: /* glsl */`
            uniform mat4 uProjView;
            varying vec4 vProjected;
            varying vec3 vWorld;
            void main(){
                vec4 world = modelMatrix * vec4(position, 1.0);
                vWorld = world.xyz;
                vProjected = uProjView * world;
                gl_Position = projectionMatrix * viewMatrix * world;
            }
        `,
        fragmentShader: /* glsl */`
            uniform sampler2D uFrame;
            uniform vec3 uCore, uEdge;
            uniform float uReveal, uRevealWidth, uBackdrop, uOpacity;
            varying vec4 vProjected;
            varying vec3 vWorld;
            void main(){
                vec2 uv = vProjected.xy / vProjected.w * 0.5 + 0.5;
                vec4 color = texture2D(uFrame, uv);
                float d = distance(vWorld, uCore);
                // 1 = estação, 0 = fundo espacial (transição suave nas silhuetas)
                float station = 1.0 - smoothstep(${(STATION_LIMIT - 10).toFixed(1)}, ${(STATION_LIMIT + 10).toFixed(1)}, d);
                // estação: 1 fora da esfera (placa), 0 dentro (cena 3D)
                float keepStation = smoothstep(uReveal - uRevealWidth, uReveal, d);
                float keep = mix(1.0 - uBackdrop, keepStation, station);
                // linha da frente: ~1,5 px de espessura onde quer que esteja
                float pixel = max(fwidth(d), 1e-4);
                float edge = station * step(0.001, uReveal) * (1.0 - smoothstep(0.0, 1.5 * pixel, abs(d - uReveal)));
                gl_FragColor = vec4(mix(color.rgb, uEdge * 1.6, edge), max(keep, edge) * uOpacity);
                #include <colorspace_fragment>
            }
        `
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = 1000;
    mesh.frustumCulled = false;

    return {
        mesh,
        uniforms,
        update(){},
        dispose(){
            mesh.removeFromParent();
            geometry.dispose();
            material.dispose();
            texture.dispose();
        }
    };
}
