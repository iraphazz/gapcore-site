// HERO — MOTOR DE FRAMES (worker)
// Tudo o que é pesado roda aqui, fora da thread principal: download, demux, decodificação e desenho.
//
//   início   O worker nasce no <head> da página (antes de CSS, fontes e bibliotecas) e recebe logo
//            a configuração do aparelho (boot). Escolhe o codec e, quando o poster da página termina
//            de chegar (go: ele é o que o visitante vê primeiro), abre UM pedido do vídeo 01 a partir
//            do byte 0: o índice chega nos primeiros bytes e, na mesma resposta, sem outra ida e
//            volta, vêm os GOPs na ordem do filme. O índice do 02 (4 KB) vem em paralelo. O canvas
//            chega depois (init, pelo site.js); a decodificação começa assim que houver os dois.
//   rede     Os vídeos são MP4 fragmentados: cada fragmento é um GOP (16 frames; 8 nas versões
//            para decodificação por software) que começa em keyframe, e o índice (sidx) no
//            início do arquivo dá o trecho de bytes de cada um.
//            Um download por vez (dois só dividiriam a banda), a partir do fragmento do alvo do
//            scroll e na direção em que ele anda (na abertura: vídeo 01 do início, depois o 02).
//            Se o alvo cai num fragmento que ainda não chegou e que o download em curso não vai
//            alcançar logo, salta para ele (Range, prioridade alta); o resto vai em prioridade
//            baixa, para não disputar com a página. Queda de rede: novas tentativas sem fim, com
//            espera crescente, e de imediato quando o navegador volta a ficar online.
//   decode   WebCodecs (VideoDecoder), com aceleração por hardware quando houver. A unidade é o
//            GOP inteiro: decodificado uma vez, qualquer frame dele fica disponível sem custo, e
//            andar para trás ou para frente dentro dele não decodifica nada de novo. (Um <video>
//            com seek redecodifica do keyframe até o alvo a cada seek: era o gargalo medido.)
//   cache    Teto em bytes definido pela página conforme o aparelho; ao passar dele, saem os frames
//            mais distantes do alvo. Fora do hero, o cache é liberado. O que se guarda depende do
//            aparelho (medido no laboratório, hero-lag-testes/arch):
//              com hardware   ImageBitmap já recortado (object-fit: cover) no tamanho de desenho:
//                             a conversão custa ~0,2 ms e o desenho é uma cópia.
//              sem hardware   o VideoFrame decodificado, convertido só quando é desenhado: converter
//                             todo frame decodificado (YUV->RGB + escala, ~22 ms na CPU) era o gargalo,
//                             e a maioria dos frames de um GOP nunca chega à tela no scroll.
//              sem hardware em aparelho fraco (página informa: poucos núcleos ou pouca memória)
//                             vídeo 720p (fonte "lite"), guardado como ImageBitmap: decodificação e
//                             conversão (~3,5 ms) cabem em 2 núcleos.
//   desenho  OffscreenCanvas transferido pela página: o frame do alvo (ou o mais próximo já pronto)
//            é desenhado assim que o alvo muda ou que um frame novo fica pronto.
//
// Vários vídeos: a viagem é a sequência deles na ordem da lista, cada um continuando o anterior
// (Hero: 2; CoreMedia: 3). A lista padrão é a do Hero (SOURCES); outra página manda a sua no boot
// (sources, e fps se não for 24). Todos os vídeos de uma lista têm a mesma resolução e o mesmo fps.
//
// Mensagens da página: boot, go, init, size, target (+ dest: onde o scroll suave vai parar), active,
// visible, floor (os vídeos antes deste não voltam mais: CoreMedia, depois da transição de abertura).
// Respostas: ready, drawn (frame na tela), complete (um vídeo inteiro baixado), fatal (sem
// codec ou sem os arquivos: hero estático).

"use strict";

// fontes de cada vídeo em ordem de preferência; o worker escolhe pelo que o aparelho decodifica
// (AV1 por hardware → H.264 por hardware → o primeiro por software). MP4 fragmentados com índice
// (sidx), keyframe a cada 16 frames (url). Decodificação por software usa versões com keyframe a
// cada 8 (soft: chegar a qualquer frame custa metade, o que pesa ao inverter o scroll) e, em
// aparelho modesto, a 720p (lite). Mesma qualidade medida (VMAF ~97,4) nas versões 1080p.
// Caminhos relativos a este arquivo
const SOURCES = [
    [
        { url: "assets/hero/hero-robot-scroll01-av1.mp4", soft: "assets/hero/hero-robot-scroll01-av1-g8.mp4", lite: "assets/hero/hero-robot-scroll01-av1-720.mp4", codec: "av01.0.08M.08" },
        { url: "assets/hero/hero-robot-scroll01-h264.mp4", codec: "avc1.640029" }
    ],
    [
        { url: "assets/hero/hero-robot-scroll02-av1.mp4", soft: "assets/hero/hero-robot-scroll02-av1-g8.mp4", lite: "assets/hero/hero-robot-scroll02-av1-720.mp4", codec: "av01.0.08M.08" },
        { url: "assets/hero/hero-robot-scroll02-h264.mp4", codec: "avc1.640029" }
    ]
];
const FPS = 24;                 // dos vídeos do Hero (o site.js usa o mesmo valor)
const PROBE_BYTES = 4096;       // init (ftyp+moov) + sidx cabem aqui
const HEAD_MAX = 262144;        // índice ausente nos primeiros 256 KB: arquivo inválido
const LOOKAHEAD = 2;            // fragmentos: alvo até aqui à frente do download em curso não justifica salto
const RETRY = [300, 600, 1200, 2500, 5000]; // ms entre tentativas de rede (a última se repete)
const PREFETCH = 32;            // frames decodificados à frente do alvo (na direção do movimento), se couber
const BEHIND = 8;               // e atrás dele (inverter o scroll não começa do zero)

