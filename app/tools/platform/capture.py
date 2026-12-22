"""Capturas reais da GAPCORE Platform (frontend local + API de demonstração com dados ilustrativos).

Saída: raw/<tema>/<tela>.png a 2× (2880×1800) e raw/drag/NNNN.jpg (quadros do card arrastado no Kanban, tema escuro).
Pré-requisitos: demo-api/demo_api.py na porta 8091 (recém-iniciada: o arraste muda o estado) e o Vite da Platform na 5173.
"""
import json, math, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cdp import Browser, APP
# Brutos fora do app (PNG 2×, ~130 MB): Gapcorev2/platform-local/capturas/raw
OUT = os.environ.get("PLATFORM_RAW", r"C:\Users\rapha\Downloads\Gapcorev2\platform-local\capturas\raw")
W, H, S = 1440, 900, 2
which = sys.argv[1] if len(sys.argv) > 1 else "all"

def screens(theme):
    b = Browser(theme=theme)
    d = f"{OUT}/{theme}"
    try:
        b.viewport(W, H, S)
        b.goto(APP + "#/", 6); b.shot(f"{d}/home.png")
        b.goto(APP + "#/crm", 3.5); b.shot(f"{d}/crm-negociacoes.png")
        for tab, name in [("Contatos", "crm-contatos"), ("Empresas", "crm-empresas"), ("Relatórios", "crm-relatorios"), ("Integrações", "crm-integracoes")]:
            b.click_text(tab, settle=3); b.shot(f"{d}/{name}.png")
        b.click_text("Conversas", settle=2.5)
        b.click_text("Camila Ferreira", sel="button,a,li,[role=button],div[tabindex]", settle=2.5)
        b.shot(f"{d}/crm-conversa.png")
        b.click_text("Sugerir resposta", settle=2.5); b.shot(f"{d}/crm-ia-respostas.png")
        b.click_text("Resumir", settle=2.5); b.shot(f"{d}/crm-ia-resumo.png")
        b.click_text("Atualizar o CRM", settle=2.5); b.shot(f"{d}/crm-ia-atualizar.png")
        print(theme, "erros:", b.ev("__errs"))
    finally:
        b.close()

def ease(t): return t * t * (3 - 2 * t)

def drag():
    b = Browser(theme="night")
    d = f"{OUT}/drag"; os.makedirs(d, exist_ok=True)
    for f in os.listdir(d): os.remove(os.path.join(d, f))
    n = [0]
    def frame(hold=1):
        for _ in range(hold):
            data = b.ws.call("Page.captureScreenshot", format="jpeg", quality=92)["data"]
            import base64
            open(f"{d}/{n[0]:04d}.jpg", "wb").write(base64.b64decode(data)); n[0] += 1
    mouse = lambda t, x, y, **k: b.ws.call("Input.dispatchMouseEvent", type=t, x=x, y=y, button="left", **k)
    try:
        b.viewport(W, H, S)
        b.goto(APP + "#/crm", 4)
        r = b.ev("""(()=>{const cards=[...document.querySelectorAll('.crm-card')];const c=cards.find(e=>e.textContent.includes('Gestão de redes sociais')).getBoundingClientRect();
          const t=cards.find(e=>e.textContent.includes('Landing page de lançamento')).getBoundingClientRect();
          return {sx:c.left+c.width*0.42,sy:c.top+22,tx:t.left+t.width*0.42,ty:t.bottom+14}})()""")
        sx, sy, tx, ty = r["sx"], r["sy"], r["tx"], r["ty"]
        mouse("mouseMoved", sx - 60, sy + 40, buttons=0); time.sleep(0.2)
        for i in range(8):  # o cursor chega ao card
            k = ease((i + 1) / 8); mouse("mouseMoved", sx - 60 + 60 * k, sy + 40 - 40 * k, buttons=0); time.sleep(0.02); frame()
        frame(6)
        mouse("mousePressed", sx, sy, clickCount=1, buttons=1); time.sleep(0.05); frame(3)
        steps = 46
        for i in range(1, steps + 1):  # arco suave até a coluna "Proposta enviada"
            k = ease(i / steps)
            x = sx + (tx - sx) * k
            y = sy + (ty - sy) * k - math.sin(math.pi * k) * 70
            mouse("mouseMoved", x, y, buttons=1); time.sleep(0.03); frame()
        for i in range(10): time.sleep(0.03); frame()  # espera sobre a coluna (indicador de destino)
        mouse("mouseReleased", tx, ty, clickCount=1, buttons=0)
        for i in range(24): time.sleep(0.04); frame()
        mouse("mouseMoved", tx + 160, ty + 220, buttons=0)
        for i in range(10): time.sleep(0.04); frame()
        print("quadros:", n[0], "erros:", b.ev("__errs"))
    finally:
        b.close()

if which in ("all", "screens"):
    screens("night"); screens("sunrise")
if which in ("all", "drag"):
    drag()
