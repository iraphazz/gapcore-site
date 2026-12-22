// COMPARAÇÃO DOS METAIS (?calibrate&freeze&metal-compare) — só depuração
// Carregado sob demanda. Troca, na MESMA cena, renderer, câmera, resolução, DPR, exposição e
// instante, os metais de produção pelos PBR de referência (metal-reference.js) e:
//   capture() → lê os pixels de cada vista e envia ao servidor local de captura (POST /__capture)
//   bench()   → tempo de GPU por quadro (timer query) e tempo de parede sincronizado, A/B alternado
//   info()    → draw calls, triângulos, programas, texturas
// Nada aqui roda em produção.

import { POSE_ZERO } from "../config.js";

// vistas de inspeção: ponto zero + aproximações do núcleo, roda, braço/terminal e coroa
const VIEWS = {
    zero: { position: POSE_ZERO.position.toArray(), target: POSE_ZERO.target.toArray(), fov: POSE_ZERO.fov },
    nucleo: { position: [4, -5, 17], target: [0, 0, 0], fov: 40 },
    roda: { position: [-24, -14, 24], target: [-9, 2, 0], fov: 40 },
    braco: { position: [40, -9, 20], target: [52, 0, 0], fov: 40 },
    coroa: { position: [12, -12, 44], target: [6, 5, 18], fov: 40 }
};

const KEYS = ["metal", "metalDark", "metalLight"];

const median = (values) => {
    if(!values.length) return null;
    const sorted = [...values].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)];
};