let ctx = null;
let canvas = null;
let cssW = 0, cssH = 0, dpr = 1;
let budgetBytes = 128 * 1048576;
let sources = SOURCES;      // lista em uso: a do Hero, ou a que a página mandou no boot
let fps = FPS;
let codecConfig = null;     // configuração escolhida (mesma família para todos os vídeos)
let clips = [];             // { url, init, frags:[{start,end}], data:[Uint8Array|null], frames, frameFrag }
let booted = false;         // índices de todos os vídeos conhecidos
let go = false;             // poster da página já carregado: o vídeo pode usar a rede
let openPending = null;     // abertura do 01 esperando o poster
let keepFrames = false;     // true: cache de VideoFrame (sem hardware); false: ImageBitmap recortado
let target = { clip: 0, frame: 0 };
let aim = null;             // onde o scroll suave vai parar ({ clip, frame }); null: no próprio alvo
let dir = 1;
let active = true;
let visible = true;
let fatal = false;
let floorClip = 0;          // vídeos antes deste já passaram e não voltam (floor): fora da rede, do decode e do cache

// ---------- MP4 (fragmentado) ----------

const u32 = (b, o) => (b[o] << 24 | b[o + 1] << 16 | b[o + 2] << 8 | b[o + 3]) >>> 0;
const boxType = (b, o) => String.fromCharCode(b[o + 4], b[o + 5], b[o + 6], b[o + 7]);
function* boxes(b, start, end){
    let o = start;
    while(o + 8 <= end){
        let size = u32(b, o);
        let header = 8;
        if(size === 1){
            if(o + 16 > end) return;
            size = u32(b, o + 8) * 4294967296 + u32(b, o + 12);
            header = 16;
        }
        if(size === 0) size = end - o;
        if(size < 8) return;
        yield { type: boxType(b, o), start: o, body: o + header, end: o + size };
        o += size;
    }
}
function child(b, box, path){
    let range = box;
    for(const name of path){
        let hit = null;
        for(const inner of boxes(b, range.body, range.end)) if(inner.type === name){ hit = inner; break; }
        if(!hit) return null;
        range = hit;
    }
    return range;
}

// início do arquivo: dimensões, timescale, descrição do codec e o índice de fragmentos (sidx)
function parseHead(b){
    let moov = null, sidx = null;
    for(const box of boxes(b, 0, b.length)){
        if(box.end > b.length) break;
        if(box.type === "moov") moov = box;
        if(box.type === "sidx") sidx = box;
    }
    if(!moov) return null;
    const mdhd = child(b, moov, ["trak", "mdia", "mdhd"]);
    const timescale = b[mdhd.body] === 1 ? u32(b, mdhd.body + 20) : u32(b, mdhd.body + 12);
    const stsd = child(b, moov, ["trak", "mdia", "minf", "stbl", "stsd"]);
    const entry = boxes(b, stsd.body + 8, stsd.end).next().value;
    const width = b[entry.body + 24] << 8 | b[entry.body + 25];
    const height = b[entry.body + 26] << 8 | b[entry.body + 27];
    let description = null;
    for(const box of boxes(b, entry.body + 78, entry.end)){
        if(box.type === "avcC" || box.type === "av1C") description = b.slice(box.body, box.end);
    }
    const trex = child(b, moov, ["mvex", "trex"]);
    const head = { format: entry.type, width, height, timescale, description, defaultDuration: trex ? u32(b, trex.body + 12) : 0, frags: null };
    if(sidx){
        // sidx v0/v1: referências em sequência a partir do fim do próprio sidx + first_offset
        const v = b[sidx.body];
        let p = sidx.body + 12;
        let first;
        if(v === 0){ first = u32(b, p + 4); p += 8; }
        else{ first = u32(b, p + 8) * 4294967296 + u32(b, p + 12); p += 16; }
        const count = b[p + 2] << 8 | b[p + 3];
        p += 4;
        let offset = sidx.end + first;
        const frags = [];
        for(let i = 0; i < count; i++, p += 12){
            const size = u32(b, p) & 0x7fffffff;
            frags.push({ start: offset, end: offset + size, duration: u32(b, p + 4) });
            offset += size;
        }
        head.frags = frags;
    }
    return head;
}

