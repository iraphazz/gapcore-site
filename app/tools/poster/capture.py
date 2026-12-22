"""Captura o poster da figura com o próprio motor. uso: py -I tools/poster/capture.py"""
import base64, io, json, os, subprocess, sys, tempfile, time, urllib.request
from PIL import Image
sys.path.insert(0, r"C:\Users\rapha\Downloads\Gapcorev2\hero-ui-testes")
from cdp_ws import WS

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, "..", "..", "public", "media", "hero"))
os.makedirs(OUT, exist_ok=True)
engine = open(os.path.join(HERE, ".tmp", "engine.js"), encoding="utf-8").read()
html = os.path.join(HERE, ".tmp", "capture.html")
open(html, "w", encoding="utf-8").write(
    "<!doctype html><html><body style='margin:0;background:transparent'><canvas id=c></canvas><script>var exports={};\n"
    + engine + "\n</script></body></html>")

CDP = 9352
chrome = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
prof = tempfile.mkdtemp(prefix="poster-")
p = subprocess.Popen([chrome, f"--remote-debugging-port={CDP}", f"--user-data-dir={prof}", "--headless=new",
                      "--use-angle=d3d11", "--ignore-gpu-blocklist", "--no-first-run", "about:blank"])
try:
    for _ in range(50):
        try: tabs = json.load(urllib.request.urlopen(f"http://127.0.0.1:{CDP}/json")); break
        except Exception: time.sleep(0.2)
    ws = WS([t for t in tabs if t["type"] == "page"][0]["webSocketDebuggerUrl"])
    ws.call("Page.enable"); ws.call("Runtime.enable")
    ws.call("Emulation.setDeviceMetricsOverride", width=1200, height=1200, deviceScaleFactor=1, mobile=False)
    ws.call("Page.navigate", url="file:///" + html.replace("\\", "/"))
    time.sleep(1.5)
    ev = lambda js: ws.call("Runtime.evaluate", expression=js, awaitPromise=True, returnByValue=True).get("result", {})
    print("renderer:", ev("(()=>{const g=document.createElement('canvas').getContext('webgl');const e=g.getExtension('WEBGL_debug_renderer_info');return g.getParameter(e?e.UNMASKED_RENDERER_WEBGL:g.RENDERER)})()").get("value"))
    for size in (960, 480):
        r = ev(f"""(()=>{{
          const c=document.createElement('canvas'); document.body.replaceChildren(c); const S={size};
          c.style.width=S+'px'; c.style.height=S+'px';
          const f=createGapcoreFigure(c,{{surface:70000,eyes:0,rings:0,dprMax:1,tintAmount:1,reduced:true,settle:true}});
          const b=boxFrame(S); f.setFrame(S,S,b.cx,b.cy,b.unit); f.setState('idle');
          const url=c.toDataURL('image/png'); f.destroy(); return url; }})()""")
        png = os.path.join(HERE, ".tmp", f"poster-{size}.png")
        open(png, "wb").write(base64.b64decode(r["value"].split(",", 1)[1]))
        rgba = Image.open(png).convert("RGBA")
        # Sobre preto opaco: o alfa sozinho passava de 60 KB. No Hero o poster usa mix-blend-mode: screen,
        # então o preto some e só a luz das partículas soma sobre o fundo.
        bg = Image.new("RGBA", rgba.size, (0, 0, 0, 255)); bg.alpha_composite(rgba); img = bg.convert("RGB")
        best = None
        for q in (85, 80, 75, 70, 65, 60, 55, 50, 45, 40):
            buf = io.BytesIO()
            img.save(buf, "WEBP", quality=q, method=6)
            print(size, q, buf.tell())
            if buf.tell() <= 60 * 1024:
                best = (q, buf.getvalue()); break
        assert best, "nao coube em 60 KB"
        open(os.path.join(OUT, f"figura-poster-{size}.webp"), "wb").write(best[1])
        print("gravado", size, "q", best[0], len(best[1]), "bytes")
finally:
    p.terminate()
