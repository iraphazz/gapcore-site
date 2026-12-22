# Fase 5.5 — Camada Visual Imersiva

Registro de decisões, licenças, comportamento por nível e validação da Fase 5.5 (prompt
`PROMPT_CLAUDE_CODE_CAMADA_VISUAL.txt`). Nada foi commitado, enviado ou publicado.
Backup anterior a qualquer alteração: `C:\Users\rapha\Downloads\Gapcorev2\backup-pre-camada-visual\`
(app sem node_modules, dist e .astro; 118 MB).

## 1. Dependências (versões exatas, sem `^`)

| Pacote | Versão | Uso | Licença |
|---|---|---|---|
| @astrojs/react | 7.1.10 | ilhas React no Astro | MIT |
| react / react-dom | 19.3.1 | ilhas | MIT |
| framer-motion | 15.0.3 | PerspectiveStage, ConvergeText (ilha) | MIT |
| three | 0.188.0 | Campo de Luz, globo do World | MIT |
| @types/react 19.3.4, @types/react-dom 19.3.0, @types/three 0.188.0 | dev | tipos | MIT |

Não instalados (proibidos pelo prompt): Tailwind, shadcn, clsx, tailwind-merge, @react-three/fiber.
`cn()` próprio em `src/lib/cn.ts`. `npm audit` acusou avisos; **não** foi rodado `audit fix`.

## 2. Licenças dos componentes (mesmo nível de certeza em `src/pages/creditos.astro`)

| Componente (nome no projeto) | Origem | Licença declarada | Status |
|---|---|---|---|
| Warp Carousel (preservado) | Louis Studios | MIT | ok |
| Scroll Gradient Reveal (preservado) | Cycloto | MIT | ok |
| Particle Agent (preservado) | Ahmed Raza (@movin) | MIT | ok |
| Revelação da Marca em Vidro (`engine/gl/glass-reveal/`) | "Liquid Glass Logo Reveal" (21st.dev); shader e timeline de zanwei/glass-icon-reveal | MIT declarada para o shader/timeline; **titular e ano do copyright não constam no material** | **pendente**: conferir o repositório zanwei/glass-icon-reveal; invólucro 21st.dev sem licença |
| Campo de Luz (`light-field-shader.ts`) | "Shader Animation" (21st.dev) | não informada; autor não informado | **pendente** |
| Palco em Perspectiva (`PerspectiveStage.tsx`) | "Container Scroll Animation" (21st.dev); origem provável ui.aceternity.com, **não confirmada** | não informada | **pendente** |
| Camadas de Profundidade (`parallax-layers.ts`) | "Parallax Scrolling" (21st.dev), credita "Resource by Osmo" (osmo.supply) | não informada | **pendente**; sem imagens da Osmo |
| Convergência Tipográfica (`ConvergeText.tsx`, `converge-text.ts`) | "Text Scroll" / Skiper31 (21st.dev) | não informada | **pendente** |

Aviso MIT do vidro preservado em comentário `/*! … */` (`engine/gl/glass-reveal/NOTICE.ts`, importado por
`renderer.ts`, `sdf.ts`, `timeline.ts`; o build mantém comentários legais — conferido em `dist/_astro`).
Texto completo em `public/licenses/LICENSE-glass-icon-reveal.txt`, com a pendência do titular escrita no arquivo.
Nenhuma licença foi presumida.

## 3. Decisões (com motivo)

1. **React só onde o componente é React no original e precisa de estado** (LightField, GlassReveal,
   PerspectiveStage, ConvergeText-ilha). Hero, Soluções e Processo usam a versão GSAP (`converge-text.ts`) porque
   vivem dentro de pins do GSAP e em `.astro`: evita hidratar React para texto.
2. **Ilhas com `client:visible`**; three, framer-motion e react-dom em chunks próprios, fora do JS inicial
   (verificado no fechamento estático do script de `Base`).
3. **gl-budget** (`engine/gl/gl-budget.ts`): no máximo 2 cenas pesadas animando. Motores preservados entram por
   adaptador em **modo (b) — autopausa observada** (não são editados): Particle Agent (`adapters/particles.ts`,
   prioridade 100), Warp Carousel (`adapters/warp.ts`, 90), luzes do Gradient Reveal (`adapters/light.ts`, leves,
   50). Cenas novas são preemptíveis e cedem com fallback estático: globo Three (20), vidro (30), Campo de Luz (10/20).
   `visibilitychange` para tudo; IntersectionObserver com margem de 25 %.
4. **Hero → Soluções:** o Campo de Luz de Soluções só ganha vaga quando as partículas saem (prioridade menor que o
   Particle Agent e o Warp; com os dois ativos ele fica em fallback CSS).
5. **Contato:** Campo de Luz + Vidro = 2 cenas; enquanto o vidro anima (`setBusy`), o Campo de Luz baixa a
   intensidade (×0,35) — medido: estado `ativa(r)` durante a formação do vidro.
6. **Soluções — pin:** só desktop (≥ 1024 px) com movimento. Comprimento = **0,3 + 4 × 0,75 = 3,3 alturas de tela**
   (entrada curta + 0,75 tela por serviço: tempo para ler a lista de inclusões sem a rolagem ficar arrastada; com 4
   frentes, abaixo de ~0,6 a troca fica nervosa e acima de ~1 vira espera). No pin o giro automático do carrossel
   fica desligado (a rolagem manda; evita disputa). Aba ou clique no carrossel levam a rolagem ao passo do serviço.
   Celular/tablet: empilhado, sem pin, giro automático como antes. Reduzido: sem pin, troca instantânea,
   `aria-live="polite"` nos painéis.
7. **Soluções — composição:** Campo de Luz em tela cheia tingido por serviço só com variações do violeta da marca
   (campo novo `tom` em `servicos.ts`: violeta `--c-violet`, violeta frio `--c-violet-light`, violeta e branco
   `--c-violet-white #e9dcff`, violeta profundo `--c-violet-deep #7b2cbf` — os dois últimos são as pontas de
   `LIGHT_COLORS` em `presets.ts`, agora também como tokens). Os acentos ciano/rosa/azul/âmbar **não** tingem a luz.
   Nome do serviço ativo em tipografia gigante atrás do carrossel, cortado pelas bordas, decorativo (`aria-hidden`),
   converge na troca. Informações sem painel retangular, em camadas de profundidade guiadas pelo pin; película
   radial escura atrás do texto (sem borda/caixa) para contraste AA sobre o shader. Condições comerciais
   (`condicaoTexto`) e ligações (Platform, experiência CoreMedia) mantidas e visíveis.
