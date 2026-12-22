# Capturas e vídeos da GAPCORE Platform (Fase 4 e Ajuste 5.5.3)

Telas **reais** do frontend da Platform, rodando localmente, com **dados ilustrativos** (Decisão 2 = b).
Nada aqui imita a interface: é o app de verdade, e só os dados são fictícios. Toda demonstração na landing
mostra o selo "Dados ilustrativos" e a nota "Nomes, empresas, telefones e valores são ilustrativos".

## Como foi feito (Decisão 3)
1. Cópia do repositório do frontend fora do app: `Gapcorev2/platform-local/GapCorePlatform-main`
   (descompactado de `referencias/repos/GapCorePlatform-main.zip`), com `npm ci`. Nenhum arquivo da Platform foi editado.
2. Sem Go nem PostgreSQL na máquina, o backend real não roda. Em vez dele, `demo_api.py` responde às rotas
   `/api/...` que as telas usam, no formato de `src/modules/crm/api.ts`, com dados fictícios em memória.
3. O frontend roda em modo de login automático (sem `VITE_DEV_SESSION`): com a API respondendo, ele segue o
   caminho real da sessão (`/api/auth/me`).
4. `capture.py` abre um Chrome isolado (headless, `--use-angle=d3d11`), marca os tutoriais como vistos, fixa o
   relógio da página em 10h20 (horário de Brasília, o mesmo da API) e captura a 2× (2880×1800) nos dois temas.
   São a versão parada da seção (sem JS e movimento reduzido).
5. `record.py` grava os 6 vídeos da seção, nos dois temas: o app real sendo usado, com um cursor desenhado. O relógio da
   página é controlado (cada quadro avança 1/30 s), então o movimento sai regular mesmo com a captura lenta. Só
   127.0.0.1 é liberado: nenhuma chamada sai para a internet e a Receita não é consultada.
6. `encode.py` gera AVIF + WebP das capturas (1600 e 2880 px) e, dos vídeos, WebM (AV1) + MP4 (H.264, faststart) + poster
   (o primeiro quadro), a 1920×1200 (`-desk`) e 960×864 (`-mob`). A repetição tem uma fusão de 0,5 s embutida.

| Tema | O que o vídeo mostra | Celular |
|---|---|---|
| dashboard | cursor pelos números e pelos módulos | recorte |
| negociacoes | card arrastado de "Contato feito" para "Proposta enviada" | recorte |
| empresas | busca por "café" e abertura do perfil | layout de 600 px |
| relatorios | indicadores, metas e rolagem até o gráfico | layout de 600 px |
| integracoes | central, passando pelas opções | recorte |
| ia | "Sugerir resposta" e as três sugestões | layout de 600 px |

## Refazer
```
# terminal 1: API de demonstração 
py tools/platform/demo_api.py 8091
# terminal 2: frontend da Platform
cd ../../platform-local/GapCorePlatform-main
set API_PROXY_TARGET=http://127.0.0.1:8091 && npx vite --port 5173 --strictPort --host 127.0.0.1
# terminal 3
py tools/platform/capture.py
py tools/platform/record.py all both         # desktop
py tools/platform/record.py all both mob     # celular (empresas, relatorios, ia)
py tools/platform/encode.py           # all | stills | videos [ids] [night|sunrise]
```
Brutos: `Gapcorev2/platform-local/capturas/raw` (PNG 2×, variável `PLATFORM_RAW`) e `capturas/video` (gravações, ~400 MB).

## Por que não o vídeo de referência
Os quadros de `referencias/frames` têm dados quase vazios, qualidade de vídeo comprimido e não mostram
Relatórios nem o Assistente de IA. As capturas novas cobrem os 6 passos da seção 6.3 com telas reais.
