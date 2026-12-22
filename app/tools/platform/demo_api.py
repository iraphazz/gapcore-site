"""API de demonstração para capturar as telas da GAPCORE Platform (Decisão 2 = b: dados ilustrativos).

Responde só às rotas que as telas da landing usam, no formato de src/modules/crm/api.ts e src/core/*.ts.
Tudo aqui é fictício (pessoas, empresas, telefones, valores) e as capturas levam o rótulo "Dados ilustrativos".
Nada é gravado em disco; o estado vive na memória enquanto o processo roda.

Uso: py demo_api.py [porta]   (padrão 8091; o Vite aponta para ele com API_PROXY_TARGET)
"""
import json, os, pathlib, re, sys, unicodedata
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8091
def virtual_now():
    """Horário fixo da demonstração: hoje às 10h20 de Brasília (13h20 UTC). A página usa o mesmo (capturas/cdp.py)."""
    brt = datetime.now(timezone.utc) - timedelta(hours=3)
    return datetime(brt.year, brt.month, brt.day, 13, 20, tzinfo=timezone.utc)
NOW = virtual_now()
iso = lambda d: d.isoformat().replace("+00:00", "Z")
ago = lambda **k: iso(NOW - timedelta(**k))
ahead = lambda **k: iso(NOW + timedelta(**k))
day = lambda n: (NOW + timedelta(days=n)).date().isoformat()

USERS = [
    {"id": "u1", "name": "Ana Lima"},
    {"id": "u2", "name": "Bruno Costa"},
    {"id": "u3", "name": "Carla Mendes"},
]
U = {u["id"]: u for u in USERS}
COMPANY = {"id": "c1", "name": "Empresa Demonstração"}
SESSION = {"user": {"id": "u1", "name": "Ana Lima", "email": "ana@exemplo.com", "provider": "password", "role": "admin"},
           "company": COMPANY, "modules": ["crm", "world", "prospect", "social"]}

STAGES = [
    {"id": "s1", "name": "Novo lead", "position": 0},
    {"id": "s2", "name": "Contato feito", "position": 1},
    {"id": "s3", "name": "Proposta enviada", "position": 2},
    {"id": "s4", "name": "Negociação", "position": 3},
]
PIPELINES = [{"id": "p1", "name": "Vendas", "position": 0, "stages": STAGES}]
SOURCES = [{"id": "src1", "name": "Site"}, {"id": "src2", "name": "WhatsApp"}, {"id": "src3", "name": "Indicação"}, {"id": "src4", "name": "GapCore World"}]
LOSS = [{"id": "l1", "name": "Preço"}, {"id": "l2", "name": "Sem resposta"}, {"id": "l3", "name": "Escolheu outra opção"}]

ORGS_SEED = [
    ("o1", "Padaria Grão Dourado", "Alimentação", "Belo Horizonte", "MG", "u2"),
    ("o2", "Clínica Bem Viver", "Saúde", "Contagem", "MG", "u1"),
    ("o3", "Auto Peças Estrada", "Autopeças", "Betim", "MG", "u3"),
    ("o4", "Studio Movimento", "Academia", "Belo Horizonte", "MG", "u2"),
    ("o5", "Café da Praça", "Cafeteria", "Nova Lima", "MG", "u1"),
    ("o6", "Ótica Foco", "Varejo", "Belo Horizonte", "MG", "u3"),
    ("o7", "Construtora Alicerce", "Construção", "Sete Lagoas", "MG", "u1"),
    ("o8", "Pet Shop Patinhas", "Pet shop", "Contagem", "MG", "u2"),
]
CONTACTS_SEED = [
    ("k1", "Mariana Rocha", "Proprietária", "o1", "u2"),
    ("k2", "Rafael Souza", "Gerente administrativo", "o2", "u1"),
    ("k3", "Juliana Alves", "Compradora", "o3", "u3"),
    ("k4", "Pedro Martins", "Sócio", "o4", "u2"),
    ("k5", "Camila Ferreira", "Proprietária", "o5", "u1"),
    ("k6", "Lucas Oliveira", "Gerente", "o6", "u3"),
    ("k7", "Fernanda Ribeiro", "Diretora", "o7", "u1"),
    ("k8", "Thiago Barbosa", "Proprietário", "o8", "u2"),
    ("k9", "Beatriz Cardoso", "Recepção", "o2", "u1"),
    ("k10", "Gustavo Pereira", "Financeiro", "o7", "u3"),
]
person = lambda uid: dict(U[uid]) if uid else None
ORGS = {}
for i, (oid, name, seg, city, uf, owner) in enumerate(ORGS_SEED):
    ORGS[oid] = {"id": oid, "name": name, "segment": seg, "city": city, "state": uf, "owner": person(owner),
                 "phone": f"(31) 3000-00{i+10}", "email": f"contato@{oid}.exemplo.com", "website": f"https://{oid}.exemplo.com",
                 "contacts": 0, "openDeals": 0, "filledBy": {}, "custom": {}, "enrichedAt": None,
                 "createdAt": ago(days=40 - i * 3), "updatedAt": ago(days=i + 1)}