// samples de um fragmento (moof+mdat contíguos em `b`, começando em 0)
function parseFragment(b, head){
    const moof = boxes(b, 0, b.length).next().value;
    const traf = child(b, moof, ["traf"]);
    const tfhd = child(b, traf, ["tfhd"]);
    const tf = u32(b, tfhd.body) & 0xffffff;
    let p = tfhd.body + 8;
    let base = moof.start;
    if(tf & 0x1){ base = u32(b, p) * 4294967296 + u32(b, p + 4) - 0; p += 8; } // não usado nos nossos arquivos
    if(tf & 0x2) p += 4;
    let defDur = head.defaultDuration, defSize = 0, defFlags = 0;
    if(tf & 0x8){ defDur = u32(b, p); p += 4; }
    if(tf & 0x10){ defSize = u32(b, p); p += 4; }
    if(tf & 0x20){ defFlags = u32(b, p); p += 4; }
    const tfdt = child(b, traf, ["tfdt"]);
    let time = 0;
    if(tfdt) time = b[tfdt.body] === 1 ? u32(b, tfdt.body + 4) * 4294967296 + u32(b, tfdt.body + 8) : u32(b, tfdt.body + 4);
    const trun = child(b, traf, ["trun"]);
    const rf = u32(b, trun.body) & 0xffffff;
    const count = u32(b, trun.body + 4);
    let q = trun.body + 8;
    let offset = base;
    if(rf & 0x1){ offset = base + (u32(b, q) | 0); q += 4; }
    let firstFlags = null;
    if(rf & 0x4){ firstFlags = u32(b, q); q += 4; }
    const samples = [];
    for(let i = 0; i < count; i++){
        let dur = defDur, size = defSize, flags = defFlags, cto = 0;
        if(rf & 0x100){ dur = u32(b, q); q += 4; }
        if(rf & 0x200){ size = u32(b, q); q += 4; }
        if(rf & 0x400){ flags = u32(b, q); q += 4; }
        if(rf & 0x800){ cto = u32(b, q) | 0; q += 4; }
        if(i === 0 && firstFlags !== null) flags = firstFlags;
        samples.push({ offset, size, time: time + cto, dur, key: !(flags & 0x10000) });
        offset += size;
        time += dur;
    }
    return samples;
}

// ---------- escolha do codec ----------

// AV1 (arquivo menor) se este aparelho o decodifica por hardware; H.264 por hardware a seguir;
// sem hardware, o primeiro que decodificar por software (AV1, depois H.264)
async function chooseSource(candidates, lowEnd){
    if(typeof VideoDecoder === "undefined") return null;
    const test = async (c, hw) => {
        try{
            const r = await VideoDecoder.isConfigSupported({ codec: c.codec, codedWidth: 1920, codedHeight: 1080, hardwareAcceleration: hw });
            return !!r.supported;
        }catch(e){ return false; }
    };
    // todas as consultas de uma vez; a ordem de preferência decide depois
    const [hw, sw] = await Promise.all([
        Promise.all(candidates.map((c) => test(c, "prefer-hardware"))),
        Promise.all(candidates.map((c) => test(c, "no-preference")))
    ]);
    const h = hw.indexOf(true);
    if(h >= 0) return { url: candidates[h].url, codec: candidates[h].codec, hw: true, small: false };
    const c = candidates[sw.indexOf(true)];
    if(c){
        // sem hardware: GOP de 8 (soft); aparelho modesto: 720p (lite)
        const small = !!(lowEnd && c.lite);
        return { url: small ? c.lite : c.soft || c.url, codec: c.codec, hw: false, small };
    }
    return null;
}

// ---------- rede ----------

const net = { busy: false, clip: -1, pos: -1, abort: null, failures: 0, timer: 0, retry: null };
const completed = new Set();

// vídeo inteiro baixado: avisa a página uma vez (ela só então pede a imagem final)
function reportComplete(){
    clips.forEach((c, i) => {
        if(c && !completed.has(i) && c.data.every(Boolean)){
            completed.add(i);
            postMessage({ complete: i });
        }
    });
}

// posição na viagem inteira: cada vídeo continua o anterior (fragmentos e frames dos vídeos antes dele)
const journeyFrag = (clip, frag) => {
    let n = frag;
    for(let i = 0; i < clip; i++) n += clips[i] ? clips[i].frags.length : 0;
    return n;
};
const journeyFrame = (clip, frame) => {
    let n = frame;
    for(let i = 0; i < clip; i++) n += clips[i] ? clips[i].frames : 0;
    return n;
};

// fragmento que falta com mais pressa: o do destino do scroll suave, se ele está além do que o
// download sequencial a partir do alvo cobre logo (salto longo: os frames do caminho seriam
// pulados de qualquer forma); senão o do alvo
function urgent(){
    const t = clips[target.clip];
    if(!t || !t.frameFrag) return null;
    const tf = fragOf(target.clip, target.frame);
    if(aim){
        const af = fragOf(aim.clip, aim.frame);
        if(!clips[aim.clip].data[af] && Math.abs(journeyFrag(aim.clip, af) - journeyFrag(target.clip, tf)) > LOOKAHEAD){
            return { clip: aim.clip, frag: af, aim: true };
        }
    }
    return t.data[tf] ? null : { clip: target.clip, frag: tf };
}

