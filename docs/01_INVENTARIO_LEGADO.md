# GAPCORE — Inventário do legado (auditoria de 2026-12-16)

Escopo: `Gapcorev2/GapCode-main/` no estado de 2026-12-16 (CoreMedia 2K local, sem commit).
Nesta etapa nenhum arquivo do site foi alterado. Esta auditoria só leu o código e listou os diretórios.

## 1. Mapa de páginas

| Página | Função hoje | Entra por | Motor |
|---|---|---|---|
| `site.html` | Landing atual: Hero cinematográfico → 3 portais → Soluções (3 planos), Sobre (vazio), Processo (vazio), Contato | — | `site.js` + worker de frames |
| `coremedia.html` | Experiência cinematográfica 2K (3 transições + 3 cenas) | portal 02 (`.portal--media`) | `coremedia.js` + o mesmo worker |
| `coreflow.html` | Mundo 3D explorável (Three.js), Core Hub, automação, CRM | portal 01 (`.portal--flow`), depois de 2 vídeos de transição | `coreflow/` (módulos ES) |

O portal 03 (MAX) ainda não leva a nenhum lugar.

## 2. Componentes

### 2.1 Hero atual (`site.html`, `site.js`, `site.css`)
- **Boot antecipado**: um script inline no `<head>` cria `window.gcHero`, abre o Worker (`hero-frames.worker.js`) e envia `boot {lowEnd, budget}`. O `go` só sai quando o poster `assets/hero/hero-frame0.webp` termina de carregar. Exige Worker, OffscreenCanvas, VideoDecoder e `transferControlToOffscreen`. Sem algum deles, ou com movimento reduzido, o Hero fica estático.
- **Scroll**: Lenis no ticker do GSAP (`lagSmoothing(0)`). Há um pin do ScrollTrigger e duas timelines (vídeo 01 e vídeo 02, 150% da altura da tela cada, 24 fps, DPR até 2).
- **Imagem final**: `hero-robot-scroll02-final.webp` assume nos últimos 1,2 s, no máximo 15% da duração (`heroFinalImageOpacity`).
- **Portais**: `createHeroPortals` faz a interface entrar entre 70% e 95% do vídeo 02, com parallax pelo ponteiro (`gsap.quickTo`, 0,9 s). Cada portal tem HUD, cantoneiras, scan, glifo SVG e partículas CSS.
- **Fundo**: `createStars` coloca 120 estrelas em `#particles`.
- **Outros**: menu mobile, rolagem para âncoras pelo Lenis, `hero-scroll-hint`.
- **Assets** (`assets/hero/`):
  - masters 1080p, intocáveis: `hero-robot-scroll0{1,2}-1080p-master.mp4` e `hero-robot-scroll02-final.png`;
  - derivados: `-av1`, `-av1-g8` (soft), `-av1-720` (lite), `-h264`;
  - imagens: `hero-frame0.webp` e `final.webp`.

### 2.2 Motor de frames — `hero-frames.worker.js` (≈40 KB, fins de linha CRLF)
Compartilhado pelo Hero e pela CoreMedia. A página manda a lista de vídeos no `boot.sources`.
- Download: MP4 fragmentado (1 GOP por fragmento), índice `sidx` lido no início do arquivo, um download por vez na direção do scroll, salto por Range quando o alvo está longe, novas tentativas sem limite.
- Decodificação: WebCodecs por GOP inteiro. Com hardware, guarda ImageBitmap já recortado; sem hardware, guarda o VideoFrame; em aparelho fraco, usa a fonte 720p "lite".
- Cache: teto em bytes vindo da página (64, 128 ou 256 MB, conforme `deviceMemory`), 32 quadros à frente e 8 atrás.
- **Protocolo de mensagens** (página → worker):

| Mensagem | O que faz |
|---|---|
| `boot` | configuração do aparelho |
| `go` | libera o primeiro download |
| `init {canvas,width,height,dpr}` | entrega o canvas |
| `size` | novo tamanho de tela |
| `target {clip,frame}` | quadro alvo |
| `floor` | libera os vídeos anteriores a um clip; só a CoreMedia usa |
| `active` | libera o cache quando o Hero sai da tela |
| `visible` | aba visível ou não |

- Restrição: todos os vídeos de uma lista precisam ter a mesma resolução e o mesmo fps.

### 2.3 CoreMedia (`coremedia.html`, `coremedia.js`, `assets/coremedia/`)
- Seis clipes: `transicao/1-3` (quadros 0–482) e `cenas/1-3` (483–869), originais em 2560×1440 a 24 fps. Cada clipe tem as versões `-av1` (2K), `-h264` (2K) e `-av1-g8-720` (soft/lite). São cerca de 97 MB no total, mais `coremedia-frame0.webp` e `coremedia-cena1-frame0.webp`.
- `playIntro()`:
  1. toca a transição pelo ticker do GSAP, sem pular quadros;
  2. trava a página durante a transição (`lenis.stop()`, `html.cm-intro{overflow:hidden}`, `scrollRestoration="manual"`);
  3. para em `{clip:3, frame:0}` e envia `release(3)` (que vira `floor`);
  4. depois disso, o ScrollTrigger mapeia a rolagem sobre as três cenas.
