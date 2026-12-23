"""Capturas reais do GAPCORE World (Fase 5): o frontend da Platform rodando localmente + a API de demonstração.

- Estabelecimentos: dados REAIS do OpenStreetMap de Florianópolis, lidos do arquivo guardado por fetch_data.py.
- Rede do Chrome travada por --host-resolver-rules: só 127.0.0.1, servicodados.ibge.gov.br e tiles.openfreemap.org
  (mapa de ruas real do produto, autorizado pelo dono só para esta captura). Todo o resto não resolve, inclusive o
  Google Fonts: a Inter vem do pacote local do app (@fontsource-variable/inter), injetada na página.
- Perfil persistente do Chrome (cache HTTP em disco): rodar de novo não baixa de novo os tiles já vistos.

Uso (com demo_api.py na 8091, recém-iniciada, e o Vite da Platform na 5173):
  py tools/world/capture.py            # captura real (com OpenFreeMap)
  py tools/world/capture.py ensaio     # ensaio do roteiro SEM OpenFreeMap (perfil descartável)
  py tools/world/capture.py kanban     # só o Kanban de destino, sem nenhum acesso à internet (não precisa do mapa)
Saída: platform-local/capturas/world/<tema>/*.png (2×) e geometry.json (posição do globo na tela real)
"""
import base64, json, os, pathlib, subprocess, sys, tempfile, time, urllib.request
sys.path.insert(0, r"C:\Users\rapha\Downloads\Gapcorev2\hero-ui-testes")
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "platform"))
from cdp_ws import WS
from cdp import CHROME, TOURS, virtual_now_ms

APP = "http://127.0.0.1:5173/"
API = "http://127.0.0.1:8091/api"
ROOT = pathlib.Path(r"C:\Users\rapha\Downloads\Gapcorev2\platform-local\capturas")
OUT = ROOT / "world"
FONT = pathlib.Path(__file__).resolve().parents[2] / "node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2"
FONT_EXT = FONT.with_name("inter-latin-ext-wght-normal.woff2")
W, H, S = 1440, 900, 2
ENSAIO = len(sys.argv) > 1 and sys.argv[1] == "ensaio"
KANBAN = len(sys.argv) > 1 and sys.argv[1] == "kanban"

# Centro de Florianópolis (enquadramento do passo 5) e o estabelecimento do passo 6 (dado real do OSM).
CENTRO = [[-48.5560, -27.5985], [-48.5445, -27.5925]]
NEGOCIO = "node/14447508601"  # Caprese, Praça Olívio Amorim 10 (OSM)

# O Kanban de destino é ilustrativo: um negócio real nunca aparece como negociação (Ajuste 5.6).
EXEMPLO = {"id": "exemplo", "name": "Restaurante (exemplo)", "kind": "Restaurante"}

ALLOW = ["127.0.0.1"] if KANBAN else ["127.0.0.1", "servicodados.ibge.gov.br"] + ([] if ENSAIO else ["tiles.openfreemap.org"])
RULES = "MAP * ~NOTFOUND, " + ", ".join(f"EXCLUDE {h}" for h in ALLOW)


def font_css():
    b64 = lambda p: base64.b64encode(p.read_bytes()).decode()
    face = lambda p, rng: (f"@font-face{{font-family:'Inter';font-style:normal;font-weight:100 900;font-display:block;"
                           f"src:url(data:font/woff2;base64,{b64(p)}) format('woff2');unicode-range:{rng}}}")
    return face(FONT, "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD") + \
        face(FONT_EXT, "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+1E00-1E9F,U+20A0-20AB,U+20AD-20C4,U+2C60-2C7F,U+A720-A7FF")


