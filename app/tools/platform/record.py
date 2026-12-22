"""Grava os 6 vídeos da seção Platform: o frontend REAL rodando localmente, com a API de demonstração.

Cada quadro (30 por segundo) é uma captura 2× da página com o relógio dela (timers, requestAnimationFrame, animações e
transições CSS) avançado em 1/30 s: as animações da interface saem na velocidade real, sem quadros perdidos. A seta do mouse é desenhada por cima (a captura headless não
a mostra) e segue os mesmos eventos de mouse que a interface recebe. Sem internet: tudo que não é 127.0.0.1 é bloqueado,
e a fonte Inter (que o frontend busca no Google Fonts) é servida do node_modules da landing.

No celular, três temas usam o layout responsivo do próprio produto (janela de 600 px), porque a parte importante não cabe
num recorte fixo da tela grande; os outros três são recortes da mesma gravação (encode.py, RECORTES).

Saída: PLATFORM_RAW/../video/<tema>-<id>.mkv (2880×1800) e <tema>-<id>-mob.mkv (1200×2000), quase sem perda.
Depois: encode.py videos.
Uso: py record.py [id,id|all] [night|sunrise|both] [desk|mob]
"""
import base64, json, math, os, socket, subprocess, sys, time, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cdp
from cdp import Browser, APP
RAW = os.environ.get("PLATFORM_RAW", r"C:\Users\rapha\Downloads\Gapcorev2\platform-local\capturas\raw")
OUT = os.path.join(RAW, "..", "video")
HERE = os.path.dirname(os.path.abspath(__file__))
FONT = os.path.join(HERE, "..", "..", "node_modules", "@fontsource-variable", "inter", "files", "inter-latin-wght-normal.woff2")
API = os.environ.get("DEMO_API", "http://127.0.0.1:8091")
W, H, S, FPS = 1440, 900, 2, 30
FADE = 0.5  # s: começo parado de cada vídeo, usado na fusão do fim com o começo (encode.py)

CURSOR = r"""(()=>{const c=document.createElement('div');c.id='__cursor';c.style.cssText='position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;width:26px;height:26px;filter:drop-shadow(0 2px 4px rgb(0 0 0/.55));transform-origin:3px 2px';
c.innerHTML='<svg width="26" height="26" viewBox="0 0 26 26"><path d="M4 2.5v18.2l4.9-4.4 3 6.9 3.3-1.4-3-6.8h6.6z" fill="#fff" stroke="#17121f" stroke-width="1.4" stroke-linejoin="round"/></svg>';document.body.appendChild(c);
window.__cur=(x,y,p)=>{c.style.transform=`translate(${x-3}px,${y-2}px) scale(${p?.86:1})`}})()"""
CLOCK = r"""(()=>{const R={raf:requestAnimationFrame.bind(window),caf:cancelAnimationFrame.bind(window),st:setTimeout.bind(window),ct:clearTimeout.bind(window),pn:performance.now.bind(performance)};
let on=false,vt=0,id=1e9,off=0;const _D=Date,raf=new Map(),tm=new Map(),seen=new WeakSet();
performance.now=()=>on?vt:R.pn();
class D extends _D{constructor(...a){if(a.length===0)super(D.now());else super(...a)}static now(){return on?off+vt:_D.now()}}window.Date=D;
window.requestAnimationFrame=f=>{if(!on)return R.raf(f);raf.set(++id,f);return id};window.cancelAnimationFrame=i=>raf.delete(i)||R.caf(i);
window.setTimeout=(f,d=0,...a)=>{if(!on||typeof f!=='function')return R.st(f,d,...a);tm.set(++id,{t:vt+(+d||0),f:()=>f(...a)});return id};window.clearTimeout=i=>tm.delete(i)||R.ct(i);
delete Element.prototype.animate; // framer-motion passa a animar por requestAnimationFrame, que segue este relógio
const anims=dt=>{for(const a of document.getAnimations()){if(a.playState==='finished'||a.playState==='idle')continue;if(!seen.has(a)){seen.add(a);a.pause();}
  const end=a.effect?.getComputedTiming().endTime??Infinity,t=(+a.currentTime||0)+dt;if(t>=end)a.finish();else a.currentTime=t}};
window.__clock={start(){vt=R.pn();off=_D.now()-vt;on=true;anims(0)},
step(dt){vt+=dt;for(const [k,x] of [...tm].sort((a,b)=>a[1].t-b[1].t))if(x.t<=vt&&tm.delete(k))x.f();const q=[...raf.values()];raf.clear();q.forEach(f=>f(vt));anims(dt);return new Promise(r=>R.raf(()=>R.st(()=>{anims(0);r()},0)))}}})()"""
# A resposta do Assistente chega depois de um instante, como num servidor de verdade (a API local responde em 1 ms).
SLOW_AI = r"""(()=>{const f=window.fetch;window.fetch=async(...a)=>{const r=await f(...a);if(String(a[0]?.url??a[0]).includes('/ai/'))await new Promise(k=>setTimeout(k,900));return r}})()"""

