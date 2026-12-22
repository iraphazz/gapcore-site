// DRONES — pequenos elementos móveis distantes em órbitas lentas
// Corpo instanciado + luz de navegação piscando (um único Points). Poucos objetos:
// as posições são calculadas por drone (barato) e escritas numa só atualização.

import * as THREE from "three";
import { COLORS } from "../../config.js";
import { random } from "../random.js";
import { capacity } from "../../core/quality.js";

export function createDrones(materials, quality, display){

    // alocados para o maior tier; setCount escolhe quantos voam (ver capacity em quality.js)
    const count = capacity("drones");
    const rand = random(53);
    const group = new THREE.Group();
    group.name = "drones";

    const bodies = new THREE.InstancedMesh(new THREE.BoxGeometry(0.7, 0.28, 1.1), materials.metalLight, count);
    bodies.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    bodies.frustumCulled = false;

    const orbits = Array.from({ length: count }, () => ({
        radius: 36 + rand() * 40,
        height: -8 + rand() * 30,
        tilt: (rand() - 0.5) * 0.5,
        speed: (0.025 + rand() * 0.03) * (rand() < 0.5 ? -1 : 1),
        phase: rand() * Math.PI * 2,
        squash: 0.55 + rand() * 0.35
    }));

    const lightPositions = new Float32Array(count * 3);
    const lightPhases = Float32Array.from({ length: count }, () => rand() * 10);
    const lightGeometry = new THREE.BufferGeometry();
    lightGeometry.setAttribute("position", new THREE.BufferAttribute(lightPositions, 3).setUsage(THREE.DynamicDrawUsage));
    lightGeometry.setAttribute("aPhase", new THREE.BufferAttribute(lightPhases, 1));
    const lights = new THREE.Points(lightGeometry, new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
            uTime: materials.shared.uTime,
            uEnergy: materials.shared.uEnergy,
            uScale: { value: 1 },
            uColor: { value: new THREE.Color(COLORS.ice) }
        },
        vertexShader: /* glsl */`
            attribute float aPhase;
            uniform float uTime, uScale;
            varying float vOn;
            void main(){
                // pisca curto a cada ~1,6 s
                vOn = step(0.86, fract(uTime * 0.62 + aPhase));
                vec4 mv = modelViewMatrix * vec4(position, 1.0);
                gl_PointSize = clamp(150.0 / -mv.z, 2.0, 7.0) * uScale;
                gl_Position = projectionMatrix * mv;
            }
        `,
        fragmentShader: /* glsl */`
            uniform vec3 uColor;
            uniform float uEnergy;
            varying float vOn;
            void main(){
                float d = length(gl_PointCoord - 0.5);
                float a = smoothstep(0.5, 0.0, d);
                gl_FragColor = vec4(uColor * a * (0.25 + vOn * 2.0) * uEnergy, 1.0);
                #include <colorspace_fragment>
            }
        `
    }));
    lights.frustumCulled = false;

    group.add(bodies, lights);

    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const ahead = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3(1, 1, 1);
    const lookMatrix = new THREE.Matrix4();
    const UP = new THREE.Vector3(0, 1, 0);

    const place = (orbit, angle, out) => out.set(
        Math.cos(angle) * orbit.radius,
        orbit.height + Math.sin(angle) * orbit.radius * orbit.tilt,
        Math.sin(angle) * orbit.radius * orbit.squash - 6
    );

    let active = count;
    const setCount = (value) => {
        active = Math.min(value, count);
        bodies.count = active;
        lightGeometry.setDrawRange(0, active);
    };
    setCount(quality.drones);

    return {
        group,
        setCount,
        update(dt, t){
            orbits.forEach((orbit, i) => {
                if(i >= active) return;
                const angle = orbit.phase + t * orbit.speed;
                place(orbit, angle, position);
                place(orbit, angle + Math.sign(orbit.speed) * 0.02, ahead);
                lookMatrix.lookAt(ahead, position, UP);
                quaternion.setFromRotationMatrix(lookMatrix);
                matrix.compose(position, quaternion, scale);
                bodies.setMatrixAt(i, matrix);
                lightPositions.set([position.x, position.y + 0.3, position.z], i * 3);
            });
            bodies.instanceMatrix.needsUpdate = true;
            lightGeometry.attributes.position.needsUpdate = true;
            lights.material.uniforms.uScale.value = display.dpr;
        }
    };
}
