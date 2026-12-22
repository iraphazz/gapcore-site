# Capturas da GAPCORE Platform (Fase 4)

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
   Também grava o card arrastado no Kanban, quadro a quadro.
5. `encode.py` gera AVIF + WebP (1600 e 2880 px) e o vídeo do Kanban (MP4 H.264 + WebM, 3,6 s, com poster).

## Refazer
```
# terminal 1: API de demonstração (reinicie antes de capturar: o arraste muda o estado)
py tools/platform/demo_api.py 8091
# terminal 2: frontend da Platform
cd ../../platform-local/GapCorePlatform-main
set API_PROXY_TARGET=http://127.0.0.1:8091 && npx vite --port 5173 --strictPort --host 127.0.0.1
# terminal 3
py tools/platform/capture.py          # all | screens | drag
py tools/platform/encode.py           # all | stills | video
```
Brutos (PNG 2×, cerca de 130 MB): `Gapcorev2/platform-local/capturas/raw` (variável `PLATFORM_RAW`).

## Por que não o vídeo de referência
Os quadros de `referencias/frames` têm dados quase vazios, qualidade de vídeo comprimido e não mostram
Relatórios nem o Assistente de IA. As capturas novas cobrem os 6 passos da seção 6.3 com telas reais.
