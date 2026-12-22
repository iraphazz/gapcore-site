// AMBIENTE ESPACIAL
//   céu     → esfera com névoa roxa muito escura (shader, sem textura)
//   estrelas→ um único Points estático, cintilação sutil na GPU
//   poeira  → um único Points próximo, deriva calculada no vertex shader
//   rochas  → 3 geometrias-base em InstancedMesh (poucas draw calls), rotação lenta
// Grandes áreas escuras: o fundo nunca compete com a estação.

import * as THREE from "three";
import { COLORS } from "../config.js";
import { random } from "./random.js";
import { capacity } from "../core/quality.js";

function createSky(){
    const material = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
            uHaze: { value: new THREE.Color(0x170d2a) },
            uDeep: { value: new THREE.Color(0x050409) }
        },
        vertexShader: /* glsl */`
            varying vec3 vDir;
            void main(){
                vDir = normalize(position);
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: /* glsl */`
            uniform vec3 uHaze, uDeep;
            varying vec3 vDir;
            float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
            float noise(vec3 p){
                vec3 i = floor(p), f = fract(p);
                f = f * f * (3.0 - 2.0 * f);
                float n000 = hash(i), n100 = hash(i + vec3(1,0,0)), n010 = hash(i + vec3(0,1,0)), n110 = hash(i + vec3(1,1,0));
                float n001 = hash(i + vec3(0,0,1)), n101 = hash(i + vec3(1,0,1)), n011 = hash(i + vec3(0,1,1)), n111 = hash(i + vec3(1,1,1));
                return mix(mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y), mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y), f.z);
            }
            void main(){
                vec3 d = normalize(vDir);
                float n = noise(d * 3.0) * 0.6 + noise(d * 7.0) * 0.3 + noise(d * 15.0) * 0.1;
                // névoa concentrada atrás da estação e perto do "horizonte" do anel
                float band = exp(-pow(d.y / 0.45, 2.0)) * smoothstep(0.2, -0.9, d.z);
                float haze = pow(n, 2.2) * (0.35 + band * 0.9);
                gl_FragColor = vec4(mix(uDeep, uHaze, clamp(haze, 0.0, 1.0)), 1.0);
                #include <colorspace_fragment>
            }
        `
    });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1600, 48, 24), material);
    mesh.renderOrder = -10;
    mesh.frustumCulled = false;
    return mesh;
}

function createStars(count){
    const rand = random(11);
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const tints = new Float32Array(count);
    const phases = new Float32Array(count);
    const v = new THREE.Vector3();
    for(let i = 0; i < count; i++){
        v.set(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1).normalize().multiplyScalar(1400);
        positions.set([v.x, v.y, v.z], i * 3);
        // maioria minúscula; poucas estrelas maiores
        sizes[i] = 0.6 + Math.pow(rand(), 6) * 2.6;
        tints[i] = rand();
        phases[i] = rand() * 6.2831;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    geometry.setAttribute("aTint", new THREE.BufferAttribute(tints, 1));
    geometry.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));

    const material = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
        uniforms: {
            uTime: { value: 0 },
            uScale: { value: 1 }
        },
        vertexShader: /* glsl */`
            attribute float aSize, aTint, aPhase;
            uniform float uTime, uScale;
            varying vec3 vColor;
            varying float vAlpha;
            void main(){
                vec3 white = vec3(0.92, 0.94, 1.0);
                vec3 lilac = vec3(0.78, 0.66, 1.0);
                vec3 ice = vec3(0.7, 0.92, 1.0);
                vColor = aTint < 0.7 ? white : (aTint < 0.88 ? lilac : ice);
                vAlpha = 0.55 + 0.45 * sin(uTime * (0.4 + aTint) + aPhase);
                gl_PointSize = aSize * uScale;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: /* glsl */`
            varying vec3 vColor;
            varying float vAlpha;
            void main(){
                float d = length(gl_PointCoord - 0.5);
                float a = smoothstep(0.5, 0.0, d);
                gl_FragColor = vec4(vColor * a * vAlpha * 0.85, 1.0);
                #include <colorspace_fragment>
            }
        `
    });
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    points.renderOrder = -9;
    return points;
}

function createDust(count, shared){
    const rand = random(23);
    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count * 4);
    for(let i = 0; i < count; i++){
        positions[i * 3] = (rand() * 2 - 1) * 90;
        positions[i * 3 + 1] = (rand() * 2 - 1) * 45;
        positions[i * 3 + 2] = -70 + rand() * 140;
        seeds.set([rand(), rand(), rand(), 0.4 + rand() * 1.2], i * 4);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 4));

    const material = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
        uniforms: {
            uTime: shared.uTime,
            uEnergy: shared.uEnergy,
            uScale: { value: 1 },
            uPurple: { value: new THREE.Color(COLORS.lavender) },
            uCyan: { value: new THREE.Color(COLORS.ice) }
        },
        vertexShader: /* glsl */`
            attribute vec4 aSeed;
            uniform float uTime, uScale;
            uniform vec3 uPurple, uCyan;
            varying vec3 vColor;
            varying float vAlpha;
            void main(){
                vec3 p = position;
                float t = uTime * 0.05 * aSeed.w;
                p += vec3(sin(t + aSeed.x * 6.28) * 2.2, sin(t * 0.7 + aSeed.y * 6.28) * 1.4, cos(t * 0.9 + aSeed.z * 6.28) * 2.2);
                vec4 mv = modelViewMatrix * vec4(p, 1.0);
                vColor = aSeed.x < 0.75 ? uPurple : uCyan;
                // some perto da lente e longe demais: só a faixa média dá profundidade
                float dist = -mv.z;
                vAlpha = smoothstep(4.0, 14.0, dist) * (1.0 - smoothstep(110.0, 170.0, dist)) * (0.25 + 0.75 * aSeed.y);
                gl_PointSize = clamp(aSeed.w * 34.0 * uScale / dist, 0.0, 6.0 * uScale);
                gl_Position = projectionMatrix * mv;
            }
        `,
        fragmentShader: /* glsl */`
            uniform float uEnergy;
            varying vec3 vColor;
            varying float vAlpha;
            void main(){
                float d = length(gl_PointCoord - 0.5);
                float a = smoothstep(0.5, 0.05, d);
                gl_FragColor = vec4(vColor * a * vAlpha * 0.32 * uEnergy, 1.0);
                #include <colorspace_fragment>
            }
        `
    });
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    return points;
}