// próximo fragmento a baixar: o do alvo, se faltar; senão o mais próximo dele na viagem inteira
// (cada vídeo continua o anterior), primeiro na direção do movimento
function nextDownload(){
    const hot = urgent();
    if(hot) return hot;
    const list = [];
    clips.forEach((c, clip) => c.frags.forEach((f, frag) => list.push({ clip, frag })));
    const at = journeyFrag(target.clip, fragOf(target.clip, target.frame));
    for(let d = 1; d < list.length; d++){
        for(const step of [dir, -dir]){
            const item = list[at + step * d];
            if(item && item.clip >= floorClip && !clips[item.clip].data[item.frag]) return item;
        }
    }
    return null;
}

function pumpNet(){
    if(!booted || net.busy || fatal || net.timer) return;
    const next = nextDownload();
    if(!next) return;
    download(next.clip, next.frag);
}

// fim de um pedido (completo, interrompido de propósito ou com erro de rede)
function netFinish(error){
    net.busy = false; net.clip = -1; net.pos = -1; net.abort = null; net.inflight = 0;
    if(error && error.name !== "AbortError"){
        // arquivo que não existe não volta a existir; o resto é rede: tenta de novo
        if(error.missing){ fail("arquivo"); return; }
        retryLater(pumpNet);
        return;
    }
    pumpNet();
}

// rede instável: novas tentativas sem fim, com espera crescente (ou já, se voltar a ficar online)
function retryLater(fn){
    net.failures++;
    net.retry = fn;
    net.timer = setTimeout(() => { net.timer = 0; fn(); }, RETRY[Math.min(net.failures, RETRY.length) - 1]);
}

function checkResponse(response){
    if(response.status === 206 || response.status === 200) return;
    const error = new Error("HTTP " + response.status);
    error.missing = response.status === 404 || response.status === 410;
    throw error;
}

const join = (parts, length) => {
    const whole = new Uint8Array(length);
    let at = 0;
    for(const part of parts){ whole.set(part, at); at += part.length; }
    return whole;
};

// lê a resposta e guarda cada fragmento (from..to) assim que ele fica completo; `first` são bytes
// já lidos (os do início do arquivo, no pedido de abertura), `skip` os que vêm antes de `from`
function consume(clip, from, to, reader, first, skip){
    const c = clips[clip];
    let k = from;
    let parts = [];
    let length = 0;
    // true: parar (trecho completo, ou o alvo pede um fragmento que este pedido não vai alcançar logo)
    const feed = (chunk) => {
        if(skip){
            if(chunk.length <= skip){ skip -= chunk.length; return false; }
            chunk = chunk.subarray(skip);
            skip = 0;
        }
        if(chunk.length){ parts.push(chunk); length += chunk.length; }
        let completedNow = false;
        while(k <= to){
            const size = c.frags[k].end - c.frags[k].start;
            if(length < size) break;
            const whole = join(parts, length);
            if(!c.data[k]) c.data[k] = whole.subarray(0, size);
            parts = length > size ? [whole.subarray(size)] : [];
            length -= size;
            net.failures = 0;
            k++;
            net.pos = k;
            completedNow = true;
        }
        net.inflight = length;
        if(completedNow){ scheduleDecode(); reportComplete(); }
        if(k > to) return true;
        // pedido no caminho do alvo ao destino do scroll e a um fragmento dele (ou nele): o alvo está
        // indo para lá, segue
        if(aim && !clips[aim.clip].data[fragOf(aim.clip, aim.frame)]){
            const at = journeyFrag(clip, k);
            const af = journeyFrag(aim.clip, fragOf(aim.clip, aim.frame));
            const tf = journeyFrag(target.clip, fragOf(target.clip, target.frame));
            if(Math.abs(af - at) <= 1 && at >= Math.min(tf, af) && at <= Math.max(tf, af)) return false;
        }
        const hot = urgent();
        if(!hot) return false;
        // destino longe do alvo: vai direto a ele (os do caminho seriam pulados)
        if(hot.aim) return !(hot.clip === clip && hot.frag === k);
        return hot.clip !== clip || hot.frag < k || hot.frag > k + LOOKAHEAD;
    };
    const stop = () => {
        reader.cancel().catch(() => {});
        netFinish(null);
    };
    if(first && feed(first)){ stop(); return Promise.resolve(); }
    const step = () => reader.read().then(({ done, value }) => {
        if(done){
            netFinish(k <= to ? new Error("resposta curta") : null);
            return;
        }
        if(feed(value)){ stop(); return; }
        return step();
    });
    return step().catch(netFinish);
}

// baixa do fragmento `from` até o fim do trecho contíguo que falta, em um pedido só
function download(clip, from){
    const c = clips[clip];
    let to = from;
    while(to + 1 < c.frags.length && !c.data[to + 1]) to++;
    const start = c.frags[from].start;
    const end = c.frags[to].end;
    const controller = new AbortController();
    net.busy = true; net.clip = clip; net.pos = from; net.inflight = 0; net.abort = controller;
    const hot = urgent();
    const priority = hot && hot.clip === clip && hot.frag === from ? "high" : "low";
    fetch(c.url, { headers: { Range: `bytes=${start}-${end - 1}` }, signal: controller.signal, priority })
        .then((response) => {
            checkResponse(response);
            // 200: o servidor ignorou o Range e manda o arquivo inteiro; os bytes antes de `start` são pulados
            return consume(clip, from, to, response.body.getReader(), null, response.status === 200 ? start : 0);
        })
        .catch(netFinish);
}