CONTACTS = {}
for i, (kid, name, job, oid, owner) in enumerate(CONTACTS_SEED):
    CONTACTS[kid] = {"id": kid, "name": name, "jobTitle": job, "organization": {"id": oid, "name": ORGS[oid]["name"]},
                     "owner": person(owner), "phone": f"(31) 90000-{1000+i:04d}", "email": f"{name.split()[0].lower()}@exemplo.com",
                     "openDeals": 0, "filledBy": {}, "custom": {}, "createdAt": ago(days=35 - i * 2), "updatedAt": ago(hours=5 + i * 7)}
    ORGS[oid]["contacts"] += 1

# Perfil aberto no vídeo "Contatos e Empresas": cadastro completo, sempre fictício (sem CNPJ: a Receita não é consultada)
ORGS["o5"].update(legalName="Café da Praça Demonstração Ltda.", address="Rua Exemplo, 100, Centro")
ORG_EVENTS = {"o5": [
    {"id": 2, "type": "organization.updated", "actorKind": "user", "actorName": "Ana Lima", "data": {"fields": ["phone", "segment"]}, "createdAt": ago(days=2)},
    {"id": 1, "type": "organization.created", "actorKind": "user", "actorName": "Ana Lima", "data": {}, "createdAt": ago(days=28)},
]}
def search(rows, text):
    """A busca das listas: nome ou telefone, sem diferenciar maiúsculas e acentos."""
    norm = lambda s: "".join(c for c in unicodedata.normalize("NFD", (s or "").lower()) if not unicodedata.combining(c))
    return [r for r in rows.values() if not text or norm(text) in norm(r["name"]) or norm(text) in norm(r["phone"])]

DEALS_SEED = [  # id, título, valor (R$), etapa, contato, dono, origem, nota, dias na etapa, próxima tarefa
    ("d1", "Automação de atendimento", 4800, "s1", "k1", "u2", "src2", 4, 1, ("Ligar para apresentar", "call", 2)),
    ("d2", "CRM para a recepção", 3600, "s1", "k9", "u1", "src1", 3, 0, None),
    ("d3", "Site institucional", 6200, "s1", "k6", "u3", "src4", 3, 2, ("Enviar portfólio", "email", 26)),
    ("d4", "Gestão de redes sociais", 2900, "s2", "k5", "u1", "src3", 5, 3, ("Reunião de briefing", "meeting", 20)),
    ("d5", "Agenda automatizada", 3900, "s2", "k4", "u2", "src2", 4, 1, ("Follow-up no WhatsApp", "whatsapp", 5)),
    ("d6", "Campanha Meta Ads", 5400, "s2", "k3", "u3", "src1", 3, 6, None),
    ("d7", "Landing page de lançamento", 7800, "s3", "k7", "u1", "src3", 5, 2, ("Revisar proposta", "task", 28)),
    ("d8", "Integração com planilhas", 2400, "s3", "k8", "u2", "src4", 3, 4, ("Ligar sobre a proposta", "call", -20)),
    ("d9", "Fluxos de WhatsApp", 5200, "s3", "k2", "u1", "src2", 4, 1, ("Enviar contrato", "email", 48)),
    ("d10", "Branding e identidade", 9600, "s4", "k10", "u3", "src3", 5, 3, ("Reunião final", "meeting", 50)),
    ("d11", "Atendimento com IA", 8400, "s4", "k1", "u2", "src1", 4, 2, ("Confirmar condições", "call", 24)),
]
DEALS = {}
for i, (did, title, val, st, kid, owner, src, rating, stale, task) in enumerate(DEALS_SEED):
    c = CONTACTS[kid]
    org = c["organization"]
    DEALS[did] = {"id": did, "pipelineId": "p1", "stageId": st, "title": title, "valueCents": val * 100,
                  "contact": {"id": kid, "name": c["name"], "phone": c["phone"], "email": c["email"]}, "organization": org,
                  "owner": person(owner), "source": next(s for s in SOURCES if s["id"] == src), "rating": rating, "status": "open",
                  "lossReason": None, "expectedCloseOn": day(10 + i * 3), "position": i, "stageChangedAt": ago(days=stale),
                  "closedAt": None, "createdAt": ago(days=12 + i), "updatedAt": ago(hours=3 + i), "custom": {},
                  "nextTask": ({"id": f"t{did}", "title": task[0], "kind": task[1], "dueAt": iso(NOW + timedelta(hours=task[2]))} if task else None),
                  "products": 1}
    CONTACTS[kid]["openDeals"] += 1
    ORGS[org["id"]]["openDeals"] += 1