8. **Saída do Hero:** a chamada aprovada (h2 `#solucoes-title`, "Soluções") converge letra por letra na pausa da
   cor final do Gradient Reveal (`HERO_LIGHT.reveal` → fim do pin), com trigger próprio (`motion/hero-exit.ts`);
   `hero-transition.ts` não foi alterado.
9. **Platform:** a moldura real (`DeviceFrame` com as capturas) entra pelo PerspectiveStage medindo o próprio pin da
   Platform (início do pin → 1,5 tela; 1,2 no celular; faixa 0,6–1, coincidindo com o fade-in da moldura do
   `platform-stage.ts`). rotateX 20° → 0 (celular 8° → 0), escala 1,05 → 1 (celular 0,82 → 1). Conteúdo pelo slot
   (HTML do servidor). O palco, os 6 passos e o tema claro seguem iguais.
10. **World:** `globe-select.ts` escolhe Three.js em B1/B2 com WebGL; B3/sem WebGL/contexto perdido/sem vaga → globo
    2D atual (não apagado). O globo estático do modo reduzido continua 2D. Camadas de profundidade: céu (pontos em
    CSS) e névoa, medidas pela seção inteira. **O globo e as capturas reais não entram no parallax**: o encaixe do
    globo na tela real depende das posições medidas (mover o canvas quebraria o encaixe). Dados OSM e atribuição
    intocados.
11. **Processo:** título com convergência (GSAP) e o **único** Gradient Reveal do trecho Processo/Sobre, com preset
    próprio (`PROCESSO_LIGHT` em `engine/processo/processo-stage.ts`; `presets.ts` intacto): preto → preto violáceo
    enquanto a seção entra (sem pin). Textos existentes apenas. Sobre segue desligado (Decisão 4).
