# GAPCORE World na landing (Fase 5)

## Regras do dono (21/12/2026)
- Internet só para as APIs públicas do **IBGE** e do **OpenStreetMap/Overpass**. O **OpenFreeMap** (`tiles.openfreemap.org`,
  o mapa de ruas real do produto) foi autorizado **só para a captura**.
- Estabelecimentos: **dados reais do OpenStreetMap** de uma cidade real, **buscados uma vez** e guardados aqui. Nada inventado.
- Só "Adicionar ao CRM" e o Kanban de destino usam dados ilustrativos, com o selo "Dados ilustrativos".
- O globo ilustrado da landing nunca é apresentado como tela do produto (legenda "Ilustração · não é a tela do produto").

## Cidade
**Florianópolis (SC)**, IBGE 4205407: capital, com comunidade OSM ativa e o centro bem mapeado.
Overpass (overpass-api.de), 21/12/2026: **2.500 estabelecimentos** (o mesmo teto do produto; a tela mostra
"mostrando os primeiros encontrados"), base OSM de 2026-12-21T18:49:46Z. Consulta idêntica à do backend
(`internal/world/overpass.go`). Detalhes em `data/meta.json`.
Estabelecimento do passo 6 (só aparece no cartão do mapa, `w-detalhe`): **Caprese** (restaurante, Praça Olívio Amorim, 10 — `node/14447508601`), com endereço, telefone,
site e horário do OSM.

## Arquivos
| Arquivo | O que faz | Rede |
|---|---|---|
| `fetch_data.py` | Busca única: Overpass (Florianópolis) + IBGE (estados, municípios de SC, malhas). Não consulta de novo se o arquivo existe. | Overpass, IBGE |
| `data/` | `overpass-4205407.json` (resposta bruta, ODbL), `meta.json`, `ibge/*.json` | — |
| `capture.py` | Capturas reais a 2× nos dois temas. Chrome isolado com `--host-resolver-rules`: só 127.0.0.1, IBGE e OpenFreeMap resolvem; a Inter vem do pacote local. Perfil persistente (cache em disco) em `platform-local/capturas/world-chrome-profile`. | IBGE, OpenFreeMap |
| `capture.py kanban` | Refaz só o Kanban de destino (`crm-world-kanban`), com o cartão "Restaurante (exemplo)" | nenhuma (só 127.0.0.1) |
| `encode.py` | AVIF + WebP (1600 e 2880 px) em `public/media/world/<tema>/` | — |
| `build_globe.py` | Dados do globo ilustrado (`public/media/world/globo.json`): Natural Earth 1:110m do pacote `world-atlas` já instalado + contornos do IBGE guardados | — |

A API de demonstração (`tools/platform/demo_api.py`) ganhou as rotas do World: `GET /api/world/cities/{ibge}/businesses`
lê o arquivo do Overpass (nunca a rede) e responde "loading" até a captura chamar `POST /api/__demo/world-ready`;
`GET/POST /api/crm/world` cria a empresa e a negociação ilustrativas; `POST /api/__demo/world-reset` volta ao início.

## Refazer as capturas (sem nova busca no Overpass)
```
py tools/platform/demo_api.py 8091
cd ../../platform-local/GapCorePlatform-main && set API_PROXY_TARGET=http://127.0.0.1:8091 && npx vite --port 5173 --strictPort --host 127.0.0.1
py tools/world/capture.py ensaio   # roteiro sem OpenFreeMap (confere o fluxo)
py tools/world/capture.py kanban   # só o Kanban de destino, sem internet
py tools/world/capture.py          # captura real (OpenFreeMap: precisa de autorização do dono)
py tools/world/encode.py
py tools/world/build_globe.py
```
Brutos: `Gapcorev2/platform-local/capturas/world/<tema>/*.png` e `geometry.json` (posição do globo na tela real).

## Encaixe (match cut)
O globo do MapLibre em z3,3 é perspectivo: o raio do halo (494 px em 1440) não serve para alinhar o Brasil. O raio
ortográfico equivalente foi medido pelo Brasil da captura (522 × 524 px → ~786 px). Valores em `src/content/world.ts`.
