// LINHA DO TEMPO DA ENTRADA (vídeo → 3D)
// Marcas com relógio absoluto (timeOrigin + now, sub-ms) gravadas no sessionStorage: a
// transição começa no site.html e termina aqui, então as duas páginas escrevem na mesma lista.
// Custo desprezível (poucas dezenas de marcas por visita). Para ver no console:
//   localStorage.setItem("coreflow-trace", "1")

const KEY = "coreflow-trace";

export const clock = () => performance.timeOrigin + performance.now();

// marcas desta página também em memória: numa página pré-renderizada o sessionStorage é uma
// cópia, trocada pelo do site.html na ativação — aí as marcas daqui são regravadas
const own = [];

const write = (entries) => {
    try{
        const list = JSON.parse(sessionStorage.getItem(KEY) || "[]");
        const seen = new Set(list.map(([label, at]) => `${label}@${at}`));
        for(const entry of entries) if(!seen.has(`${entry[0]}@${entry[1]}`)) list.push(entry);
        list.sort((a, b) => a[1] - b[1]);
        sessionStorage.setItem(KEY, JSON.stringify(list));
    }catch{
        // sem storage (modo privado restrito): a experiência segue sem a linha do tempo
    }
};

export function mark(label, at = clock()){
    own.push([label, at]);
    write([[label, at]]);
}

if(document.prerendering) document.addEventListener("prerenderingchange", () => write(own), { once: true });

export function report(){
    let list = [];
    try{
        list = JSON.parse(sessionStorage.getItem(KEY) || "[]");
        if(localStorage.getItem(KEY) !== "1") return list;
    }catch{
        return list;
    }
    const end = list.find(([label]) => label === "dimension:ultimo-quadro") || list.find(([label]) => label === "dimension:ended");
    const zero = end ? end[1] : (list[0] ? list[0][1] : 0);
    console.table(list.map(([label, at]) => ({ marca: label, "ms desde o fim do vídeo": Math.round(at - zero) })));
    return list;
}