export async function createMetalCompare({ renderer, scene, loop, rig, materials, freezeTime }){

    const gl = renderer.getContext();
    const timer = gl.getExtension("EXT_disjoint_timer_query_webgl2");
    const production = Object.fromEntries(KEYS.map((key) => [key, materials[key]]));

    // referência PBR (idêntica ao material original), com as mesmas texturas de painel
    let reference = null;
    try{
        const { createReferenceMetals } = await import("../world/metal-reference.js");
        reference = createReferenceMetals(renderer, materials);
        loop.add(reference);
    }catch(error){
        console.info("[metal-compare] sem referência PBR: só o modo 'current'.", error.message);
    }

    let mode = "current";
    const use = (next) => {
        const from = mode === "pbr" ? reference : production;
        const to = next === "pbr" ? reference : production;
        if(!to) throw new Error(`modo indisponível: ${next}`);
        const swap = new Map(KEYS.map((key) => [from[key], to[key]]));
        scene.traverse((object) => {
            if(object.material && swap.has(object.material)) object.material = swap.get(object.material);
        });
        mode = next === "pbr" ? "pbr" : "current";
        return mode;
    };

    const setup = ({ width = 1600, height = 900, dpr = 1 } = {}) => {
        renderer.setPixelRatio(dpr);
        renderer.setSize(width, height, false);
        rig.setAspect(width / height);
        return { width: width * dpr, height: height * dpr };
    };

    const view = (name) => {
        const v = VIEWS[name];
        rig.shot.position.fromArray(v.position);
        rig.shot.target.fromArray(v.target);
        rig.shot.fov = v.fov;
    };

    const render = (t = freezeTime) => loop.renderAt(t);

    // metais isolados: esconde tudo o que não é metal (mede só o custo do material)
    const isolate = (on) => {
        const metals = new Set([...KEYS.map((k) => production[k]), ...(reference ? KEYS.map((k) => reference[k]) : [])]);
        scene.traverse((object) => {
            if(object.isMesh || object.isPoints || object.isLine || object.isSprite){
                if(on){
                    object.userData.cfVisible = object.visible;
                    if(!metals.has(object.material)) object.visible = false;
                }else if("cfVisible" in object.userData){
                    object.visible = object.userData.cfVisible;
                    delete object.userData.cfVisible;
                }
            }
        });
    };

    const pixel = new Uint8Array(4);
    const sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);

    const read = () => {
        const width = gl.drawingBufferWidth;
        const height = gl.drawingBufferHeight;
        const pixels = new Uint8Array(width * height * 4);
        gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        return { width, height, pixels };
    };

    // captura: renderiza cada vista e envia os pixels crus (RGBA, origem embaixo) ao servidor local
    async function capture({ label = mode, views = Object.keys(VIEWS), t = freezeTime, size } = {}){
        if(size) setup(size);
        const saved = [];
        for(const name of views){
            view(name);
            render(t);
            render(t);
            const { width, height, pixels } = read();
            const file = `${label}-${name}`;
            const response = await fetch(`/__capture?name=${encodeURIComponent(file)}&w=${width}&h=${height}`, { method: "POST", body: pixels });
            if(!response.ok) throw new Error(`falha ao salvar ${file}: ${response.status}`);
            saved.push(file);
        }
        view("zero");
        render(t);
        return saved;
    }

    // uma série de quadros: tempo de GPU (timer query) e tempo de parede com sincronização
    async function series(frames, t){
        const queries = [];
        sync();
        const start = performance.now();
        for(let i = 0; i < frames; i++){
            let query = null;
            if(timer){
                query = gl.createQuery();
                gl.beginQuery(timer.TIME_ELAPSED_EXT, query);
            }
            render(t);
            if(timer){
                gl.endQuery(timer.TIME_ELAPSED_EXT);
                queries.push(query);
            }
        }
        sync();
        const wall = (performance.now() - start) / frames;
        const gpu = [];
        let disjoint = false;
        for(const query of queries){
            while(!gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) await new Promise((resolve) => setTimeout(resolve, 4));
            disjoint = disjoint || gl.getParameter(timer.GPU_DISJOINT_EXT);
            gpu.push(gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6);
            gl.deleteQuery(query);
        }
        return { wall, gpu: disjoint ? [] : gpu };
    }

    // A/B alternado em blocos (cancela aquecimento/térmica), mediana por modo
    async function bench({ modes = reference ? ["pbr", "current"] : ["current"], frames = 30, rounds = 8, viewName = "zero", metalsOnly = false, size, t = freezeTime } = {}){
        if(size) setup(size);
        view(viewName);
        if(metalsOnly) isolate(true);
        const result = Object.fromEntries(modes.map((m) => [m, { gpu: [], wall: [] }]));
        for(const m of modes){
            use(m);
            await series(10, t);
        }
        for(let r = 0; r < rounds; r++){
            const order = r % 2 ? [...modes].reverse() : modes;
            for(const m of order){
                use(m);
                const { wall, gpu } = await series(frames, t);
                result[m].wall.push(wall);
                result[m].gpu.push(...gpu);
            }
        }
        if(metalsOnly) isolate(false);
        use("current");
        view("zero");
        render(t);
        const summary = {};
        for(const m of modes){
            summary[m] = {
                gpuMedian: median(result[m].gpu),
                gpuSamples: result[m].gpu.length,
                wallMedian: median(result[m].wall)
            };
        }
        return { viewName, metalsOnly, buffer: `${gl.drawingBufferWidth}x${gl.drawingBufferHeight}`, timer: Boolean(timer), summary };
    }

    function info(){
        view("zero");
        render();
        const r = renderer.info;
        return {
            mode,
            calls: r.render.calls,
            triangles: r.render.triangles,
            programs: r.programs.length,
            programNames: r.programs.map((p) => p.name),
            textures: r.memory.textures,
            geometries: r.memory.geometries,
            buffer: `${gl.drawingBufferWidth}x${gl.drawingBufferHeight}`,
            antialias: gl.getContextAttributes().antialias,
            samples: gl.getParameter(gl.SAMPLES),
            gpu: (() => {
                const ext = gl.getExtension("WEBGL_debug_renderer_info");
                return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
            })(),
            exposure: renderer.toneMappingExposure,
            toneMapping: renderer.toneMapping
        };
    }

    // bateria completa (usada pelo &autorun): info, capturas A/B e benchmarks; resultado em JSON
    async function suite({ label = "run", captureSize = { width: 1600, height: 900, dpr: 1 } } = {}){
        const out = { label, timings: window.coreflow.timings, hasReference: Boolean(reference), userAgent: navigator.userAgent };
        setup(captureSize);
        const modes = reference ? ["pbr", "current"] : ["current"];
        out.info = {};
        out.captures = [];
        for(const m of modes){
            use(m);
            out.info[m] = info();
            out.captures.push(...await capture({ label: `${label}-${m}` }));
        }
        use("current");
        out.bench = [];
        if(reference) out.compileCost = await compileCost();
        if(new URLSearchParams(window.location.search).has("nobench")) return out;
        for(const config of [
            { size: { width: 1920, height: 1080, dpr: 1 }, viewName: "zero" },
            { size: { width: 1920, height: 1080, dpr: 1 }, viewName: "zero", metalsOnly: true },
            { size: { width: 1920, height: 1080, dpr: 1 }, viewName: "coroa" },
            { size: { width: 2560, height: 1440, dpr: 1 }, viewName: "zero" },
            { size: { width: 2560, height: 1440, dpr: 1 }, viewName: "nucleo", metalsOnly: true }
        ]){
            out.bench.push(await bench(config));
        }
        setup(captureSize);
        return out;
    }

    // custo de compilação isolado: cópias com um "nonce" no código (sem cache do three nem do
    // driver), uma malha comum + uma instanciada; compilação forçada até o fim com uma leitura
    async function compileCost({ rounds = 6 } = {}){
        const THREE = window.coreflow.THREE;
        const geometry = new THREE.BoxGeometry(1, 1, 1);
        const fresh = (source, nonce) => {
            const material = source.clone();
            if(material.isShaderMaterial){
                material.uniforms = source.uniforms;
                material.fragmentShader = `// ${nonce}\n${source.fragmentShader}`;
            }else{
                material.defines = { NONCE: nonce };
            }
            return material;
        };
        // os três metais (como no boot), cada um numa malha comum e numa instanciada
        const once = async (set, asyncMode) => {
            const nonce = `${Math.random()}`.slice(2);
            const fresh3 = KEYS.map((key) => fresh(set[key], nonce));
            const probe = new THREE.Scene();
            for(const material of fresh3) probe.add(new THREE.Mesh(geometry, material), new THREE.InstancedMesh(geometry, material, 2));
            const camera = rig.camera;
            sync();
            const start = performance.now();
            if(asyncMode) await renderer.compileAsync(probe, camera);
            else renderer.compile(probe, camera);
            renderer.render(probe, camera);
            sync();
            const ms = performance.now() - start;
            for(const material of fresh3) material.dispose();
            return ms;
        };
        const out = { pbr: [], current: [], pbrAsync: [], currentAsync: [] };
        for(let r = 0; r < rounds; r++){
            const order = r % 2 ? ["current", "pbr"] : ["pbr", "current"];
            for(const m of order){
                const set = m === "pbr" ? reference : production;
                out[m].push(await once(set, false));
                out[`${m}Async`].push(await once(set, true));
            }
        }
        geometry.dispose();
        return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, median(v)]));
    }

    const api = { views: VIEWS, hasReference: Boolean(reference), use, setup, view, render, capture, bench, info, isolate, suite, compileCost };

    const params = new URLSearchParams(window.location.search);
    if(params.has("autorun")){
        const label = params.get("autorun") || "run";
        suite({ label })
            .then((result) => fetch(`/__result?name=${encodeURIComponent(label)}`, { method: "POST", body: JSON.stringify(result, null, 2) }))
            .catch((error) => fetch(`/__result?name=${encodeURIComponent(label)}-error`, { method: "POST", body: JSON.stringify({ error: String(error), stack: error.stack }) }));
    }

    return api;
}
