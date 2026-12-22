"""Chrome isolado (headless, d3d11) via CDP, para capturar a Platform rodando localmente com a API de demonstração."""
import base64, json, os, subprocess, sys, tempfile, time, urllib.request
sys.path.insert(0, r"C:\Users\rapha\Downloads\Gapcorev2\hero-ui-testes")
from cdp_ws import WS

CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
APP = "http://127.0.0.1:5173/"
TOURS = ["crm.board", "crm.inbox", "crm.integrations", "crm.people", "crm.reports", "crm.settings", "crm.tasks"]

def virtual_now_ms():
    """O mesmo horário da API de demonstração: hoje às 10h20 de Brasília."""
    from datetime import datetime, timedelta, timezone
    brt = datetime.now(timezone.utc) - timedelta(hours=3)
    return int(datetime(brt.year, brt.month, brt.day, 13, 20, tzinfo=timezone.utc).timestamp() * 1000)

class Browser:
    def __init__(self, port=9361, theme="night"):
        self.port = port
        self.proc = subprocess.Popen([CHROME, f"--remote-debugging-port={port}", f"--user-data-dir={tempfile.mkdtemp(prefix='plat-')}",
            "--headless=new", "--use-angle=d3d11", "--ignore-gpu-blocklist", "--no-first-run", "--no-default-browser-check",
            "--hide-scrollbars", "--force-color-profile=srgb", "--lang=pt-BR", "about:blank"])
        for _ in range(60):
            try: tabs = json.load(urllib.request.urlopen(f"http://127.0.0.1:{port}/json")); break
            except Exception: time.sleep(0.2)
        self.ws = WS([t for t in tabs if t["type"] == "page"][0]["webSocketDebuggerUrl"])
        self.ws.call("Page.enable"); self.ws.call("Runtime.enable")
        seed = "".join(f"localStorage.setItem('gapcore.tour.{t}.v1','done');" for t in TOURS)
        clock = f"""(()=>{{const OFF={virtual_now_ms()}-Date.now();const _D=Date;class D extends _D{{constructor(...a){{if(a.length===0)super(_D.now()+OFF);else super(...a)}}static now(){{return _D.now()+OFF}}}};window.Date=D;}})();"""
        self.ws.call("Page.addScriptToEvaluateOnNewDocument", source=clock)
        self.ws.call("Page.addScriptToEvaluateOnNewDocument", source=f"""try{{{seed}localStorage.setItem('gapcore.theme','{theme}');localStorage.setItem('gapcore.quality','high');}}catch(e){{}}
          window.__errs=[];addEventListener('error',e=>__errs.push(String(e.message)));addEventListener('unhandledrejection',e=>__errs.push(String(e.reason)));""")
        self.ws.call("Emulation.setTimezoneOverride", timezoneId="America/Sao_Paulo")

    def ev(self, js):
        return self.ws.call("Runtime.evaluate", expression=js, awaitPromise=True, returnByValue=True).get("result", {}).get("value")

    def viewport(self, w, h, scale=2):
        self.ws.call("Emulation.setDeviceMetricsOverride", width=w, height=h, deviceScaleFactor=scale, mobile=False)

    def goto(self, url, settle=2.5):
        self.ws.call("Page.navigate", url=url)
        for _ in range(100):
            time.sleep(0.1)
            if self.ev("document.readyState==='complete'"): break
        time.sleep(settle)

    def click_text(self, text, sel="button, a, [role=tab]", settle=1.5):
        ok = self.ev(f"""(()=>{{const t={json.dumps(text)};const el=[...document.querySelectorAll({json.dumps(sel)})].find(e=>e.textContent.trim()===t||e.getAttribute('aria-label')===t||e.textContent.trim().startsWith(t));if(!el)return false;el.click();return true}})()""")
        time.sleep(settle); return ok

    def shot(self, path, clip=None):
        kw = {"clip": dict(clip, scale=1)} if clip else {}
        d = self.ws.call("Page.captureScreenshot", format="png", captureBeyondViewport=False, **kw)["data"]
        os.makedirs(os.path.dirname(path), exist_ok=True)
        open(path, "wb").write(base64.b64decode(d)); return path

    def close(self):
        self.proc.terminate()