ease = lambda t: t * t * t * (t * (6 * t - 15) + 10)

class Rec(Browser):
    def __init__(self, theme):
        k = socket.socket(); k.bind(("127.0.0.1", 0)); port = k.getsockname()[1]; k.close()
        super().__init__(port=port, theme=theme)
        self.x, self.y, self.down = 1130.0, 640.0, 0
        self.pipe = None; self.n = 0
        self.ws.call("Page.addScriptToEvaluateOnNewDocument", source=CLOCK)
        self.ws.call("Page.addScriptToEvaluateOnNewDocument", source=SLOW_AI)
        self.ws.call("Network.enable")
        self.blocked = []
        self.ws.call("Fetch.enable", patterns=[{"urlPattern": "https://*"}, {"urlPattern": "http://*"}])
        self.font = base64.b64encode(open(FONT, "rb").read()).decode()
        raw_recv = self.ws.recv
        def recv():
            m = raw_recv()
            if m.get("method") == "Fetch.requestPaused": self.net(m["params"])
            return m
        self.ws.recv = recv

    def net(self, p):
        """Só 127.0.0.1 passa; a folha do Google Fonts vira a Inter local."""
        u, rid = p["request"]["url"], p["requestId"]
        def send(method, **k):
            self.ws.id += 1; self.ws.send({"id": self.ws.id + 10_000_000, "method": method, "params": dict(k, requestId=rid)})
        if u.startswith("http://127.0.0.1"): return send("Fetch.continueRequest")
        if "fonts.googleapis.com" in u:
            css = "@font-face{font-family:Inter;font-weight:100 900;font-display:block;src:url(data:font/woff2;base64," + self.font + ") format('woff2')}"
            return send("Fetch.fulfillRequest", responseCode=200, responseHeaders=[{"name": "Content-Type", "value": "text/css"}, {"name": "Access-Control-Allow-Origin", "value": "*"}], body=base64.b64encode(css.encode()).decode())
        self.blocked.append(u); send("Fetch.failRequest", errorReason="BlockedByClient")

    def rest(self, s):
        """Espera em tempo real SEM parar de atender o Fetch (com time.sleep a página ficaria presa)."""
        t = time.time() + s
        while time.time() < t: self.ev("1"); time.sleep(0.02)
    def goto(self, url, settle=2.5): super().goto(url, 0); self.rest(settle)
    def click_text(self, text, sel="button, a, [role=tab]", settle=1.5):
        ok = super().click_text(text, sel, 0); self.rest(settle)
        if not ok: raise SystemExit(f"não achei: {text}")
        return ok

    # ── Quadros ──
    def start(self, path):
        self.ev(CURSOR); self.mouse("mouseMoved"); self.rest(0.5)
        self.pipe = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", str(FPS), "-i", "-",
                                      "-c:v", "libx264", "-preset", "veryfast", "-crf", "8", "-pix_fmt", "yuv444p", path], stdin=subprocess.PIPE)
        self.ev("__clock.start()")
        self.wait(FADE)

    def frame(self):
        self.ev(f"__clock.step({1000 / FPS})")
        d = self.ws.call("Page.captureScreenshot", format="jpeg", quality=96, optimizeForSpeed=True)["data"]
        self.pipe.stdin.write(base64.b64decode(d)); self.n += 1

    def stop(self):
        self.pipe.stdin.close(); self.pipe.wait()

    # ── Ações ──
    def mouse(self, t, **k):
        self.ws.call("Input.dispatchMouseEvent", type=t, x=self.x, y=self.y, button="left" if self.down or t != "mouseMoved" else "none", buttons=self.down, **k)
        self.ev(f"window.__cur&&__cur({self.x},{self.y},{self.down})")

    def wait(self, s):
        for _ in range(round(s * FPS)): self.frame()

    def move(self, x, y, s, arc=0.06):
        x0, y0 = self.x, self.y; d = math.hypot(x - x0, y - y0); n = max(2, round(s * FPS))
        for i in range(1, n + 1):
            k = ease(i / n); a = math.sin(math.pi * k) * d * arc
            self.x = x0 + (x - x0) * k; self.y = y0 + (y - y0) * k - a
            self.mouse("mouseMoved"); self.frame()

    def click(self):
        self.down = 1; self.mouse("mousePressed", clickCount=1); self.wait(0.1)
        self.ws.call("Input.dispatchMouseEvent", type="mouseReleased", x=self.x, y=self.y, button="left", buttons=0, clickCount=1); self.down = 0
        self.ev(f"__cur({self.x},{self.y},0)"); self.wait(0.07)

    def type(self, text, per=0.15):
        for ch in text: self.ws.call("Input.insertText", text=ch); self.wait(per)

    def scroll(self, sel, dy, s):
        """Rolagem suave do contêiner que rola (o próprio gesto da roda do mouse seria em degraus)."""
        self.ev(f"window.__sc=(()=>{{let e=document.querySelector({json.dumps(sel)});while(e&&!(e.scrollHeight>e.clientHeight+4&&/auto|scroll/.test(getComputedStyle(e).overflowY)))e=e.parentElement;return e||document.scrollingElement}})();window.__s0=__sc.scrollTop")
        n = round(s * FPS)
        for i in range(1, n + 1): self.ev(f"__sc.scrollTop=__s0+{dy * ease(i / n)}"); self.frame()

    def at(self, sel, text=None, fx=0.5, fy=0.5):
        t = f"&&e.textContent.includes({json.dumps(text)})" if text else ""
        r = self.ev(f"(()=>{{const e=[...document.querySelectorAll({json.dumps(sel)})].find(e=>e.offsetParent!==null{t});if(!e)return null;const r=e.getBoundingClientRect();return [r.left+r.width*{fx},r.top+r.height*{fy}]}})()")
        if not r: raise SystemExit(f"não achei: {sel} {text or ''}")
        return r