12. **Contato:** Campo de Luz em tela cheia, vidro (símbolo `gapcore-simbolo-branco.png`, sem MARK_21ST, sem clique,
    tempo pela rolagem 0 → `endOf(P)`), depois a chamada com o canal existente. Com movimento, seção de 210 svh e
    palco `sticky`. Vidro com `min(60vmin, 520px)` (especificação); no desktop fica ao lado da chamada (duas colunas)
    para caber numa tela; no celular, empilhado. WhatsApp: `site.ts` com `confirmado: false` — **nenhum número
    inventado**; o link continua o existente (pendente Decisão 5).
13. **Projetos:** `projetos.ts` vazio → estrutura de pin horizontal sem cartões (`engine/projetos/projetos-horizontal.ts`
    + marcação em `Projetos.astro`) atrás de `flags.projetosHorizontal = false` (e só renderiza com projetos reais).
    O módulo só é baixado se o trilho existir.
14. **`flags.glassHeroSignature = false`**: o vidro fica só no Contato.
15. **Campo de Luz — shader:** o original leva os anéis para fora da tela em ~60 % do ciclo (`*5.0`); `REACH 2.2`
    mantém os anéis visíveis. Ganho moderado (fios nítidos, fundo volta ao preto) e cor de base `uBase` para partir
    exatamente do preto violáceo da seção (sem corte de cor entre Hero → Soluções e Processo → Contato).
16. **Vidro sem `isolation`:** o `mix-blend-mode: screen` do canvas precisa misturar com o Campo de Luz (com
    isolation aparecia um quadrado preto).
17. **Convergência em títulos flex** (SectionHeading usa `display:flex` com gap): o texto vai para um span inline
    (`aria-hidden`) com palavras inteiras + cópia `visually-hidden`; sem isso cada letra virava item flex.
18. **Processo com `overflow-x: clip`:** as letras espalhadas (transform) alargavam a página no celular (layout de
    495 px em 390). Detectado na validação e corrigido.
19. **Laboratório** `src/pages/_lab/efeitos.astro`: rota `/lab/efeitos` injetada só em `astro dev`; o build não a
    gera (conferido: `dist/lab` não existe).

## 4. Comportamento por nível (B1 / B2 / B3 / reduzido / sem WebGL)

| Efeito | B1 | B2 | B3 | Movimento reduzido | Sem WebGL / `?nogl` |
|---|---|---|---|---|---|
| Campo de Luz | Three, resolução interna 0,5 | Three, 0,35 | gradiente CSS | gradiente CSS estático | gradiente CSS |
| Vidro | WebGL2, textura 1024 (desktop) / 512 (celular) | WebGL2, 512 | WebGL2, 512 | quadro final estático (t = 1,4) | máscara CSS do símbolo |
| Palco em Perspectiva | Framer via ScrollTrigger | igual | igual | estado final, sem animação | estado final |
| Camadas de profundidade | todas as camadas | todas | todas | nenhuma | igual ao nível |
| Celular (qualquer nível) | no máximo 2 camadas móveis | | | | |
| Convergência | GSAP/Framer | igual | igual | texto formado, sem animação | igual ao nível |
| Globo do World | Three.js | Three.js escala 0,75 | 2D atual | 2D estático | 2D atual |
| Pin de Soluções | desktop ≥ 1024 | idem | idem | sem pin | idem ao nível |

DPR de todos os canvases novos: `min(dpr, 1.5)`. Dispose completo + `forceContextLoss` ao desmontar; perda de
contexto tratada (Campo de Luz → CSS; globo → 2D; vidro → reconstrói ou máscara).

## 5. Integração dos motores preservados no gl-budget

| Motor | Modo | Evidência (harness CDP, 1440×900) |
|---|---|---|
| Particle Agent | (b) autopausa observada | draws/s > 0 só no topo; 0 nas demais seções (estado `pausada`) |
| Warp Carousel | (b) | desenha só em Soluções; 0 da Platform em diante |
| Gradient Reveal (Hero, Platform, World, Processo) | (b), cenas leves | `ativa` só perto e acesa; libera o contexto longe |

## 6. Validação (seção 10)

Ver a tabela abaixo; as capturas ficam em `docs/capturas-camada-visual/`.