def org_ref(oid): return {"id": oid, "name": ORGS[oid]["name"]}
def contact_ref(kid):
    c = CONTACTS[kid]; return {"id": kid, "name": c["name"], "phone": c["phone"], "email": c["email"]}

TASKS = []
for d in DEALS.values():
    if d["nextTask"]:
        t = d["nextTask"]
        TASKS.append({"id": t["id"], "kind": t["kind"], "title": t["title"], "dueAt": t["dueAt"], "durationMin": 30, "doneAt": None,
                      "deal": {"id": d["id"], "name": d["title"]}, "contact": d["contact"], "organization": d["organization"],
                      "owner": d["owner"], "createdAt": ago(days=2), "calendar": None})

def bootstrap():
    return {"pipelines": PIPELINES, "sources": SOURCES, "lossReasons": LOSS, "users": USERS, "seesAll": True, "whatsapp": True,
            "email": True, "fields": [], "me": "u1", "google": {"available": False, "connected": False}, "googleUsers": [],
            "ai": True, "aiAvailable": True}

def home():
    open_deals = [d for d in DEALS.values() if d["status"] == "open"]
    pipe = sum(d["valueCents"] for d in open_deals) / 100
    funnel = []
    for s in STAGES:
        ds = [d for d in open_deals if d["stageId"] == s["id"]]
        funnel.append({"stage": s["name"], "count": 0, "value": 0})
    # funil cumulativo (quem passou por cada etapa), terminando em ganhas
    counts = [24, 17, 11, 7]; values = [118000, 86500, 61200, 43800]
    funnel = [{"stage": s["name"], "count": counts[i], "value": values[i]} for i, s in enumerate(STAGES)]
    funnel.append({"stage": "Ganhas", "count": 5, "value": 31400})
    t0 = NOW.replace(minute=0, second=0)  # 10h de Brasília
    agenda = [
        {"id": "a1", "at": iso(t0 + timedelta(hours=1)), "durationMin": 30, "title": "Reunião de briefing", "who": "Camila Ferreira", "kind": "video"},
        {"id": "a2", "at": iso(t0 + timedelta(hours=3)), "durationMin": 20, "title": "Ligar sobre a proposta", "who": "Thiago Barbosa", "kind": "call"},
        {"id": "a3", "at": iso(t0 + timedelta(hours=5)), "durationMin": 45, "title": "Apresentação da proposta", "who": "Fernanda Ribeiro", "kind": "meeting"},
    ]
    activity = [
        {"id": "e1", "who": "Bruno Costa", "what": "moveu", "target": "Atendimento com IA para Negociação", "at": ago(minutes=12)},
        {"id": "e2", "who": "Formulário do site", "what": "criou o lead", "target": "CRM para a recepção", "at": ago(minutes=48)},
        {"id": "e3", "who": "Ana Lima", "what": "enviou a proposta", "target": "Landing page de lançamento", "at": ago(hours=2)},
        {"id": "e4", "who": "Carla Mendes", "what": "ganhou", "target": "Cardápio digital", "at": ago(hours=5)},
    ]
    crm = {"pipeline": {"series": [41, 44, 43, 48, 52, 55, round(pipe / 1000)], "value": pipe},
           "conversion": {"series": [17, 18, 18, 19, 20, 20, 21], "value": 20.8},
           "funnel": funnel, "agenda": agenda,
           "goal": {"team": True, "metric": "revenue", "month": NOW.strftime("%Y-%m"),
                    "cell": {"target": 6000000, "achieved": 3140000, "projected": 5230000, "percent": 52.3, "projectedPercent": 87.2}},
           "highlights": [{"label": "Negociações abertas", "value": str(len(open_deals))}, {"label": "Ganhas no mês", "value": "5"}],
           "badge": 3, "activity": activity}
    return {"modules": {"crm": crm, "world": None, "prospect": None, "social": None}}