HOME = (1130.0, 640.0)

def dashboard(b):
    b.move(300, 285, 1.0); b.wait(0.45)
    b.move(610, 285, 0.8); b.wait(0.4)
    b.move(360, 590, 0.9); b.wait(0.5)
    b.move(790, 590, 0.9); b.wait(0.5)
    b.move(1190, 535, 0.9); b.wait(0.5)
    b.move(*HOME, 0.7)

def negociacoes(b):
    b.move(*b.at(".crm-card", "Gestão de redes sociais", 0.42, 0.18), 1.1); b.wait(0.2)
    tx, ty = b.at(".crm-card", "Landing page de lançamento", 0.42, 1.0)
    b.down = 1; b.mouse("mousePressed", clickCount=1); b.wait(0.25)
    b.move(tx, ty + 14, 2.6, arc=0.12); b.wait(0.45)
    b.down = 0; b.mouse("mouseReleased", clickCount=1); b.wait(0.9)
    b.move(*HOME, 0.9); b.wait(0.9)

def empresas(b):
    b.move(*b.at(".crm-people .crm-search input", None, 0.4), 1.0); b.click(); b.wait(0.15)
    b.type("café"); b.wait(0.75)
    b.move(*b.at(".crm-row", "Café da Praça", 0.22), 0.8); b.wait(0.15); b.click(); b.wait(1.2)
    b.move(1210, 470, 0.9); b.scroll(".crm-drawer__body .crm-sec", 420, 1.5); b.wait(0.9)

def relatorios(b):
    b.move(210, 330, 1.0); b.wait(0.35)
    b.move(760, 330, 1.1); b.wait(0.35)
    b.scroll(".crm-reports, .crm-kpis, .crm-people, main", 330, 1.6); b.wait(0.3)
    b.move(600, 380, 0.8); b.wait(0.5)
    b.scroll(".crm-reports, .crm-kpis, .crm-people, main", -330, 1.3)
    b.move(*HOME, 0.8)

def integracoes(b):
    b.move(280, 385, 1.0); b.wait(0.3)
    b.move(600, 385, 0.7); b.wait(0.25)
    b.move(920, 385, 0.7); b.wait(0.25)
    b.move(1240, 385, 0.7); b.wait(0.3)
    b.move(1300, 529, 0.6); b.wait(0.35)
    b.move(200, 834, 1.1); b.wait(0.4)
    b.move(515, 834, 0.7); b.wait(0.35)
    b.move(*HOME, 0.7)