class Browser:
    def __init__(self, port=9371):
        profile = tempfile.mkdtemp(prefix="world-ensaio-") if ENSAIO or KANBAN else str(ROOT / "world-chrome-profile")
        self.proc = subprocess.Popen([CHROME, f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
            "--headless=new", "--use-angle=d3d11", "--ignore-gpu-blocklist", "--no-first-run", "--no-default-browser-check",
            "--hide-scrollbars", "--force-color-profile=srgb", "--lang=pt-BR", f"--host-resolver-rules={RULES}", "about:blank"])
        for _ in range(80):
            try: tabs = json.load(urllib.request.urlopen(f"http://127.0.0.1:{port}/json")); break
            except Exception: time.sleep(0.2)
        self.ws = WS([t for t in tabs if t["type"] == "page"][0]["webSocketDebuggerUrl"])
        self.ws.call("Page.enable"); self.ws.call("Runtime.enable")
        seed = "".join(f"localStorage.setItem('gapcore.tour.{t}.v1','done');" for t in TOURS)
        clock = f"""(()=>{{const OFF={virtual_now_ms()}-Date.now();const _D=Date;class D extends _D{{constructor(...a){{if(a.length===0)super(_D.now()+OFF);else super(...a)}}static now(){{return _D.now()+OFF}}}};window.Date=D;}})();"""
        self.ws.call("Page.addScriptToEvaluateOnNewDocument", source=clock)
        css = json.dumps(font_css())
        self.ws.call("Page.addScriptToEvaluateOnNewDocument", source=f"""try{{{seed}if(!localStorage.getItem('gapcore.theme'))localStorage.setItem('gapcore.theme','night');localStorage.setItem('gapcore.quality','high');}}catch(e){{}}
          window.__errs=[];addEventListener('error',e=>__errs.push(String(e.message)));addEventListener('unhandledrejection',e=>__errs.push(String(e.reason)));
          document.addEventListener('DOMContentLoaded',()=>{{const s=document.createElement('style');s.textContent={css};document.head.appendChild(s);}});""")
        self.ws.call("Emulation.setTimezoneOverride", timezoneId="America/Sao_Paulo")
        # Câmera sem animação (o World respeita o movimento reduzido: fitBounds/flyTo com duração 0, sem giro ocioso)
        self.ws.call("Emulation.setEmulatedMedia", features=[{"name": "prefers-reduced-motion", "value": "reduce"}])
        self.ws.call("Emulation.setDeviceMetricsOverride", width=W, height=H, deviceScaleFactor=S, mobile=False)

    def ev(self, js):
        r = self.ws.call("Runtime.evaluate", expression=js, awaitPromise=True, returnByValue=True)
        if "exceptionDetails" in r: print("JS:", r["exceptionDetails"].get("exception", {}).get("description", r["exceptionDetails"]))
        return r.get("result", {}).get("value")

    def goto(self, url, settle):
        self.ws.call("Page.navigate", url=url)
        for _ in range(150):
            time.sleep(0.1)
            if self.ev("document.readyState==='complete'"): break
        time.sleep(settle)

    def shot(self, path):
        d = self.ws.call("Page.captureScreenshot", format="png")["data"]
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(base64.b64decode(d)); print("  ", path.name)

    def close(self):
        self.proc.terminate()


# O World não expõe o mapa: a API dele (a mesma que a tela usa) fica no useRef do componente.
FIND_REF = """(pred)=>{const el=document.querySelector('.world__canvas');if(!el)return null;const k=Object.keys(el).find(k=>k.startsWith('__reactFiber$'));
  for(let f=el[k];f;f=f.return){for(let s=f.memoizedState;s&&typeof s==='object'&&'next' in s;s=s.next){const v=s.memoizedState;
  if(v&&typeof v==='object'&&'current' in v&&v.current&&pred(v.current))return v.current}}return null}"""
CLICK_ITEM = """(t)=>{const el=[...document.querySelectorAll('.world__item, button')].find(e=>e.textContent.includes(t));if(!el)return false;el.click();return true}"""
TYPE = """(sel,v)=>{const i=document.querySelector(sel);if(!i)return false;const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
  set.call(i,v);i.dispatchEvent(new Event('input',{bubbles:true}));return true}"""