// vídeo com índice conhecido: frames de cada fragmento pela duração no índice
function setClip(i, head, url){
    const frameFrag = [];
    head.frags.forEach((f, k) => {
        const n = Math.round(f.duration / head.timescale * fps);
        for(let j = 0; j < n; j++) frameFrag.push(k);
    });
    clips[i] = { url, init: head, frags: head.frags, data: head.frags.map(() => null), samples: [], frames: frameFrag.length, fps, frameFrag };
    if(i === 0 && canvas){ computeCrop(); scheduleDecode(); }
    if(!booted && clips.length === sources.length && clips.every(Boolean)){
        booted = true;
        postMessage({ ready: { codec: codecConfig.codec, hw: codecConfig.hw, mode: codecConfig.hw ? "bitmap" : codecConfig.small ? "lite" : "frame", frames: clips.map((c) => c.frames), bytes: clips.map((c) => c.frags[c.frags.length - 1].end) } });
        scheduleDecode();
        pumpNet();
    }
}

// abertura do vídeo 01: um pedido do byte 0 em diante. O índice chega nos primeiros bytes; a
// mesma resposta segue com os GOPs (do primeiro em diante), em prioridade alta
function openFirst(source){
    const controller = new AbortController();
    net.busy = true; net.clip = 0; net.pos = 0; net.inflight = 0; net.abort = controller;
    fetch(source.url, { headers: { Range: "bytes=0-" }, signal: controller.signal, priority: "high" })
        .then((response) => {
            checkResponse(response);
            const reader = response.body.getReader();
            let parts = [], length = 0;
            const step = () => reader.read().then(({ done, value }) => {
                if(value){ parts.push(value); length += value.length; }
                const b = parts.length === 1 ? parts[0] : join(parts, length);
                parts = [b];
                const head = parseHead(b);
                if(head && head.frags){
                    setClip(0, head, source.url);
                    const rest = b.subarray(Math.min(head.frags[0].start, b.length));
                    return consume(0, 0, head.frags.length - 1, reader, rest, Math.max(0, head.frags[0].start - b.length));
                }
                if(done || length > HEAD_MAX){
                    const error = new Error("sem índice");
                    error.index = true;
                    throw error;
                }
                return step();
            });
            return step();
        })
        .catch((error) => {
            if(clips[0]){ netFinish(error); return; }   // índice já lido: erro de rede comum
            net.busy = false; net.clip = -1; net.pos = -1; net.abort = null;
            if(error.name === "AbortError") return;
            if(error.missing){ fail("arquivo"); return; }
            if(error.index){ fail("índice"); return; }
            retryLater(() => openFirst(source));
        });
}

// índice de um vídeo (4 KB do início), em paralelo à abertura do 01
function probe(i, source){
    fetch(source.url, { headers: { Range: `bytes=0-${PROBE_BYTES - 1}` }, priority: "high" })
        .then((response) => {
            checkResponse(response);
            if(response.status !== 206){
                if(response.body) response.body.cancel().catch(() => {});
                const error = new Error("sem Range");
                error.index = true;
                throw error;
            }
            return response.arrayBuffer();
        })
        .then((buffer) => {
            const head = parseHead(new Uint8Array(buffer));
            if(!head || !head.frags){
                const error = new Error("sem índice");
                error.index = true;
                throw error;
            }
            setClip(i, head, source.url);
        })
        .catch((error) => {
            if(fatal) return;
            if(error.missing){ fail("arquivo"); return; }
            if(error.index){ fail("índice"); return; }
            setTimeout(() => probe(i, source), RETRY[Math.min(3, RETRY.length - 1)]);
        });
}

async function boot(config){
    budgetBytes = config.budget;
    if(config.sources) sources = config.sources;
    if(config.fps) fps = config.fps;
    const at = (path) => path && new URL(path, self.location.href).href;
    // todos os vídeos testados ao mesmo tempo (a primeira consulta ao decodificador é a mais lenta)
    const chosen = await Promise.all(sources.map((candidates) => chooseSource(candidates.map((c) => ({
        url: at(c.url), soft: at(c.soft), lite: at(c.lite), codec: c.codec
    })), config.lowEnd)));
    if(chosen.some((pick) => !pick)){ fail("codec"); return; }
    codecConfig = chosen[0];
    keepFrames = !codecConfig.hw && !codecConfig.small;
    clips = chosen.map(() => null);
    if(go) openFirst(chosen[0]);
    else openPending = chosen[0];
    for(let i = 1; i < chosen.length; i++) probe(i, chosen[i]);
}

// ---------- decodificação e cache ----------

