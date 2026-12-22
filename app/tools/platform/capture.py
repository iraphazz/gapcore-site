"""Capturas reais da GAPCORE Platform (frontend local + API de demonstração com dados ilustrativos).

Saída: raw/<tema>/<tela>.png a 2× (2880×1800). Os vídeos são gravados por record.py.
Pré-requisitos: demo-api/demo_api.py na porta 8091  e o Vite da Platform na 5173.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cdp import Browser, APP
# Brutos fora do app (PNG 2×, ~130 MB): Gapcorev2/platform-local/capturas/raw
OUT = os.environ.get("PLATFORM_RAW", r"C:\Users\rapha\Downloads\Gapcorev2\platform-local\capturas\raw")
W, H, S = 1440, 900, 2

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

screens("night"); screens("sunrise")