HALO = """(()=>{const h=document.querySelector('.world__halo'),c=document.querySelector('.world__canvas');if(!h||!c)return null;
  const m=/translate\\(([-\\d.]+)px, ([-\\d.]+)px\\)/.exec(h.style.transform)||[];const r=parseFloat(h.style.getPropertyValue('--r'));const b=c.getBoundingClientRect();
  return {x:b.left+parseFloat(m[1]),y:b.top+parseFloat(m[2]),r,canvas:{x:b.left,y:b.top,w:b.width,h:b.height},vw:innerWidth,vh:innerHeight,
  readout:document.querySelector('.world__readout')?.textContent}})()"""


def api(path, body=None):
    req = urllib.request.Request(API + path, data=json.dumps(body or {}).encode("utf-8"), method="POST", headers={"Content-Type": "application/json"})
    urllib.request.urlopen(req).read()


def kanban(b, theme, d):
    api("/__demo/world-reset"); api("/crm/world", EXEMPLO)
    b.goto(APP + f"?tema={theme}#/", 2)
    b.ev(f"localStorage.setItem('gapcore.theme','{theme}')")
    b.goto(APP + f"?tema={theme}&c=1#/crm", 5); b.shot(d / "crm-world-kanban.png")
    # onde o card está na tela de 1440 × 900: o fim do voo em src/content/world.ts
    print("  card:", b.ev("""(()=>{const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);while(w.nextNode())if(w.currentNode.data.includes('Restaurante (exemplo)')){
      let e=w.currentNode.parentElement;while(e&&e.getBoundingClientRect().height<60)e=e.parentElement;const r=e.getBoundingClientRect();return JSON.stringify([r.left,r.top,r.width,r.height])}})()"""))


def run(b, theme, geometry):
    d = OUT / ("ensaio-" + theme if ENSAIO else theme)
    api("/__demo/world-reset")
    b.goto(APP + f"?tema={theme}#/", 2)  # mesma origem: o localStorage fica acessível
    b.ev(f"localStorage.setItem('gapcore.theme','{theme}')")
    b.goto(APP + f"?tema={theme}&w=1#/world", 9)  # URL nova = recarga de verdade (só o hash não recarrega); b.shot(d / "w-globo.png")
    geometry.setdefault(theme, {})["globo"] = b.ev(HALO)

    print("  Brasil:", b.ev(f"({CLICK_ITEM})('Começar pelo Brasil')")); time.sleep(7); b.shot(d / "w-brasil.png")
    geometry[theme]["brasil"] = b.ev(HALO)

    print("  SC:", b.ev(f"({CLICK_ITEM})('Santa Catarina')")); time.sleep(6)
    b.ev(f"({TYPE})('.world__search input','Flori')"); time.sleep(1.2); b.shot(d / "w-estado.png")

    print("  Florianópolis:", b.ev(f"({CLICK_ITEM})('Florianópolis')")); time.sleep(9); b.shot(d / "w-cidade.png")

    api("/__demo/world-ready"); time.sleep(6); b.shot(d / "w-comercios.png")

    ok = b.ev(f"(()=>{{const m=({FIND_REF})(v=>typeof v.flyToBounds==='function');if(!m)return false;m.flyToBounds({json.dumps(CENTRO)},{{maxZoom:16.4}});return true}})()")
    print("  centro:", ok); time.sleep(9); b.shot(d / "w-centro.png")
    geometry[theme]["centro"] = b.ev(HALO)

    ok = b.ev(f"(()=>{{const f=({FIND_REF})(v=>typeof v==='function');if(!f)return false;f({json.dumps(NEGOCIO)});return true}})()")
    print("  negócio:", ok); time.sleep(6); b.shot(d / "w-detalhe.png")

    kanban(b, theme, d)
    print("  erros:", b.ev("__errs"))


def main():
    b = Browser()
    geometry = {}
    try:
        for theme in ("night", "sunrise"):
            print(theme)
            if KANBAN: kanban(b, theme, OUT / theme)
            else: run(b, theme, geometry)
    finally:
        b.close()
    if KANBAN: return
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / ("geometry-ensaio.json" if ENSAIO else "geometry.json")).write_text(json.dumps(geometry, indent=2, ensure_ascii=False), "utf-8")


if __name__ == "__main__":
    main()