Ferramenta: harness CDP (Chrome headless com GPU, instrumentação de contextos WebGL e chamadas de desenho), script
`cv.py` no scratchpad da sessão; servidor `astro dev` na porta 4321. FPS medido em headless: indicativo, não
substitui a medição em aparelho real.

| Item | Status | Ferramenta | Evidência | Notas |
|---|---|---|---|---|
| Linha de base (Etapa 0) | EXECUTADO | `npm run build` | 0 erros, 0 avisos, 2 dicas; JS inicial 224.083 B / 83.141 B gz | dicas pré-existentes |
| Build final | EXECUTADO | `npm run build` | exit 0; astro check 0 erros, 0 avisos, 2 dicas (as mesmas) | `dist/lab` não existe |
| Console (dev) | EXECUTADO | harness, 5 tamanhos | `errs: []`, nenhum aviso de WebGL/contexto/hidratação; nenhum "Too many contexts" | `lost` > 0 = `loseContext()` proposital das sondas de capacidade e da liberação de contextos longe da tela (light-reveal), não perdas reais |
| 5 tamanhos (1920×1080, 1440×900, 1024×768, 390×844, 360×740) | EXECUTADO | harness `sweep` | 35 capturas `<tamanho>-<seção>.jpg`; `vw` = largura pedida, sem overflow horizontal | |
| Movimento reduzido | EXECUTADO | harness `reduced`, 5 tamanhos | 0 pins, `is-reduced`, Lenis 0 (comportamento existente do reduzido), sem erros; 35 capturas `reduced-*` | o vidro desenha um quadro final estático; Campo de Luz em CSS |
| `?nogl` | EXECUTADO | harness `nogl`, 5 tamanhos | sem erros; Campo de Luz, vidro e globo Three fora do orçamento (fallbacks CSS/2D); 35 capturas `nogl-*` | `?nogl` afeta as camadas novas; os motores preservados mantêm a própria detecção |
| Exatamente 1 Lenis | EXECUTADO | contador dev `__lenisInstances` | 1 em todos os tamanhos com movimento | |
| Greps de código | EXECUTADO | grep | sem `ScrollTrigger.getAll()…kill` (só citado em comentário), sem URLs cdn.21st.dev/aceternity/osmo, sem MARK_21ST, sem classes Tailwind; avisos `/*! */` do vidro e do Warp presentes no `dist` | |
| JS inicial antes/depois | EXECUTADO | fechamento estático de imports no `dist` | antes 224.083 B / 83.141 B gz → depois 234.371 B / 87.329 B gz (+~4,2 KB gz) | three (131 KB gz), react-dom (66 KB gz) e framer (PerspectiveStage, 49 KB gz) só em chunks sob demanda |
| FPS aproximado | EXECUTADO (headless) | rAF 2 s por seção, 1440×900 | 165 fps em topo, Soluções, Platform, World e Contato; pior quadro 6 ms | máquina de desenvolvimento (RTX 3060); sem medição em aparelho fraco real |
| Pico do gl-budget | EXECUTADO | `__glBudget.pico` | pico 2 em todos os tamanhos; Soluções: Warp + Campo de Luz; World: globo Three (+ luz leve); Contato: Campo de Luz + vidro, com o Campo atenuado `(r)` enquanto o vidro anima | partículas cedem: só desenham no topo |
| Memória (3 idas e voltas) | EXECUTADO | harness `memoria`, 1440 e 390 | 11 canvases / 12 contextos criados nas 3 rodadas, sem crescer | |
| Montar/desmontar (lab) | EXECUTADO | lab, 3 ciclos | contextos vivos voltam ao mesmo número a cada ciclo; desmontado → canvases removidos | |
| Conteúdo | EXECUTADO | revisão do código e capturas | só textos de `content/*.ts`; nenhum número de WhatsApp inventado; nomes conforme as regras | |
| Regressões | EXECUTADO | harness | Platform: 6 passos, troca de tela e tema claro ok; World: passos, encaixe do globo nas telas reais e OSM ok; Hero: transição de luz ok | |
| Aparelho real / Safari / Firefox | NÃO EXECUTADO | — | — | só Chrome headless |
| Leitor de tela real | NÃO EXECUTADO | — | — | conferido só o markup (aria-hidden, visually-hidden, aria-live) |