def report():
    def row(i, name, count, value, won, wonv, lost, openn, openv, td):
        return {"id": i, "name": name, "count": count, "value": value, "won": won, "wonValue": wonv, "lost": lost, "open": openn, "openValue": openv, "tasksDone": td}
    series = []
    for k in range(30):
        d = (NOW - timedelta(days=29 - k)).date().isoformat()
        series.append({"date": d, "created": [1, 0, 2, 1, 1, 0, 0][k % 7] + (1 if k % 5 == 0 else 0), "won": {4: 480000, 11: 920000, 17: 290000, 22: 840000, 27: 610000}.get(k, 0), "lost": 1 if k in (8, 19) else 0})
    return {"created": {"count": 24, "value": 11800000}, "won": {"count": 5, "value": 3140000}, "lost": {"count": 2, "value": 860000},
            "open": {"count": 11, "value": sum(d["valueCents"] for d in DEALS.values())}, "conversion": 20.8, "avgTicket": 628000, "avgCycleDays": 18,
            "stages": [row(s["id"], s["name"], c, v, 0, 0, 0, o, ov, 0) for s, c, v, o, ov in zip(STAGES, [24, 17, 11, 7], [11800000, 8650000, 6120000, 4380000], [3, 3, 3, 2], [1460000, 1220000, 1540000, 1800000])],
            "owners": [row("u1", "Ana Lima", 9, 4520000, 2, 1260000, 1, 4, 2370000, 14), row("u2", "Bruno Costa", 8, 3980000, 2, 1080000, 0, 4, 1950000, 11), row("u3", "Carla Mendes", 7, 3300000, 1, 800000, 1, 3, 2120000, 9)],
            "sources": [row("src2", "WhatsApp", 9, 4100000, 2, 1180000, 1, 4, 0, 0), row("src1", "Site", 7, 3600000, 1, 760000, 0, 3, 0, 0), row("src3", "Indicação", 5, 2900000, 2, 1200000, 0, 3, 0, 0), row("src4", "GapCore World", 3, 1200000, 0, 0, 1, 1, 0, 0)],
            "lossReasons": [row("l1", "Preço", 1, 540000, 0, 0, 1, 0, 0, 0), row("l2", "Sem resposta", 1, 320000, 0, 0, 1, 0, 0, 0)],
            "series": series,
            "forecast": [row("f1", (NOW + timedelta(days=30 * k)).strftime("%Y-%m"), c, v, 0, 0, 0, c, v, 0) for k, (c, v) in enumerate([(5, 2640000), (4, 2280000), (2, 1100000)])],
            "tasks": {"overdue": 1, "today": 2, "upcoming": 6}, "tasksDone": 34}

HUB = {"integrations": [
    {"id": "i1", "kind": "whatsapp", "name": "WhatsApp comercial", "status": "active", "config": {"provider": "waha"}, "received": 312, "sent": 287, "failures": 0, "lastEventAt": ago(minutes=6), "createdAt": ago(days=30)},
    {"id": "i2", "kind": "webhook_in", "name": "Formulário do site", "status": "active", "config": {"createDeal": True, "stageId": "s1", "sourceId": "src1"}, "tokenHint": "…a91f", "received": 64, "sent": 0, "failures": 1, "lastEventAt": ago(minutes=48), "createdAt": ago(days=26)},
    {"id": "i3", "kind": "gsheet", "name": "Planilha de leads", "status": "active", "config": {"intervalMin": 15, "createDeal": True, "stageId": "s1"}, "received": 41, "sent": 0, "failures": 0, "lastEventAt": ago(hours=1), "createdAt": ago(days=21)},
    {"id": "i4", "kind": "webhook_out", "name": "Avisar o financeiro", "status": "active", "config": {"url": "https://exemplo.com/webhook", "events": ["deal.won"]}, "received": 0, "sent": 5, "failures": 0, "lastEventAt": ago(hours=5), "createdAt": ago(days=14)},
], "receita": True, "hookBase": "https://app.exemplo.com/api/hooks/", "waha": True,
    "events": [{"type": "deal.created", "label": "Negociação criada", "default": True}, {"type": "deal.won", "label": "Venda ganha", "default": True}, {"type": "deal.lost", "label": "Negociação perdida", "default": False}],
    "targets": ["name", "phone", "email", "company", "cnpj", "jobTitle", "title", "value", "note", "externalId", "ignore"]}