// rocha: icosaedro com deformação de baixa frequência, facetado
function createRockGeometry(seed){
    const rand = random(seed);
    const geometry = new THREE.IcosahedronGeometry(1, 1);
    const position = geometry.attributes.position;
    const v = new THREE.Vector3();
    const bumps = Array.from({ length: 5 }, () => new THREE.Vector3(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1).normalize());
    for(let i = 0; i < position.count; i++){
        v.fromBufferAttribute(position, i);
        let k = 1;
        for(const b of bumps) k += Math.max(0, v.dot(b)) * (rand() * 0.18 - 0.05);
        v.multiplyScalar(k * (0.85 + rand() * 0.25));
        v.y *= 0.8;
        position.setXYZ(i, v.x, v.y, v.z);
    }
    geometry.computeVertexNormals();
    return geometry;
}

function createAsteroids(count, material){
    const rand = random(37);
    const group = new THREE.Group();
    const bodies = [];
    const meshes = [0, 1, 2].map((k) => {
        const mesh = new THREE.InstancedMesh(createRockGeometry(101 + k * 17), material, Math.ceil(count / 3));
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        group.add(mesh);
        return mesh;
    });

    const p = new THREE.Vector3();
    for(let i = 0; i < count; i++){
        // anel largo e achatado em torno da estação; nada no corredor entre a câmera e o núcleo
        const angle = rand() * Math.PI * 2;
        const radius = 55 + Math.pow(rand(), 0.7) * 230;
        p.set(Math.cos(angle) * radius, (rand() * 2 - 1) * (18 + radius * 0.22), Math.sin(angle) * radius);
        if(Math.abs(p.x) < 35 && p.z > 0){ i--; continue; }
        const scale = 0.25 + Math.pow(rand(), 3) * 3.4;
        bodies.push({
            mesh: meshes[i % 3],
            index: Math.floor(i / 3),
            position: p.clone(),
            scale: new THREE.Vector3(scale, scale * (0.7 + rand() * 0.5), scale),
            axis: new THREE.Vector3(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1).normalize(),
            angle: rand() * Math.PI * 2,
            speed: 0.03 + rand() * 0.12
        });
    }
    for(const mesh of meshes) mesh.count = bodies.filter((b) => b.mesh === mesh).length;

    const matrix = new THREE.Matrix4();
    const quaternion = new THREE.Quaternion();
    let active = bodies.length;
    const write = (dt) => {
        for(let i = 0; i < active; i++){
            const body = bodies[i];
            body.angle += body.speed * dt;
            quaternion.setFromAxisAngle(body.axis, body.angle);
            matrix.compose(body.position, quaternion, body.scale);
            body.mesh.setMatrixAt(body.index, matrix);
        }
        for(const mesh of meshes) mesh.instanceMatrix.needsUpdate = true;
    };
    write(0);

    return {
        group,
        // menos rochas sem recriar nada: as primeiras N (a distribuição é aleatória, então
        // qualquer prefixo continua espalhado pelo campo inteiro)
        setCount(count){
            active = Math.min(count, bodies.length);
            meshes.forEach((mesh, k) => { mesh.count = Math.max(0, Math.ceil((active - k) / 3)); });
        },
        update(dt){
            // o campo inteiro orbita muito devagar; cada rocha gira no próprio eixo
            group.rotation.y += dt * 0.004;
            write(dt);
        }
    };
}

export function createEnvironment(scene, materials, quality, display){

    // alocados para o maior tier; o tier ativo só escolhe quantos desenhar (ver capacity em quality.js)
    const sky = createSky();
    const stars = createStars(capacity("stars"));
    const dust = createDust(capacity("dust"), materials.shared);
    const asteroids = createAsteroids(capacity("asteroids"), materials.rock);

    scene.add(sky, stars, dust, asteroids.group);

    // troca de tier em execução (regulador ou seletor): sobe e desce sem realocar
    const setDetail = (tier) => {
        stars.geometry.setDrawRange(0, Math.min(tier.stars, capacity("stars")));
        dust.geometry.setDrawRange(0, Math.min(tier.dust, capacity("dust")));
        asteroids.setCount(tier.asteroids);
    };
    setDetail(quality);

    return {
        setDetail,
        update(dt, t){
            stars.material.uniforms.uTime.value = t;
            // pontos em pixels de tela: acompanham a resolução real do canvas
            stars.material.uniforms.uScale.value = display.dpr;
            dust.material.uniforms.uScale.value = display.dpr;
            asteroids.update(dt);
        }
    };
}