## 7. Pendências

- Licenças não declaradas: Shader Animation (Campo de Luz), Container Scroll (Palco em Perspectiva), Parallax /
  Osmo (Camadas), Text Scroll / Skiper31 (Convergência); titular do copyright de zanwei/glass-icon-reveal.
- Decisão 4 (textos de Processo/Sobre) e Decisão 5 (formulário + número de WhatsApp; `confirmado: false`).
- Projetos: `projetos.ts` vazio; o pin horizontal fica desligado (`flags.projetosHorizontal`).
- Medição em aparelho fraco real (B2/B3) e em outros navegadores.

---

## 5.5.1 Soluções imersiva (Ajuste 5.5.1, 2026-12-21)

Backup prévio: `Gapcorev2\backup-pre-solucoes-imersiva\` (126 MB). Sem commit, push ou publicação. Testes no dev em `127.0.0.1:4321`.

### Arquivos alterados

| Arquivo | O quê |
|---|---|
| `src/sections/Solucoes.astro` | reescrito: cena de camadas (`data-depth`), palco do carrossel em tela cheia, índice 01–04, área de leitura, `aria-live`, véu de saída; painel lateral e abas internas removidos |
| `src/styles/sections/solucoes.css` | reescrito: três atos no desktop, pilha no celular, estático no reduzido, lista sem JS |
| `src/engine/warp/solucoes.ts` | adaptador reescrito: fila de sincronia, índice com teclado, timeline de 3 atos, modo pilha, montagem no tamanho final |
| `src/engine/motion/hero-exit.ts` | gatilho medido no espaçador do pin do Hero; convergência termina cedo; rotação 28° |
| `src/engine/gl/gl-budget.ts` | `setSuppressed(on)`: a cena cede a vaga sem sair da tela |
| `src/components/react/LightField.tsx` | evento `active` no canal → `setSuppressed` |

Intocados (conferido por `diff` contra o backup): `warp-carousel.ts`, `cards.ts`, motor do Particle Agent, `hero-transition.ts`, `light-reveal.ts`, `presets.ts`. O texto vem só de `content/servicos.ts`.

### Os três atos (desktop ≥ 1024 com movimento) — um pin, 6 telas

`SOLUCOES_PIN = { entrada: 1.4, passo: 1, saida: 0.6 }` → 1,4 + 4 × 1 + 0,6 = **6 telas** (5.400 px a 1440×900; 6.480 px a 1920×1080).

1. **Ato 1 (1,4 tela) — Container Scroll + parallax.** O palco entra com `perspective: 1000px`, `rotateX 20° → 0`, `scale 1,05·0,56 → 0,56`, depois cresce até a tela inteira (`scale 1`, `border-radius 40 → 0`). O título "Soluções" (cópia `aria-hidden` alinhada à chamada do Hero) sobe e some. Camadas (`createDepthLayers`, `amount −120`, dirigido pela timeline):

   | camada | data-depth | deslocamento a 1440×900 | a 1920×1080 | a 1024×768 |
   |---|---|---|---|---|
   | fundo (LightField + halo) | 0,05 | −54 px (6% da tela) | −65 | −46 |
   | nome gigante | 0,25 | −270 | −324 | −230 |
   | plano de luz | 0,35 | −461 | −553 | −393 |
   | feixe | 0,55 | −973 | −1.168 | −830 |
   | fios violeta (SVG) | 0,8 | −1.364 | −1.638 | −1.164 |
   | título | 1 | −1.079 (120% da tela) | −1.295 | −920 |

   Diferença entre a camada mais lenta e a mais rápida: 6% → 120% da altura da tela (pedido: 40–120%). Material todo próprio (CSS, SVG, LightField). O fundo acende de 0 a 1 no primeiro terço do ato, para o primeiro quadro ser igual ao último do Hero.
2. **Ato 2 (4 telas, 1 por serviço) — carrossel em tela cheia.** `[data-warp-stage]` com `inset: 0` (100vw × 100svh); `autoplay: false`. Em cada passo, na ordem e em scrub: número + nome (0), linha curta (0,06), rótulo "O que inclui" (0,12), itens um a um (0,14–0,38), condição + ligação (0,4); cada parte com seu `data-prof` (0,2 / 0,35 / 0,55 / 0,8) entra com `y = 26 + prof·70` e deriva `−prof·44` (parallax por profundidade); o texto anterior sai (para cima + fade) em 0,86 do passo, antes de o seguinte entrar. O nome gigante fica atrás do card (`mix-blend-mode: lighten` na camada, cor `#24173f`: o canvas é opaco) e converge letra a letra a cada troca. Índice 01–04 embaixo, ao centro, com barra de progresso por serviço. As regras comerciais ficam visíveis na condição de cada frente ("Contratação separada, mediante orçamento personalizado." no Desenvolvimento Web; "Serviço adicional ou contratação específica. Não está incluído automaticamente nas outras frentes." no Tráfego Pago).
3. **Ato 3 (0,6 tela) — recuo.** O palco recua (`scale 0,92`, `rotateX −8°`), texto, índice e nome gigante somem, um véu preto sobe até 1 e o pin solta para a Platform (que começa na sequência; sem corte seco).