def conv(kid, preview, mins, unread, waiting, direction, deal=None, assigned="u1"):
    return {"contact": contact_ref(kid), "assignedTo": person(assigned), "status": "open", "lastMessageAt": ago(minutes=mins),
            "lastInAt": ago(minutes=mins), "lastOutAt": ago(minutes=mins + 30), "lastDirection": direction, "preview": preview,
            "waitingSince": ago(minutes=mins) if waiting else None, "unread": unread, "deal": deal}
INBOX = [
    conv("k5", "Perfeito! Podemos marcar a reunião para amanhã?", 4, 2, True, "in", {"id": "d4", "name": "Gestão de redes sociais"}),
    conv("k2", "Recebi a proposta, vou passar para a diretoria.", 26, 0, False, "in", {"id": "d9", "name": "Fluxos de WhatsApp"}),
    conv("k8", "Vocês integram com a planilha que já usamos?", 72, 1, True, "in", {"id": "d8", "name": "Integração com planilhas"}, "u2"),
    conv("k4", "Combinado, aguardo o retorno.", 190, 0, False, "out", {"id": "d5", "name": "Agenda automatizada"}, "u2"),
]
COUNTS = {"mine": 2, "unassigned": 0, "waiting": 2, "all": 4, "resolved": 9, "unread": 3}

MESSAGES = {"k5": [
    ("in", "Oi! Vi o trabalho de vocês com redes sociais e queria entender como funciona.", 180),
    ("out", "Olá, Camila! Fazemos o planejamento, a criação dos posts e a gestão das redes. Você já publica com frequência?", 170),
    ("in", "Publico pouco, uns dois posts por semana, e sem planejamento. Queria algo mais organizado para o café.", 150),
    ("out", "Entendi. Posso te mostrar um plano mensal com calendário de conteúdo. Que tal uma reunião rápida?", 40),
    ("in", "Perfeito! Podemos marcar a reunião para amanhã?", 4),
]}
def messages(kid):
    out = []
    for i, (d, body, mins) in enumerate(MESSAGES.get(kid, [])):
        out.append({"id": f"m{kid}{i}", "direction": d, "channel": "whatsapp", "body": body,
                    "status": "received" if d == "in" else "read", "author": "Ana Lima" if d == "out" else None, "sentAt": ago(minutes=mins)})
    c = CONTACTS[kid]
    return {"messages": out, "canSend": True, "phone": c["phone"], "canEmail": True, "email": c["email"]}

AI_SUMMARY = {"summary": "Camila quer organizar as redes sociais do café: hoje publica cerca de dois posts por semana, sem planejamento. Aceitou conhecer um plano mensal com calendário de conteúdo.",
              "wants": "Um plano mensal de conteúdo e uma reunião amanhã.", "mood": "interessado"}
AI_REPLIES = ["Claro, Camila! Amanhã às 10h ou às 15h fica bom para você?",
              "Combinado! Te envio o convite da reunião e, antes, um exemplo de calendário de conteúdo.",
              "Ótimo! Amanhã apresento o plano mensal. Qual horário funciona melhor?"]
AI_UPDATE = {"deal": {"id": "d4", "name": "Gestão de redes sociais"}, "suggestions": [
    {"id": "stage", "label": "Mover para Proposta enviada", "reason": "A cliente aceitou ver o plano mensal.", "stageId": "s3"},
    {"id": "task", "label": "Criar tarefa: Reunião de apresentação (amanhã)", "reason": "Ela pediu a reunião para amanhã.", "taskKind": "meeting", "taskTitle": "Reunião de apresentação do plano", "taskDueAt": ahead(hours=22)},
]}