let decoder = null;
let decoderClip = -1;
let job = null;             // { clip, frag }
const cache = new Map();    // chave clip*100000+frame -> ImageBitmap
const ready = new Set();    // GOPs (clip*1000+frag) inteiros no cache
let cacheBytes = 0;
let drawnKey = -1;
let crop = null;            // recorte cover + tamanho armazenado
let cropId = 0;
let jobCrop = 0;            // recorte vigente quando o trabalho em curso começou

const key = (clip, frame) => clip * 100000 + frame;
// bytes de uma entrada do cache: VideoFrame em I420 (1,5 byte/pixel) ou ImageBitmap RGBA
const sizeOf = (img) => img.codedWidth ? img.codedWidth * img.codedHeight * 1.5 : img.width * img.height * 4;
const fragOf = (clip, frame) => {
    const c = clips[clip];
    if(!c || !c.frameFrag) return 0;
    return c.frameFrag[Math.max(0, Math.min(c.frameFrag.length - 1, frame))] || 0;
};

function computeCrop(){
    const head = clips[0].init;
    const W = Math.max(1, Math.round(cssW * dpr));
    const H = Math.max(1, Math.round(cssH * dpr));
    const s = Math.max(W / head.width, H / head.height);
    const sw = W / s, sh = H / s;
    // armazenado e desenhado no menor entre a tela e a resolução real do vídeo: nunca maior que a fonte
    const rw = Math.max(1, Math.round(Math.min(W, sw)));
    const rh = Math.max(1, Math.round(Math.min(H, sh)));
    const next = { sx: (head.width - sw) / 2, sy: (head.height - sh) / 2, sw, sh, rw, rh,
        bytes: keepFrames ? head.width * head.height * 1.5 : rw * rh * 4 };
    // recorte igual (o ResizeObserver avisa uma vez ao começar, sem mudança): os frames em decodificação
    // continuam valendo. Só um recorte novo invalida o trabalho em curso
    const same = crop && crop.sx === next.sx && crop.sy === next.sy && crop.rw === next.rw && crop.rh === next.rh && crop.bytes === next.bytes;
    crop = next;
    if(!same) cropId++;
    if(canvas.width !== rw || canvas.height !== rh){
        canvas.width = rw;
        canvas.height = rh;
        drawnKey = -1;
    }
}

function capacity(){
    return Math.max(20, Math.floor(budgetBytes / crop.bytes));
}

function makeDecoder(clip){
    if(decoder && decoder.state !== "closed"){
        try{ decoder.close(); }catch(e){}
    }
    const c = clips[clip];
    decoder = new VideoDecoder({
        output: (frame) => {
            const frameIndex = Math.round(frame.timestamp * c.fps / 1e6);
            const k = key(clip, frameIndex);
            if(keepFrames){
                // sem conversão aqui: o recorte é aplicado no desenho, e o frame serve a qualquer tamanho
                if(!active){ frame.close(); return; }
                store(k, frame);
                return;
            }
            const done = (bitmap) => {
                frame.close();
                if(!bitmap) return;
                if(jobCrop !== cropId || !active){ bitmap.close(); return; }
                store(k, bitmap);
            };
            toBitmap(frame).then(done, () => done(null));
        },
        error: () => {
            // codec recuperado pelo navegador (aba em segundo plano) ou erro de decodificação:
            // recria no próximo trabalho; o GOP em curso é refeito
            decoder = null;
            decoderClip = -1;
            if(job){ ready.delete(job.clip * 1000 + job.frag); job = null; }
            scheduleDecode();
        }
    });
    const config = { codec: codecConfig.codec, codedWidth: c.init.width, codedHeight: c.init.height, optimizeForLatency: true };
    if(c.init.format === "avc1" && c.init.description) config.description = c.init.description;
    if(codecConfig.hw) config.hardwareAcceleration = "prefer-hardware";
    decoder.configure(config);
    decoderClip = clip;
}

// recorte cover + escala no tamanho armazenado. createImageBitmap quando aceita VideoFrame;
// senão um OffscreenCanvas de rascunho
let scratch = null;
function toBitmap(frame){
    const c = crop;
    if(!toBitmap.noCreate){
        return createImageBitmap(frame, c.sx, c.sy, c.sw, c.sh, { resizeWidth: c.rw, resizeHeight: c.rh, resizeQuality: "medium" })
            .catch(() => { toBitmap.noCreate = true; return toBitmap(frame); });
    }
    if(!scratch || scratch.width !== c.rw || scratch.height !== c.rh) scratch = new OffscreenCanvas(c.rw, c.rh);
    const sctx = scratch.getContext("2d", { alpha: false });
    sctx.drawImage(frame, c.sx, c.sy, c.sw, c.sh, 0, 0, c.rw, c.rh);
    return Promise.resolve(scratch.transferToImageBitmap());
}

function store(k, bitmap){
    const old = cache.get(k);
    if(old){ cacheBytes -= sizeOf(old); old.close(); }
    cache.set(k, bitmap);
    cacheBytes += sizeOf(bitmap);
    draw();
    evict();
}

const distance = (k) => {
    const clip = Math.floor(k / 100000);
    const frame = k % 100000;
    // distância na viagem inteira (cada vídeo continua o anterior)
    return Math.abs(journeyFrame(clip, frame) - journeyFrame(target.clip, target.frame));
};