**Posição do texto (medida):** coluna à esquerda do card central, `left: clamp(1.5rem, 3vw, gutter)`, `width: clamp(15rem, 50vw − 140·unit − left − 2rem, 30rem)`, entre o cabeçalho e o índice, com véu escuro em gradiente a partir da borda esquerda (não é retângulo). 140·unit vem do card visual: o motor desenha o card ~7% maior que 128·unit (meia largura) por causa da perspectiva. Borda direita do texto × borda esquerda visual do card: 528 × 624 px (1920), 408 × 446 (1440), 281 × 317 (1024). Em 1024 a primeira versão (`left: gutter`, mínimo 16rem) encostava no card; corrigido, e a faixa do grid passou a `minmax(0, 1fr)` (o artigo transbordava a coluna pelo min-content).

**Campo de Luz e orçamento:** o LightField de Soluções roda só no ato 1 (`t < 0,97·A1`); no ato 2 recebe `active: false` e cede a vaga no gl-budget (`setSuppressed`), sem desmontar. Pico de cenas pesadas = 2 em toda a página, inclusive na passagem Hero → Soluções (Particle Agent + carrossel; o LightField espera).

### Celular e tablet (< 1024)

Sem pin longo. Palco 100% da largura × 70svh; entrada simples em scrub (`y 60 → 0`, `scale 0,9 → 1`, `rotateX 8° → 0`); parallax em 2 camadas (plano de luz `yPercent −30`, nome gigante `y 40 → −60`). Índice acima do texto (grade 2×2 abaixo de 600 px), texto do serviço ativo abaixo, revelado em sequência ao entrar na tela (por tempo, não scrub). Troca por swipe, pelos controles do carrossel ou pelo índice. Véu escuro de bordas suaves atrás do texto (o campo de luz passava por trás das linhas).

### Reduzido, `?nogl` e sem JS

- **Reduzido:** sem pin, sem perspectiva (`perspective: none`), sem parallax, sem scrub, sem convergência; título estático; carrossel em tela cheia parado e navegável; texto completo; troca instantânea com `aria-live`; fundo em gradiente CSS.
- **`?nogl`:** só as camadas WebGL novas saem (LightField vira CSS); o movimento continua permitido, então o pin dos três atos fica, como no resto da página. O carrossel (motor preservado) continua.
- **Sem JS:** as quatro frentes em lista, todas visíveis.

### Causa e correção da dessincronia card × texto

**Causa:** `applyIndex` do motor é relativo (`base = round(P − DRIFT) + delta`). Um `setIndex` que chega no meio de um giro (P ainda < 0,5 do passo) ou durante o "spring" pós-arrasto (em que `applyIndex` nem anima) perde um passo: o índice lógico avança e o card visual fica um atrás, para sempre. Reproduzido: dois `setIndex` a 500 ms deram lógico 3 / visual 2. Com o autoplay ligado, o relógio também girava o carrossel por conta própria, e o texto seguia outro índice (o "texto do CoreFlow com o card 04" do vídeo).