AUTOMATIONS = [
    {"id": "au1", "name": "Novo lead do site: ligar em 1 hora", "trigger": {"type": "deal_created", "by": "integration"}, "action": {"type": "create_task", "kind": "call", "title": "Ligar para o novo lead", "dueInMinutes": 60, "owner": "deal_owner"}, "active": True, "createdAt": ago(days=20), "runs": 64, "failures": 0, "lastRunAt": ago(minutes=48)},
    {"id": "au2", "name": "Proposta enviada: lembrete no WhatsApp", "trigger": {"type": "stage_entered", "stageId": "s3", "by": "any"}, "action": {"type": "send_whatsapp", "text": "Olá! Conseguiu ver a proposta? Fico à disposição."}, "active": True, "createdAt": ago(days=18), "runs": 23, "failures": 0, "lastRunAt": ago(hours=3)},
    {"id": "au3", "name": "Parada há 5 dias: avisar o gestor", "trigger": {"type": "deal_stale", "days": 5}, "action": {"type": "notify", "to": "managers"}, "active": True, "createdAt": ago(days=12), "runs": 7, "failures": 0, "lastRunAt": ago(days=1)},
]

# ── GAPCORE World ──────────────────────────────────────────────────────────
# Estabelecimentos REAIS do OpenStreetMap: a resposta do Overpass guardada por tools/world/fetch_data.py (busca única).
# Nada é consultado na rede aqui. Só "Adicionar ao CRM" cai nos dados ilustrativos desta API (empresa e negociação).
WORLD_DATA = pathlib.Path(os.environ.get("WORLD_DATA", r"C:\Users\rapha\Downloads\Gapcorev2\gapcore-v2\app\tools\world\data"))
WORLD = {"ready": False, "added": {}}
def world_city(ibge):
    f = WORLD_DATA / f"overpass-{ibge}.json"
    if not f.exists(): return {"status": "ready", "elements": [], "fetchedAt": iso(NOW)}
    body = json.loads(f.read_text("utf-8"))
    meta = json.loads((WORLD_DATA / "meta.json").read_text("utf-8")).get("overpass", {})
    return {"status": "ready", "elements": body["elements"], "fetchedAt": meta.get("baixado_em")}
def world_add(b):
    bid = b.get("id", "")
    if bid in WORLD["added"]: return dict(WORLD["added"][bid], already=True)
    n = len(WORLD["added"]) + 1
    oid, did = f"ow{n}", f"dw{n}"
    ORGS[oid] = {"id": oid, "name": b.get("name"), "segment": b.get("kind"), "city": b.get("city"), "state": b.get("state"),
                 "owner": person("u1"), "phone": b.get("phone"), "email": None, "website": b.get("website"), "address": b.get("address"),
                 "contacts": 0, "openDeals": 1, "filledBy": {}, "custom": {}, "enrichedAt": None, "createdAt": iso(NOW), "updatedAt": iso(NOW)}
    DEALS[did] = {"id": did, "pipelineId": "p1", "stageId": "s1", "title": b.get("name"), "valueCents": 0, "contact": None,
                  "organization": org_ref(oid), "owner": person("u1"), "source": next(s for s in SOURCES if s["id"] == "src4"),
                  "rating": 0, "status": "open", "lossReason": None, "expectedCloseOn": None, "position": -n,
                  "stageChangedAt": iso(NOW), "closedAt": None, "createdAt": iso(NOW), "updatedAt": iso(NOW), "custom": {},
                  "nextTask": None, "products": 0}
    WORLD["added"][bid] = {"businessId": bid, "organizationId": oid, "dealId": did, "already": False}
    return WORLD["added"][bid]

def json_out(h, code, obj):
    raw = b"" if obj is None else json.dumps(obj, ensure_ascii=False).encode("utf-8")
    h.send_response(code)
    h.send_header("Content-Type", "application/json; charset=utf-8")
    h.send_header("Content-Length", str(len(raw)))
    h.end_headers()
    if raw: h.wfile.write(raw)

UNKNOWN = set()