def ia(b):
    b.move(*b.at(".crm-assist__btn", "Sugerir resposta"), 1.2); b.wait(0.25); b.click(); b.wait(1.7)
    b.move(*b.at(".crm-assist__panel button", "Usar e editar"), 0.9); b.wait(0.6)
    y = b.y; b.move(b.x, y + 56, 0.5); b.wait(0.35); b.move(b.x, y + 112, 0.5); b.wait(1.0)

# ── Celular: janela de 600×1000 ──
def empresas_mob(b):
    b.move(*b.at(".crm-people .crm-search input", None, 0.5), 0.9); b.click(); b.wait(0.15)
    b.type("café"); b.wait(0.7)
    b.move(*b.at(".crm-row", "Café da Praça", 0.4), 0.8); b.wait(0.15); b.click(); b.wait(1.3)
    b.move(430, 300, 0.7); b.scroll(".crm-drawer__body .crm-sec", 640, 1.8); b.wait(1.0)

def relatorios_mob(b):
    b.move(130, 390, 0.9); b.wait(0.35)
    b.move(300, 390, 0.6); b.wait(0.3)
    b.move(490, 530, 0.7); b.wait(0.3)
    b.scroll("main", 480, 1.7); b.move(400, 420, 0.7); b.wait(1.2)
    b.scroll("main", -480, 1.3); b.move(*HOME_MOB, 0.6)

def ia_mob(b):
    b.move(*b.at(".crm-assist__btn", "Sugerir resposta"), 1.2); b.wait(0.25); b.click(); b.wait(1.7)
    b.move(*b.at(".crm-assist__panel button", "Usar e editar"), 0.9); b.wait(0.6)
    y = b.y; b.move(b.x, y + 65, 0.5); b.wait(0.35); b.move(b.x, y + 130, 0.5); b.wait(1.0)

HOME_MOB = (470.0, 640.0)
MOB = {"empresas": empresas_mob, "relatorios": relatorios_mob, "ia": ia_mob}
MOB_VIEW = (600, 1000)

TEMAS = {  # id: (aba do CRM ou None, roteiro)
    "dashboard": (None, dashboard), "negociacoes": ("", negociacoes), "empresas": ("Empresas", empresas),
    "relatorios": ("Relatórios", relatorios), "integracoes": ("Integrações", integracoes), "ia": ("Conversas", ia),
}

def gravar(tid, theme, mob=False):
    tab, script = TEMAS[tid]
    if mob: script = MOB[tid]
    urllib.request.urlopen(urllib.request.Request(API + "/api/__demo/reset-deals", data=b"{}", method="POST")).read()
    b = Rec(theme); os.makedirs(OUT, exist_ok=True); t0 = time.time()
    try:
        b.viewport(*(MOB_VIEW if mob else (W, H)), S)
        if mob: b.x, b.y = HOME_MOB
        b.goto(APP + ("#/" if tab is None else "#/crm"), 5)
        if tab: b.click_text(tab, settle=2.5)
        if tid == "ia": b.click_text("Camila Ferreira", sel="button,a,li,[role=button],div[tabindex]", settle=2.5)
        if mob and tid == "ia": b.ev("(document.querySelector('.crm-assist').scrollIntoView({block:'end'}),scrollTo(0,1e5))"); b.rest(1); print("assistente em y =", b.at(".crm-assist__btn")[1])
        b.start(f"{OUT}/{theme}-{tid}{'-mob' if mob else ''}.mkv"); script(b); b.stop()
        print(f"{theme}/{tid}: {b.n} quadros ({b.n / FPS:.1f} s) em {time.time() - t0:.0f} s; erros {b.ev('__errs')}; bloqueados {sorted(set(b.blocked))}", flush=True)
    finally:
        b.close()

if __name__ == "__main__":
    mob = len(sys.argv) > 3 and sys.argv[3] == "mob"
    ids = list(MOB if mob else TEMAS) if len(sys.argv) < 2 or sys.argv[1] == "all" else sys.argv[1].split(",")
    temas = ["night", "sunrise"] if len(sys.argv) < 3 or sys.argv[2] == "both" else [sys.argv[2]]
    for th in temas:
        for t in ids: gravar(t, th, mob)