**Correção (só no adaptador):**
1. `autoplay: false`: a troca vem só da rolagem, do índice, do swipe ou dos controles.
2. Fila com tempo seguro: só um `setIndex` por vez, com o próximo depois de 850 ms (1 passo) ou 1.500 ms (2 passos). Curva medida: P − DRIFT passa de 0,5 a ~620 ms. Depois de troca pelo próprio carrossel, espera 2.200 ms (o spring vai até ~1,5 s).
3. Só troca com o carrossel à vista. Fora da tela o motor não desenha e P fica parado: a espera por tempo deixava de valer (achado no celular, com 3 cliques no índice fora da tela).
4. Toque e setas sobre o carrossel ficam retidos na captura enquanto uma troca está em andamento. Um arrasto que começa no meio de um giro calcula `from = round(dragP − DRIFT)` errado.

### Causa e correção do título "S o · u ç õ – s"

**Causa principal:** o ScrollTrigger da convergência (`hero-exit.ts`) era medido pelo próprio elemento fixado do Hero. O GSAP posiciona o gatilho fixado no fim do espaçador, então a faixa de rolagem da convergência ficava depois do pin. Durante toda a pausa do Hero as letras ficavam espalhadas (medido: progresso 0 até o último pixel do pin). **Causa secundária:** a 50° o "l" e o "e" vistos de perfil viram "·" e "–".

**Correção:** o gatilho passa a ser o `.pin-spacer` do Hero, com o deslocamento que reproduz o `'bottom bottom'` de `hero-transition.ts`. A convergência vai de `afterIn·reveal` até `reveal + 0,35·(1 − reveal)`, ou seja, termina cedo e a palavra fica formada no resto da pausa. A rotação cai para 28°. Medido a 1440: 57% formada a 80% da faixa e 100% formada a 95%, antes da troca para o pin de Soluções.

### Canvas do carrossel em resolução cheia

O motor mede o canvas por `getBoundingClientRect` (tamanho já transformado) e só remede quando o ResizeObserver acusa mudança de layout. Montado com o palco em escala (ato 1), o buffer ficava em 1034×707 e era ampliado para 1440×900 no ato 2. Uma correção que remedisse no ato 2 custaria 91–121 ms de repintura de texturas no meio da rolagem (medido).

**Correção:** a montagem tira o transform dos ancestrais do palco e só o devolve num ResizeObserver criado depois do do motor. Os callbacks rodam na ordem de criação, antes da pintura, então nenhum quadro sai sem transform. Fica como reserva, no ato 2, um ajuste por 0,05 px de padding se o buffer não conferir (por exemplo, redimensionar a janela no ato 1). Resultado: buffer 1920×1080, 1440×900 e 1024×768 já no ato 1.

### Validação 5.5.1