class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def body(self):
        n = int(self.headers.get("Content-Length") or 0)
        try: return json.loads(self.rfile.read(n) or b"{}")
        except Exception: return {}
    def route(self, method):
        u = urlparse(self.path); p = u.path.removeprefix("/api"); q = {k: v[0] for k, v in parse_qs(u.query).items()}
        m = lambda pat: re.fullmatch(pat, p)
        if method == "GET":
            if p == "/auth/me": return 200, SESSION
            if p == "/auth/config": return 200, {"google": {"enabled": False}}
            if p == "/home": return 200, home()
            if p == "/notifications": return 200, {"items": [], "unread": 0, "email": False}
            if p == "/team": return 200, {"members": [{"id": u["id"], "email": f"{u['name'].split()[0].lower()}@exemplo.com", "name": u["name"], "role": "admin" if u["id"] == "u1" else "seller", "status": "active", "createdAt": ago(days=60), "lastLoginAt": ago(hours=2)} for u in USERS], "invites": []}
            if p == "/crm/bootstrap": return 200, bootstrap()
            if p == "/crm/deals":
                ds = [d for d in DEALS.values() if d["status"] == q.get("status", "open") and d["pipelineId"] == q.get("pipelineId", "p1")]
                if q.get("contactId"): ds = [d for d in ds if d["contact"] and d["contact"]["id"] == q["contactId"]]
                if q.get("organizationId"): ds = [d for d in ds if d["organization"] and d["organization"]["id"] == q["organizationId"]]
                return 200, {"deals": sorted(ds, key=lambda d: d["position"])}
            if (r := m(r"/crm/deals/(\w+)")): return 200, {"deal": DEALS[r[1]]}
            if m(r"/crm/deals/\w+/items"): return 200, {"items": [{"id": "it1", "name": "Plano mensal", "quantity": 1, "unitPriceCents": 290000, "discountCents": 0, "totalCents": 290000}]}
            if m(r"/crm/deals/\w+/proposals"): return 200, {"proposals": []}
            if p == "/crm/contacts": return 200, {"contacts": [c for c in search(CONTACTS, q.get("q")) if q.get("organizationId") in (None, c["organization"]["id"])]}
            if (r := m(r"/crm/contacts/(\w+)")): return 200, {"contact": CONTACTS[r[1]]}
            if (r := m(r"/crm/contacts/(\w+)/messages")): return 200, messages(r[1])
            if p == "/crm/organizations": return 200, {"organizations": search(ORGS, q.get("q"))}
            if (r := m(r"/crm/organizations/(\w+)")): return 200, {"organization": ORGS[r[1]]}
            if (r := m(r"/crm/organizations/(\w+)/timeline")): return 200, {"events": ORG_EVENTS.get(r[1], []), "notes": []}
            if m(r"/crm/\w+/\w+/timeline"): return 200, {"events": [], "notes": []}
            if p == "/crm/tasks": return 200, {"tasks": [t for t in TASKS if q.get("organizationId") in (None, t["organization"]["id"]) and q.get("contactId") in (None, t["contact"]["id"])]}
            if p == "/crm/tasks/summary": return 200, {"summary": {"overdue": 1, "today": 2, "upcoming": 6}}
            if p == "/crm/inbox": return 200, {"conversations": INBOX, "counts": COUNTS}
            if p == "/crm/inbox/summary": return 200, {"counts": COUNTS}
            if (r := m(r"/crm/inbox/(\w+)")): return 200, {"conversation": next(c for c in INBOX if c["contact"]["id"] == r[1])}
            if p == "/crm/reports": return 200, report()
            if p == "/crm/integrations": return 200, HUB
            if m(r"/crm/integrations/\w+/logs"): return 200, {"logs": []}
            if m(r"/crm/integrations/\w+/whatsapp"): return 200, {"state": {"state": "connected", "account": "(31) 90000-0000", "name": "Empresa Demonstração"}}
            if p == "/crm/ai": return 200, {"ai": {"available": True, "enabled": True, "acceptedBy": "Ana Lima", "acceptedAt": ago(days=10), "monthlyLimit": 500, "usedThisMonth": 86}}
            if p == "/crm/automations": return 200, {"automations": AUTOMATIONS}
            if m(r"/crm/automations/\w+/runs"): return 200, {"runs": []}
            if p == "/crm/goals": return 200, {"goals": {"month": NOW.strftime("%Y-%m"), "daysInMonth": 31, "daysElapsed": NOW.day, "rows": [
                {"user": None, "revenue": {"target": 6000000, "achieved": 3140000, "projected": 5230000, "percent": 52.3, "projectedPercent": 87.2}, "deals": {"target": 8, "achieved": 5, "projected": 8, "percent": 62.5, "projectedPercent": 100}},
                {"user": person("u1"), "revenue": {"target": 2400000, "achieved": 1260000, "projected": 2100000, "percent": 52.5, "projectedPercent": 87.5}, "deals": {"target": 3, "achieved": 2, "projected": 3, "percent": 66.7, "projectedPercent": 100}},
                {"user": person("u2"), "revenue": {"target": 2000000, "achieved": 1080000, "projected": 1800000, "percent": 54, "projectedPercent": 90}, "deals": {"target": 3, "achieved": 2, "projected": 3, "percent": 66.7, "projectedPercent": 100}},
                {"user": person("u3"), "revenue": {"target": 1600000, "achieved": 800000, "projected": 1330000, "percent": 50, "projectedPercent": 83.1}, "deals": {"target": 2, "achieved": 1, "projected": 2, "percent": 50, "projectedPercent": 100}}]}}
            if p == "/crm/world": return 200, {"added": [dict(a, already=True) for a in WORLD["added"].values()]}
            if (r := m(r"/world/cities/(\d+)/businesses")):
                # a tela mostra "Buscando comércios no OpenStreetMap…" até a captura liberar (/__demo/world-ready)
                return (200, world_city(int(r[1]))) if WORLD["ready"] else (202, {"status": "loading"})
            if p == "/crm/google": return 200, {"google": {"available": False, "connected": False}}
            if p == "/crm/company-settings": return 200, {"settings": {"replyAlertMinutes": 15}}
            if p == "/crm/products": return 200, {"products": []}
            if p == "/crm/trash": return 200, {"items": []}
            if p == "/team/modules": return 200, {"modules": []}
        else:
            b = self.body()
            if (r := m(r"/crm/deals/(\w+)")) and method == "PATCH":
                d = DEALS[r[1]]
                for k in ("stageId", "position", "title", "valueCents", "rating"):
                    if k in b: d[k] = b[k]
                if "stageId" in b: d["stageChangedAt"] = iso(NOW)
                return 200, {"deal": d}
            if p == "/crm/world": return 200, {"added": world_add(b)}
            if p == "/__demo/reset-deals":  # o vídeo do Kanban volta ao estado inicial para o tema seguinte
                DEALS["d4"].update(stageId="s2", position=3); return 204, None
            if p == "/__demo/world-ready": WORLD["ready"] = True; return 204, None
            if p == "/__demo/world-reset":
                for a in WORLD["added"].values(): ORGS.pop(a["organizationId"], None); DEALS.pop(a["dealId"], None)
                WORLD["added"].clear(); WORLD["ready"] = False; return 204, None
            if (r := m(r"/crm/deals/(\w+)/win")): DEALS[r[1]]["status"] = "won"; return 200, {"deal": DEALS[r[1]]}
            if m(r"/crm/contacts/\w+/ai/summary"): return 200, {"summary": AI_SUMMARY}
            if m(r"/crm/contacts/\w+/ai/replies"): return 200, {"replies": AI_REPLIES}
            if m(r"/crm/contacts/\w+/ai/update"): return 200, {"update": AI_UPDATE}
            if m(r"/crm/inbox/\w+/read") or p == "/notifications/read": return 204, None
            if p == "/auth/logout": return 204, None
        UNKNOWN.add(f"{method} {p}")
        print("sem rota:", method, p, flush=True)
        return 404, {"error": {"code": "not_found", "message": "Não disponível na demonstração."}}
    def handle_any(self, method):
        try: code, obj = self.route(method)
        except Exception as e:
            print("erro:", method, self.path, repr(e), flush=True); code, obj = 500, {"error": {"code": "demo", "message": str(e)}}
        json_out(self, code, obj)
    def do_GET(self): self.handle_any("GET")
    def do_POST(self): self.handle_any("POST")
    def do_PATCH(self): self.handle_any("PATCH")
    def do_PUT(self): self.handle_any("PUT")
    def do_DELETE(self): self.handle_any("DELETE")

if __name__ == "__main__":
    print(f"API de demonstração em http://127.0.0.1:{PORT}", flush=True)
    ThreadingHTTPServer(("127.0.0.1", PORT), H).serve_forever()