- Prefetch: `site.js` (`initCoreMediaEntry`) pré-carrega a página e o quadro 0 quando o ponteiro, o foco ou o toque chega ao portal.
- Regra que continua valendo: **nada de textos, cards, overlays ou efeitos dentro da CoreMedia** sem autorização.
- Originais (somente leitura): `Gapcorev2/videoscroll/*.mp4`. Scripts de geração em `coremedia-2k-testes/`.

### 2.4 CoreFlow (`coreflow.html`, `coreflow.css`, `coreflow/`, `assets/hero/coreflow/`)
- **Entrada** (`site.js`, `initCoreFlowTransition`): o vídeo `coreflow-entry.mp4` toca por cima e o `coreflow-dimension.mp4` por baixo. A navegação para `coreflow.html` acontece no fim. Inclui prefetch e prerender, timeout de travamento de 10 s e uma linha do tempo em `sessionStorage("coreflow-trace")`.
- **Destino**: Three.js 0.170.0 por import map, com cerca de 40 `modulepreload`. O primeiro quadro é idêntico ao último do vídeo (`coreflow-last-frame.jpg`, mais um mapa de profundidade gerado pelo Depth Anything V2).
- **Módulos**:

| Pasta | Conteúdo |
|---|---|
| `core/` | quality (níveis), renderer, loop, governor (taxa de quadros adaptativa), quality-control, viability, trace, debug, metal-compare |
| `camera/` | rig, travel |
| `world/` | materials (≈26 KB), lighting, environment, plate, portal, `hub/` (core, wheel, arms, crown, drones, kit) |
| `world/worlds/` | `automation`, `automation-core` (room, passage, holo-*), `crm` (dashboard, holo, projection, state), `ai-core` (stub) |
| `hud/` | hud, markers, module-panel, holo-overlay, quality |
| raiz | `destinations.js`, `navigation.js`, `passage-route.js`, `intro.js`, `config.js` (pose zero e paleta) |

- Parâmetros de teste: `?calibrate`, `?freeze`, `?quality=`, `?reduced-motion`, `?debug-performance`, `?metal=pbr`.

### 2.5 Bibliotecas (CDN, versões fixas)

| Biblioteca | Versão | Onde é usada |
|---|---|---|
| GSAP + ScrollTrigger | 3.15.0 (cdnjs) | site, coremedia |
| Lenis | 1.3.26 (jsdelivr) | site, coremedia |
| Three.js | 0.170.0 (jsdelivr, import map) | coreflow |
| Font Awesome | 6.5.1 | site |
| Inter | Google Fonts | site, coreflow |

Não há etapa de build nem `package.json`.

### 2.6 Identidade e documentação existentes
- `DESIGN.md`: tokens de cor, tipografia, espaçamento e componentes, com o HUD do CoreFlow e o ciano reservado a dados.
- `PRODUCT.md`: público-alvo, 3 planos, WhatsApp como CTA, sem provas sociais.
- Marca: `assets/brand/*`, `foto.png/.webp`, `CoreFlow1.png`, `CoreMedia.png`, `gapcoremax.png`.
- Ferramentas: `.claude/`, `.agents/`, `.impeccable/` (skills de design) e `skills-lock.json`.

## 3. Dependências entre componentes (o que quebra se for movido)

| Componente | Depende de |
|---|---|
| Hero | script inline do `<head>` (`gcHero`), `hero-frames.worker.js` (caminho relativo à página), `assets/hero/*`, ordem dos scripts (GSAP → ScrollTrigger → Lenis → `site.js`) |
| CoreMedia | o mesmo worker (mensagem `floor` incluída), `assets/coremedia/*`, versões do GSAP e do Lenis; prefetch no `site.js` |
| CoreFlow | `site.js` (transição e prefetch), `assets/hero/coreflow/*`, a URL do Three.js idêntica no import map e no prefetch, `coreflow.css` |
| Portais | o DOM do Hero e a timeline do vídeo 02 |

Os três sistemas dependem do layout de pastas relativo à raiz. Mover só um arquivo quebra o resto.

## 4. Fora do site, mas parte do legado (em `Gapcorev2/`)
- `videoscroll/`: originais 2K.
- `coremedia/`: material anterior.
- Baterias de teste: `hero-lag-testes/` (com `serve_hero.py`, porta 5504), `coremedia-2k-testes/`, `coremedia-scroll-testes/`, `automation-*-testes/`, `crm-*-testes/`, `hero-*-testes/` e outras.
- Cerca de 45 pastas `backup-pre-*`, além de `arquivo-hero-antigo/` e `_arquivo-crm-cinema-descartado/`.
- `upscale-testes/` (≈875 MB) e `awesome-design-md/`.