function evict(){
    const cap = capacity();
    if(cache.size <= cap) return;
    const order = [...cache.keys()].sort((a, b) => distance(b) - distance(a));
    for(const k of order){
        if(cache.size <= cap) break;
        if(k === drawnKey) continue;
        const bitmap = cache.get(k);
        cacheBytes -= sizeOf(bitmap);
        bitmap.close();
        cache.delete(k);
        ready.delete(Math.floor(k / 100000) * 1000 + fragOf(Math.floor(k / 100000), k % 100000));
    }
}

function freeCache(){
    for(const [k, bitmap] of cache){
        if(k === drawnKey) continue;
        bitmap.close();
        cache.delete(k);
    }
    cacheBytes = [...cache.values()].reduce((a, b) => a + sizeOf(b), 0);
    ready.clear();
    if(decoder && decoder.state !== "closed"){
        try{ decoder.close(); }catch(e){}
    }
    decoder = null;
    decoderClip = -1;
    job = null;
}

// frame do alvo, ou o já pronto mais próximo dele na viagem (vídeos vizinhos só se encontram na
// emenda, que é a mesma imagem)
function draw(){
    if(!ctx || !crop) return;
    const want = key(target.clip, target.frame);
    let best = cache.has(want) ? want : -1;
    if(best < 0){
        let d = Infinity;
        for(const k of cache.keys()){
            const e = distance(k);
            if(e < d){ d = e; best = k; }
        }
    }
    if(best < 0 || best === drawnKey) return;
    paint(cache.get(best));
    drawnKey = best;
    postMessage({ drawn: { clip: Math.floor(best / 100000), frame: best % 100000 } });
}

function paint(img){
    if(keepFrames) ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, canvas.width, canvas.height);
    else ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
}

function decodeGop(clip, frag){
    const c = clips[clip];
    if(!decoder || decoderClip !== clip || decoder.state !== "configured") makeDecoder(clip);
    const samples = c.samples[frag] || (c.samples[frag] = parseFragment(c.data[frag], c.init));
    job = { clip, frag };
    jobCrop = cropId;
    const d = decoder;
    for(const s of samples){
        d.decode(new EncodedVideoChunk({
            type: s.key ? "key" : "delta",
            timestamp: Math.round(s.time / c.init.timescale * 1e6),
            duration: Math.round(s.dur / c.init.timescale * 1e6),
            data: c.data[frag].subarray(s.offset, s.offset + s.size)
        }));
    }
    d.flush().then(() => {
        if(job && job.clip === clip && job.frag === frag){
            ready.add(clip * 1000 + frag);
            job = null;
        }
        scheduleDecode();
    }, () => {
        // reset (alvo saltou) ou decodificador fechado: o próximo trabalho é escolhido de novo
        if(job && job.clip === clip && job.frag === frag) job = null;
        scheduleDecode();
    });
}

// trabalho seguinte: GOP do alvo; depois os vizinhos na direção do movimento, se couberem no teto
function candidates(){
    const out = [];
    const push = (clip, frag) => {
        if(clip < floorClip || clip >= clips.length) return;
        const n = clips[clip].frags.length;
        if(frag < 0){ if(clip > 0) push(clip - 1, clips[clip - 1].frags.length + frag); return; }
        if(frag >= n){ if(clip + 1 < clips.length) push(clip + 1, frag - n); return; }
        out.push({ clip, frag });
    };
    const tf = fragOf(target.clip, target.frame);
    push(target.clip, tf);
    // GOPs inteiros até cobrir PREFETCH frames à frente e BEHIND atrás (GOP de 16 ou de 8)
    const gop = Math.max(1, Math.round(clips[target.clip].frames / clips[target.clip].frags.length));
    const ahead = Math.ceil(PREFETCH / gop), behind = Math.ceil(BEHIND / gop);
    for(let i = 1; i <= ahead; i++) push(target.clip, tf + i * dir);
    for(let i = 1; i <= behind; i++) push(target.clip, tf - i * dir);
    return out;
}

let decodeQueued = false;
function scheduleDecode(){
    if(decodeQueued) return;
    decodeQueued = true;
    Promise.resolve().then(() => {
        decodeQueued = false;
        nextDecode();
    });
}

// um GOP vizinho cabe se houver espaço livre ou frames mais distantes do alvo que ele para sair
function fits(clip, frag){
    const c = clips[clip];
    const first = c.frameFrag.indexOf(frag);
    const size = c.frameFrag.lastIndexOf(frag) - first + 1;
    const near = Math.min(distance(key(clip, first)), distance(key(clip, first + size - 1)));
    let room = capacity() - cache.size;
    for(const k of cache.keys()) if(distance(k) > near + size) room++;
    return room >= size;
}

function nextDecode(){
    if(!booted || !crop || fatal || !active || job) return;
    const list = candidates();
    for(let i = 0; i < list.length; i++){
        const { clip, frag } = list[i];
        if(ready.has(clip * 1000 + frag)){
            // "pronto" sem o frame do alvo no cache (saiu pelo teto antes do fim do GOP): refaz o GOP
            if(i > 0 || cache.has(key(target.clip, target.frame))) continue;
            ready.delete(clip * 1000 + frag);
        }
        if(!clips[clip].data[frag]) continue;   // ainda na rede
        if(i > 0 && !fits(clip, frag)) return;  // vizinho não cabe: espera o alvo andar
        decodeGop(clip, frag);
        return;
    }
}