| # | Item | Status | Método | Evidência |
|---|---|---|---|---|
| 1 | Build | EXECUTADO | `npm run build` | 0 erros, 0 avisos, 2 dicas (as mesmas de antes); aviso de chunk > 500 kB do `three.module` (539 kB), chunk sob demanda que não mudou |
| 1b | JS inicial | EXECUTADO | fechamento estático de imports do `dist/index.html` | 234.371 B / 87.329 B gz → 239.591 B / 89.069 B gz (+1,7 KB gz, adaptador novo) |
| 2 | Console limpo rolando a página toda | EXECUTADO | `cv.py sweep` (CDP, headless) a 1920/1440/1024/390/360 | `errs: []`, `warns: []` nos 5 tamanhos |
| 3 | Capturas da sequência | EXECUTADO | `imersiva.py` | `docs/capturas-camada-visual/solucoes-imersiva/`: `{1920x1080,1440x900,1024x768}-0-hero-pausa/fim, -1a-inicio, -1b-meio, -1c-fim, -2-servico1..4, -3-saida, -4-platform`; `{390x844,360x740}-pilha-a..d, -pilha-indice3` |
| 4 | Sincronia por serviço | EXECUTADO | script (índice lógico do motor × card visual `round(P − DRIFT)` × painel × nome gigante × `aria-current`) + capturas | 4/4 serviços em sincronia nos 3 tamanhos com pin; rolagem rápida ida/volta em sincronia; celular: 8 rodadas de cliques aleatórios rápidos 0 falhas; arrasto + índice e índice rápido (1440, 1024, 390) 0 falhas em 9 casos por tamanho; clique + arrasto + seta no meio do giro (1440, 390) 0 falhas em 4 casos |
| 5 | Título termina legível | EXECUTADO | progresso da timeline + capturas `-0-hero-pausa`, `-0-hero-fim`, `-1a-inicio` | convergência 100% a 95% da faixa; título "Soluções" legível nas 3 capturas; troca alinhada (cópia × h2 do Hero: 425/425 px a 1440, 515/515 a 1920, 366/366 a 1024) |
| 6 | Deslocamento das camadas no ato 1 | EXECUTADO | `getBoundingClientRect` no início e no fim do ato 1 | tabela acima |
| 7 | Reduzido e `?nogl` | EXECUTADO | `final.py PARTE=modos` nos 5 tamanhos + capturas `reduced-*`, `nogl-*`; sem JS: `nojs.py` + `semjs-*` | reduzido: 0 pins, Lenis 0, sem perspectiva, 0 elementos convergidos, texto 100% opaco, troca pelo índice com anúncio; `?nogl`: legível, pin mantido (ver acima), nada vazio; sem JS: 4 frentes visíveis em lista |
| 8 | Teclado | EXECUTADO | CDP `Input.dispatchKeyEvent` (→ → End Home) nos 5 tamanhos | foco acompanha; `aria-current` e serviço ativo corretos; anúncio `aria-live` com nome e linha curta; `:focus-visible` com contorno sólido de 2 px; painéis inativos com `inert` |
| 9 | Pico de GL, Lenis e rolagem horizontal | EXECUTADO | `__glBudget`, `__lenisInstances`, `scrollWidth > innerWidth` | pico 2 em todas as seções (no ato 2: carrossel ativo, campo de Soluções pausado); Lenis = 1; sem rolagem horizontal; `innerWidth` = 390 e 360 |
| 9b | FPS e pior quadro no ato 2 | EXECUTADO | rAF por 2 s parado em cada serviço com giro em curso; rolagem contínua do ato 2 por 4 s (3×); travessia do ato 1 para o ato 2 por 3 s | 1920×1080: 165 fps, pior 6 ms (um caso de 12 ms); rolagem 163–165 fps, pior 6–24 ms (no máximo 1 quadro > 20 ms). 1440×900: 165 fps, pior 6–12 ms; rolagem 164–165 fps, pior 6–18 ms. Travessia: pior 6 ms (antes da correção do canvas, 91–121 ms). Referência anterior: 165 fps / 6 ms |
| 9c | Canvas redimensiona sozinho | EXECUTADO | trocar o viewport no ato 2 (1440 → 1920 → 1280 → 1100) | buffer acompanha (1920×1080 → 1280×720 → 1100×900), sem erros |
| 9d | Memória | EXECUTADO | `cv.py memoria`, 3 voltas na página | 11 canvases / 12 contextos estáveis; sem erros |
| 10 | Regressões | EXECUTADO | `plat5.py`, `world.py`, capturas do Hero | Platform: o pin prende no topo (pinTop 0) logo depois do fim do pin de Soluções e os passos avançam; World: passos globo → região/estado → mapa/estabelecimentos a 1440 e 390; Hero: transição e pausa intactas (capturas `-0-*`) |
| — | Leitores de tela reais (NVDA, VoiceOver) | NÃO EXECUTADO | — | conferidos só o texto do `aria-live`, `aria-current` e `inert` |
| — | Aparelhos reais (iOS, Android) e swipe por toque real | NÃO EXECUTADO | — | arrasto testado com eventos de mouse via CDP em viewport emulado |
| — | Chrome do dono (GPU real) | NÃO EXECUTADO | — | as medições são do Chrome isolado do harness |

### Pendências 5.5.1

- Testar em aparelho real: swipe, 70svh com a barra do navegador, legibilidade sobre o campo de luz.
- Testar com NVDA ou VoiceOver: o anúncio por troca de serviço na rolagem.
- Com `?nogl` o pin é mantido. Se a intenção for "sem pin" também em `?nogl`, é uma linha no `initSolucoesStage`; aguardando decisão.