function setTarget(clip, frame, dest){
    const c = clips[clip];
    if(!c || !c.frames) return;
    frame = Math.max(0, Math.min(c.frames - 1, frame));
    aim = dest && clips[dest.clip] && clips[dest.clip].frames
        ? { clip: dest.clip, frame: Math.max(0, Math.min(clips[dest.clip].frames - 1, dest.frame)) } : null;
    const before = journeyFrame(target.clip, target.frame);
    const after = journeyFrame(clip, frame);
    if(after !== before) dir = after > before ? 1 : -1;
    target = { clip, frame };
    draw();
    // trabalho em curso longe do alvo (scroll rápido): descarta; os frames já prontos ficam
    const tf = fragOf(clip, frame);
    if(job && !ready.has(clip * 1000 + tf) && clips[clip].data[tf] &&
        (job.clip !== clip || Math.abs(job.frag - tf) > 1)){
        try{ decoder.reset(); }catch(e){}
        decoderClip = -1;
        job = null;
    }
    scheduleDecode();
    pumpNet();
}

// vídeos antes de `n` não voltam mais (CoreMedia: a transição de abertura já tocou): saem os bytes
// baixados e os frames decodificados deles, e a rede e a decodificação não voltam a eles
function setFloor(n){
    floorClip = Math.max(0, Math.min(n, clips.length - 1));
    if(net.busy && net.clip >= 0 && net.clip < floorClip && net.abort) net.abort.abort();
    if(job && job.clip < floorClip){
        try{ decoder.reset(); }catch(e){}
        decoderClip = -1;
        job = null;
    }
    for(const [k, img] of cache){
        if(Math.floor(k / 100000) >= floorClip || k === drawnKey) continue;
        cacheBytes -= sizeOf(img);
        img.close();
        cache.delete(k);
    }
    for(const r of [...ready]) if(Math.floor(r / 1000) < floorClip) ready.delete(r);
    for(let i = 0; i < floorClip; i++){
        if(clips[i]){ clips[i].data = clips[i].data.map(() => null); clips[i].samples = []; }
    }
    scheduleDecode();
    pumpNet();
}

function fail(reason){
    if(fatal) return;
    fatal = true;
    if(net.abort) net.abort.abort();
    freeCache();
    postMessage({ fatal: reason });
}

// ---------- mensagens ----------

onmessage = (event) => {
    const m = event.data;
    if(m.boot){
        boot(m.boot);
        return;
    }
    if(m.go){
        go = true;
        if(openPending){ openFirst(openPending); openPending = null; }
        return;
    }
    if(m.init){
        // canvas da página (transferido): a decodificação começa quando houver também o índice do 01
        canvas = m.canvas;
        ctx = canvas.getContext("2d", { alpha: false });
        cssW = m.width; cssH = m.height; dpr = m.dpr;
        if(clips[0]){ computeCrop(); scheduleDecode(); }
        return;
    }
    if(fatal) return;
    if(m.size){
        cssW = m.size.width; cssH = m.size.height; dpr = m.size.dpr;
        if(!canvas || !clips[0]) return;
        const old = crop;
        computeCrop();
        if(old && old.rw === crop.rw && old.rh === crop.rh && old.sx === crop.sx && old.sy === crop.sy) return;
        if(keepFrames){
            // o cache não depende do recorte: só redesenha no tamanho novo
            drawnKey = -1;
            draw();
            return;
        }
        // recorte novo: os frames prontos não servem mais; o da tela fica até o novo chegar
        const keep = drawnKey >= 0 ? cache.get(drawnKey) : null;
        for(const [k, bitmap] of cache) if(bitmap !== keep) bitmap.close();
        cache.clear(); ready.clear(); cacheBytes = 0;
        if(keep){ paint(keep); cache.set(drawnKey, keep); cacheBytes = sizeOf(keep); }
        if(job){ try{ decoder.reset(); }catch(e){} decoderClip = -1; job = null; }
        scheduleDecode();
        return;
    }
    if(m.target){
        setTarget(m.target.clip, m.target.frame, m.dest);
        return;
    }
    if(m.floor !== undefined){
        if(booted) setFloor(m.floor);
        return;
    }
    if(m.active !== undefined){
        // hero fora da tela: libera os frames decodificados (os bytes baixados ficam)
        active = m.active;
        if(!active) freeCache();
        else{ drawnKey = -1; scheduleDecode(); }
        return;
    }
    if(m.visible !== undefined){
        visible = m.visible;
        if(visible){ drawnKey = -1; draw(); scheduleDecode(); }
        return;
    }
};

// rede de volta: não espera a próxima tentativa agendada
addEventListener("online", () => {
    if(!net.timer) return;
    clearTimeout(net.timer);
    net.timer = 0;
    net.failures = 0;
    (net.retry || pumpNet)();
});
