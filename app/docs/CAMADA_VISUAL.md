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
| Revelação da Marca em Vidro (`engine/gl/glass-reveal/`) | "Liquid Glass Logo Reveal" (21st.dev); shader e timeline de zanwei/glass-icon-reveal | MIT, Copyright (c) 2026 Zanwei Guo (arquivo LICENSE do repositório); invólucro 21st.dev sem licença informada | ok (shader/timeline); invólucro **pendente** |
| Campo de Luz (`light-field-shader.ts`) | "Shader Animation" (21st.dev) | não informada; autor não informado | **pendente** |
| Palco em Perspectiva (`PerspectiveStage.tsx`) | "Container Scroll Animation" (21st.dev); origem provável ui.aceternity.com, **não confirmada** | não informada | **pendente** |
| Camadas de Profundidade (`parallax-layers.ts`) | "Parallax Scrolling" (21st.dev), credita "Resource by Osmo" (osmo.supply) | não informada | **pendente**; sem imagens da Osmo |
| Convergência Tipográfica (`ConvergeText.tsx`, `converge-text.ts`) | "Text Scroll" / Skiper31 (21st.dev) | não informada | **pendente** |
| Text Blur In (`engine/motion/text-blur.ts`, Ajuste 5.5.2) | "Text Blur In" (21st.dev) | autor e licença não informados | **pendente** |
| Cartas dos recursos (`engine/fim/cartas.ts`, Ajuste 5.7) | "Card Deal" (21st.dev) | autor e licença: não informada | **pendente** |
| Onda do World (`engine/world/onda.ts`, Ajuste 5.7) | "Siri Wave", variante "wave" (21st.dev) | autor e licença: não informada | **pendente** |

Aviso MIT do vidro preservado em comentário `/*! … */` (`engine/gl/glass-reveal/NOTICE.ts`, importado por
`renderer.ts`, `sdf.ts`, `timeline.ts`; o build mantém comentários legais — conferido em `dist/_astro`).
Texto completo em `public/licenses/LICENSE-glass-icon-reveal.txt`, com o titular (Zanwei Guo, 2026) desde o Ajuste 5.5.2.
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
  Osmo (Camadas), Text Scroll / Skiper31 (Convergência), Text Blur In.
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

---

## 5.5.2 Hero + Soluções como uma cena só, e textos com movimento (2026-12-22)

Substitui, da 5.5.1: o ato 1, o ato 3, o Campo de Luz e o nome gigante de Soluções, a cópia do título e `hero-exit.ts`.
Backup prévio: `Gapcorev2\backup-pre-fluxo-e-textos\` (132 MB). Sem commit, push ou publicação. Nenhuma dependência nova.

### Passagem Hero → Soluções

**Caminho usado: dois pins sobrepostos** (o recomendado); ficou estável, então o pin único não foi necessário. Medidas em
telas a partir do início do pin do Hero (`HERO_LIGHT` em `presets.ts`):

| | pin do Hero | luz 0→1 | início do pin de Soluções | parada de #solucoes |
|---|---|---|---|---|
| desktop ≥ 1024 | 2,5 | 1,87 | 1,0 (sobreposição de 1,5) | 1,6 |
| tablet | 2,05 | 1,87 | sem pin; entra na tela em 1,05 | 1,42 |
| celular | 1,68 | 1,36 | sem pin; entra na tela em 0,68 | 1,08 |

- A luz mantém ritmo, cor e forma. O título converge entre 54% e 72% da subida dela (antes, 78% a 100%); a linha de apoio entra palavra por palavra entre 60% e 78%.
- A seção é transparente durante a sobreposição (`is-sobre`), fica opaca quando o palco cobre a tela (`is-cheia`, 0,05 tela antes de o Hero se soltar) e só então aceita cliques fora do palco. O pin do Hero no desktop usa `scrub: true`, como o de Soluções, para os planos não se separarem.
- O h2 `#solucoes-title` é o único título; a convergência agora faz parte da timeline de `hero-transition.ts`.
- Bordas do palco: máscara em gradiente (`--dissolve`), só nos atos 1 e 3.

Deslocamento no ato 1 (medido):

| plano | 1440×900 | 1024×768 |
|---|---|---|
| halo | 0 px | 0 px |
| título e linha de apoio | −174 | −148 |
| horizonte violeta | −540 | −461 |
| palco | −898 | −766 |
| palco ÷ título | **5,2×** | **5,2×** |

Saída: ato 3 de 0,3 tela; o palco recua e escurece sem apagar, e sobe junto com a rolagem enquanto o título da Platform entra.
Pin de Soluções: 1,45 + 4 × 1 + 0,3 = 5,75 telas, das quais 1,5 sobre o Hero.

### Texto sobre o carrossel

Fundo na cor do palco, sólido até ≈182·unit do centro (cobre o card vizinho parado) e transparente em ≈138·unit (antes do
card central). Em telas estreitas ou baixas (< 1280 px ou < 800 px de altura) há um ritmo mais compacto: a 1024×768 o CoreFlow
ocupa 526 px de 592 px disponíveis.

### Text Blur In (`engine/motion/text-blur.ts`)

| modo | onde |
|---|---|
| por tempo, uma vez | Platform (recursos, rótulos de módulos, segurança), Projetos, Processo (eyebrow e etapas), Contato, Sobre (desligada) |
| `entrada`: pela rolagem, terminando antes do pin da seção | títulos de Platform e World |
| `cena`: na timeline da seção | linha de apoio de Soluções; nome, linha curta e condição das 4 frentes (chamadas direto em `solucoes.ts`) |

- Platform e World: o título já fica dentro do pin e a timeline dele só cuida da saída. A entrada foi feita com uma faixa de rolagem ANTES do pin, sem editar `platform-stage.ts` nem `world-stage.ts`.
- Segurança (tem `<strong>`) anima em bloco. O eyebrow do World ficou estático (não está na tabela do pedido).
- Sem versão React: nenhum texto do pedido está dentro de uma ilha.
- Quebra de linha medida antes de dividir e fixada com `<br>`: o navegador não aplicava `text-wrap: pretty/balance` igual ao texto dividido (3 textos mudavam de quebra; agora 0).
- O progresso é escrito por setter, não por `onUpdate`: num `ScrollTrigger.refresh()` o GSAP suprime callbacks e as palavras do serviço 4 ficavam escondidas. O mesmo foi aplicado à luz do Hero.

### Defeitos encontrados nos testes e corrigidos

1. Card uma posição atrás do texto após rolagem muito rápida (já possível na 5.5.1): o motor congela o giro fora da tela e o retoma na volta; a fila agora congela junto o tempo que faltava.
2. Foco do teclado perdido durante um refresh (o GSAP recoloca no DOM o elemento fixado): `keepFocusOnRefresh()` em `refresh.ts`.
3. `/#solucoes` direto no celular parava em 108 px, no Hero: o salto nativo vinha depois do ajuste.

### Validação 5.5.2

Chrome isolado (headless, GPU real) via CDP. Evidências em `docs/capturas-camada-visual/fluxo-5.5.2/`.

| # | Item | Status | Resultado |
|---|---|---|---|
| 1 | Build | EXECUTADO | 0 erros, 0 avisos, 2 dicas (as mesmas de antes); segue o aviso de chunk > 500 kB |
| 2 | Continuidade a cada 0,2 tela | EXECUTADO | 1920, 1440 e 390. Palco com 27% da altura quando o título ainda se forma (desktop) e 28% quando fica legível (celular); até o primeiro serviço nunca abaixo disso no desktop. No celular o palco sai da tela em fluxo normal, já com índice e texto à vista |
| 3 | Para trás e rolagem rápida | EXECUTADO | posições de ida e volta idênticas nos 3 tamanhos; 7 rodadas caóticas, 0 dessincronias |
| 4 | Um título; linha de apoio estável | EXECUTADO | 1 elemento; altura da linha constante em todos os passos |
| 5 | Parallax | EXECUTADO | tabela acima |
| 6 | 4 serviços em 1440, 1920 e 1024 | EXECUTADO | card = texto nos 12 casos; sem card atrás das letras |
| 7 | Vazio até a Platform | EXECUTADO | 0 tela a 1440 e 1024 (passos de 0,05, brilho máximo abaixo do cabeçalho). Entre 0,8 e 0,9 tela após o ato 2 só se veem restos escuros do carrossel |
| 8 | Âncora | EXECUTADO | botão e entrada direta em 1440, 1920, 1024, 768 e 390; menu em 1440; direta também em 360 |
| 9 | Textos | EXECUTADO | 33 textos a 1440 e 390: nenhum escondido após ir ao fim, voltar, recarregar no meio e redimensionar; pico de 38 palavras desfocando (limite: 40) |
| 10 | Reduzido, `?nogl`, sem JS, 390 e 360 | EXECUTADO | largura da página = tela; reduzido com 0 pins e 0 textos divididos; sem JS com 4 frentes |
| 11 | Teclado e aria | EXECUTADO | CTAs clicáveis em 0; 0,2; 0,4; 0,6 tela; setas/End no índice; frases inteiras na árvore de acessibilidade |
| 12 | gl-budget, Lenis, console, memória | EXECUTADO | pico 2; 1 Lenis; console limpo; 32,0 → 32,4 MB em 3 voltas, 10 canvases |
| 13 | FPS | EXECUTADO | 165 fps, pior quadro 6–7 ms nos 4 serviços e 6–12 ms na passagem já aquecida. Com o navegador frio há engasgos: pior quadro 230–309 ms (antes 285–697 ms, build de produção, 3 rodadas por tamanho) |
| 13b | JS inicial | EXECUTADO | 89.025 → 90.305 B gzip |
| 14 | Regressões | EXECUTADO | figura viva; passos da Platform e do World avançam; Processo e Contato conferidos nas capturas; motores e palcos idênticos ao backup |
| — | Aparelhos reais, leitor de tela real, Safari e Firefox | NÃO EXECUTADO | — |

### npm audit (sem `audit fix`)

4 avisos **moderados**, uma só cadeia: `css-what` → `css-select` → `svgo` → `astro`. São ferramentas de build: o site publicado é
estático e nada disso vai para o navegador. A correção automática rebaixaria o Astro para 5.15.9.

### Pendências 5.5.2

- Etapa da Platform: ela abre em preto puro e a luz só sobe depois do título; entre 0,75 e 0,9 tela após o ato 2 a tela fica quase toda escura.
- Primeira subida da luz com o navegador frio (compilação de shaders): engasgo anterior a este ajuste.
- Aparelho real, leitor de tela e outros navegadores. Girar o aparelho com a página aberta: na emulação, trocar 390 → 360 sem recarregar manteve a largura em 390.
- Licenças não informadas: ver seção 2.

## 5.5.3 Platform com vídeos rodando + carrossel no celular (2026-12-22)

Backup: `Gapcorev2/backup-pre-platform-video/`. Capturas: `docs/capturas-camada-visual/platform-5.5.3/`.

**Vídeos.** Seis gravações do frontend real com a API de demonstração (`tools/platform/record.py` e `encode.py`), nos dois
temas, 1920×1200 e 960×864: 24 vídeos, 7,2 a 8,6 s, AV1 (WebM) + H.264 (MP4, faststart) + poster (primeiro quadro), com
0,5 s de fusão embutida na repetição. Desktop: WebM 0,5–0,8 MB, MP4 1,0–1,8 MB. No celular, `empresas`, `relatorios` e `ia`
usam o layout responsivo do próprio produto (600 px); os outros são recortes fixos.

**Comportamento** (`engine/platform/platform-video.ts`). A rolagem só escolhe o tema. Um vídeo por vez; quem volta recomeça;
o próximo é preparado quando o atual pode tocar; num download lento, o tema que já passou é descartado. O poster cobre até
haver quadro pronto. Pausa fora da tela, com a aba oculta e pelo botão (vale para todos). Economia de dados: só posters.

**Desktop** (`PLATFORM_LIGHT.desktop`, em telas): o pin começa 1 tela antes do fim de Soluções. Atos: entrada 1,95, seis
temas de 0,9, saída 0,3. Deslocamento na entrada: título 0,21 tela, tela do produto 1,0 (4,8×). Tela com 70% da largura.
A composição de desktop serve também em 1024. A luz fica num invólucro (`.platform__luz`) com máscara (`--sobe`), porque o
motor troca o canvas ao recriar o contexto. `#platform` para em 1,15 tela (`engine/motion/anchor.ts`).

**Celular e tablet.** Tela presa por `position: sticky`, textos em fluxo normal; deitado, duas colunas. Carrossel: palco de
191,5vw cortado nas bordas; card central com 68% da largura (266 px a 390; antes ~140 px).

**Correção no carrossel** (em `solucoes.ts`, motor intacto): rolar a página com o dedo sobre ele trocava de serviço, porque
o `pointercancel` chega em (0, 0) e o motor o lê como arrasto. Já existia antes deste ajuste.

**Removido:** menu em caixas, marcador (Flip), câmera, `kanban.{mp4,webm}` + poster, `drag` de capture.py, `video` de encode.py.

**Limites conhecidos.** Na primeira visita com o Chrome sem cache de shaders, um quadro de ~290 ms no começo da passagem
(compilação na GPU; na recarga o pior foi ~50 ms). Na abertura do World há um trecho só com a luz (seção não alterada).

## 5.5.4 — World: do CRM direto para o globo, com títulos em 3D (2026-12-22)

Backup: `Gapcorev2/backup-pre-world-3d/`. Folhas: `docs/capturas-camada-visual/world-5.5.4/`.

**Bloco de recursos.** Recursos, módulos e segurança saíram da seção Platform e viraram `sections/PlatformRecursos.astro`,
entre World e Projetos: mesmo texto, sem caixas, "GAPCORE Platform" como rótulo (parágrafo, sem h2 nem id `#platform`).

**Passagem (≥ 1024 px).** O pin do World começa no fim do sexto tema, 1 tela antes do fim da Platform
(`PLATFORM_LIGHT.desktop.saida` = `WORLD_LIGHT.desktop.sobre` = 1). A tela do CRM recua (escala 0,62) e escurece; o globo
entra de baixo com raio de ~1,15× a largura, vira horizonte e a câmera se afasta até ele caber. Entre 0,04 e 1,2 tela
(1440×900): a borda do globo anda 1013 px e as estrelas, 6 px. **A luz em arco saiu**: competia com a borda luminosa do
planeta, então `WORLD_LIGHT` não tem mais `options`/`beforeColor`; o fundo é `--c-after` do começo ao fim. O vídeo da
Platform para quando a tela já escureceu.

**Sem timeline.** `world-stage.ts` desenha tudo com `render(t)`: globo, títulos, textos, índice, selo e tela saem do mesmo
número. As telas (`world-screens.ts`) trocam e fazem zoom por tempo, uma vez, ao entrar.

**Títulos em 3D** (`title3d.ts`): HTML + CSS 3D, letra por letra, posicionadas sobre o texto real, que fica transparente no
lugar e é a única cópia lida. Seis faces em violeta escuro + a frente branca. Anel em "GAPCORE World", "O globo" e "A
região" (duas camadas, atrás e na frente do canvas; a troca acontece com a letra de perfil, fora do disco); da profundidade
nos passos 3 a 6 e em tudo abaixo de 1024 px. Geometria em Three.js não foi testada: o CSS já deu o resultado a 165 FPS.
Tempo parado (% do passo): 65 (abertura), 70, 62, 74, 72, 68, 86.

**Corte reto do globo.** Causa confirmada: `viewAt()` recortava com um retângulo que vinha de fora para dentro enquanto a
moldura ainda estava apagada. Agora a moldura aparece inteira primeiro, e o que sobra do globo fora dela some por
transparência (`clip.fora`); o limite nunca anda, fica sempre na borda visível da moldura.

**Pontos do globo.** Ficavam ralos no globo gigante: `build_globe.py` passou de 42 mil para 84 mil amostras (22.002 pontos
em terra; `globo.json` 129 KB gzip) e o tamanho do ponto acompanha o raio (`dotSize`).

**Celular e tablet.** Globo e telas presos no alto, textos em fluxo, enquadramento fixo por tela (`mob` em world.ts).
`.world__layers` precisa de `isolation: isolate`: sem ele as telas passam à frente do canvas no encaixe.

**Removido:** menu em caixas, marcador (Flip), quadro do texto, luz em arco, `peso` em world.ts, `initDepthLayers` no boot.

**Limite conhecido.** Na primeira passagem, com o Chrome sem cache de shaders, há quadros isolados de até ~250 ms nas trocas
de tela (compilação na GPU, sem script); depois de recarregar, nenhum no desktop.

## 5.6 e Fase 6 — Fonte e movimento do World, correções e final da página (2026-12-22)

Backup: `Gapcorev2/backup-pre-final/`. Capturas: `docs/capturas-camada-visual/final-5.6/` (só no computador local).

### Títulos do World
- **Fonte:** Unbounded 500, só em "GAPCORE World" e nos seis passos. `@fontsource-variable/unbounded` 5.3.1, SIL OFL 1.1,
  Copyright 2022 The Unbounded Project Authors; texto em `public/licenses/LICENSE-unbounded.txt`. Só o recorte latin (51 KB),
  `font-display: swap`, pedido depois do `load` da página; as letras são medidas de novo quando a fonte chega (`fonte-world`).
- **Relevo:** profundidade 0,24 em, giro de repouso 14°, laterais #5b2f98 / #3a1c66.
- **Movimento** (`live()` em `title3d.ts`): onda por letra, brilho da esquerda para a direita e inclinação pelo mouse (só no
  título principal; medido até 4,8°). Um único rAF, o mesmo do globo, soma o movimento à pose que vem da rolagem.
- Tempo parado de "GAPCORE World": de ~1 para 0,65 tela.

### Correções e causas
| Defeito | Causa | Correção |
|---|---|---|
| Nome real fora do cartão do mapa | a tela `w-adicionado` e o Kanban usavam o estabelecimento real | tela removida; Kanban recapturado nos dois temas com "Restaurante (exemplo)"; o ponto voa direto do mapa ao cartão |
| Faixas serrilhadas no Contato | salto do `mod()` em diagonal, fios de `1/abs(d)` mais finos que um pixel e canvas a meia resolução | ondulação contínua, anéis gaussianos largos e ruído de 1/255 contra faixas (`light-field-shader.ts`) |
| Símbolo granulado | PNG de 231 × 162 com ruído de compressão no alfa, que o campo de distância lia como borda | contorno vetorial tirado do PNG original (`tools/brand/vetorizar.py`; sobreposição 99,4%) e limiar no alfa (`sdf.ts`) |
| Símbolo deformado no movimento reduzido | o quadro parado do vidro refratava a ponta do símbolo | nesse modo aparece o símbolo final, sem WebGL |
| Textos do World colados na borda (sem JS e reduzido) | `.platform__telas` zerava o recuo; anterior a este ajuste | recuo da página nesses dois modos |

### Final da página
- **Saída do World** (`WORLD_LIGHT.desktop.saida` = 0,75 tela): a tela recua e apaga enquanto o rodapé do World e os recursos
  sobem por cima. World → rodapé tem um só fundo (`fim.css`).
- **Recursos da Platform** (`engine/fim/fim-stage.ts`): mesmos textos, quatro profundidades, colunas desencontradas.
- **Como trabalhamos** (`engine/fim/processo.ts`): palco em `position: sticky`, 0,58 tela por etapa, fio em canvas 2D
  desenhado só quando a rolagem muda. Abaixo de 1024 px: lista com o fio ao lado, sem pin. Substitui `engine/processo/`.
- **Contato:** 165svh (antes 210), começa 45svh sobre o fim de Como trabalhamos; luz, símbolo e chamada na mesma cena. Quem
  chega pelo teclado ou pelo menu vê a chamada pronta.
- `flags.projetos = false`: volta quando houver projetos de clientes. Sobre e Universo seguem desligados.

### Validação
Chrome isolado, sem interface, D3D11 (RTX 3060); números do servidor de desenvolvimento. JS inicial do build: 82 KB gzip.

| Item | Status | Método | Evidência |
|---|---|---|---|
| Build e tipos | ok | `npm run build` | 0 erros; aviso de tamanho do three já existia |
| Títulos em 1920, 1440, 1024, 390, 360 | ok | capturas no anel, em repouso e nos 6 passos | `tit-*.jpg`, `titulo-em-movimento.mp4` |
| Voo até o Kanban | ok | posição do ponto sobre a captura: desvio de até 0,5 px em 1440 e 390 | `voo-*.jpg` |
| Encaixe do globo na tela real | ok | 12 capturas em volta da troca, 1440 | `enc-1440.jpg` |
| World → rodapé a cada 0,2 tela, ida e volta, 1440 e 390 | ok | capturas + contagem de pontos claros: nenhuma tela vazia | `fim-*.jpg` |
| Luz e símbolo, antes e depois | ok | recortes ampliados | `contato-recortes-antes-depois.png`, `logo-silhuetas-sobrepostas.png` |
| Reduzido, sem JS, `?nogl` em 1440, 1024, 768, 390, 360 | ok | capturas; textos visíveis e largura da página | `modos2-*.jpg` |
| Teclado e menu | ok | 12 paradas de Tab, todas visíveis; 5 âncoras | sem arquivo |
| Árvore de acessibilidade | parcial | títulos e as 5 etapas presentes; em desktop, os títulos de Platform e World só entram na árvore quando a cena está na tela (já era assim) | sem arquivo |
| Regressão de Hero, Soluções e Platform | ok | capturas em 1440 e 390, conferidas a olho | `reg0-*.jpg`, `reg-1440.jpg` |
| Memória, cenas, Lenis, console | ok | 3 voltas: 32,5 → 32,9 MB; pico de 2 cenas; 1 Lenis; console limpo | sem arquivo |

| FPS (pior quadro) | 1440 | 390 |
|---|---|---|
| Título animado, primeira visita | 156 (200 ms, um quadro) | 156 (194 ms, um quadro) |
| World → recursos | 160 (55 ms) | 130 (24 ms) |
| Como trabalhamos | 165 (7 ms) | 147 (18 ms) |
| Contato | 165 (6 ms) | 154 (12 ms) |
| Volta | 165 (12 ms) | 138 (109 ms) |

O quadro de ~200 ms do título aparece só na primeira visita, sem script associado; na segunda visita da mesma página, nenhum
quadro passou de 20 ms em 8 s.

**Não testado:** aparelhos reais, leitor de tela, Safari e Firefox.

## 5.7 — Cartas dos recursos e onda do World (2026-12-22)

### Cartas (`engine/fim/cartas.ts`, `PlatformRecursos.astro`)
- De 768 px para cima: palco preso (sticky) por 2,4 telas. Função pura da rolagem; só a luz que segue o mouse tem rAF, e ele para.
- As tiras existem apenas para a curva: 12 por carta (10 no celular), uma cópia da face em cada, 48 no total contra ~200 no original. A
  luz virou um gradiente no fundo da própria face, por isso não há segunda cópia. Só são desenhadas durante o voo.
- Textos uma vez no HTML; as cópias têm `aria-hidden`. Antes de voar a carta fica com `opacity: 0`, ainda na árvore de acessibilidade.
- Abaixo de 768 px, ou com menos de 560 px de altura: uma coluna, cada carta pousa em fluxo, sem pin.
- Movimento reduzido e sem JS: grade pronta e plana, sem telas extras. A parallax antiga (`initRecursos`) foi removida.

### Onda (`engine/world/onda.ts`)
- WebGL puro, sem dependência nova. No `gl-budget` como `world-onda`, prioridade 15 (globo: 20), preemptível. Sem rAF próprio.
- Força no desktop: abertura 0,68; passo 1, 0,40; passo 2, 0,30; passos 3 a 6, 0,16; some na saída. No celular: 1 no título, 0,55
  nos passos do globo, zero com as telas reais. A abertura começou em 0,85 e caiu para dar contraste às letras; o selo Beta ganhou fundo.
- Alfa pré-multiplicado, ruído leve, resolução 0,65 (0,5 no celular e em B2) com DPR até 1,5. O shader compila com o globo, longe da cena.
- Reserva em CSS (traço de luz parado) sem WebGL, com contexto perdido, shader com erro ou, no celular, abaixo de 50 FPS.

### Correções e causas
| Problema | Causa | Correção |
|---|---|---|
| Rodapé do World por cima da tela do CRM | o rodapé subia por margem negativa enquanto a tela, presa, ainda estava legível | a tela sobe junto com a página, e o rodapé vem abaixo dela |
| Corte e fio interrompido entre Como trabalhamos e Contato | o canvas terminava com o palco (`overflow: hidden` e máscara em 82%) | canvas de 160% da altura, sem recorte; o fio se dissolve antes de o título do Contato se formar |
| Fio sobre os textos no celular | especificidade do CSS anulava o recuo | já estava corrigido no código da 5.6; a captura apontada era anterior. Conferido de novo, sem mudança |

### Validação
Chrome isolado, sem interface, D3D11 (RTX 3060), servidor de desenvolvimento. Capturas em `capturas-camada-visual/cards-onda-5.7/`.

| Item | Status | Resultado |
|---|---|---|
| Build e tipos | ok | 0 erros; JS inicial 83 KB gzip |
| World → Contato a cada 0,2 tela, ida e volta, 1440 e 390 | ok | nenhuma tela vazia, corte ou texto sobre texto |
| Cartas em 1920, 1440, 1024, 768, 390, 360 | ok | nenhum texto cortado, largura da página igual à da tela |
| Contraste com a onda, 1440, pior ponto de 10 a 14 instantes | ok | letras do título 3,6 (texto grande, mínimo 3); selo Beta 6,7; textos dos passos 5,3 |
| Contraste em 390 | parcial | conferido a olho: a onda não passa atrás de nenhum texto |
| Contexto WebGL perdido e devolvido | ok | entra a reserva, a onda volta; 0 desenhos fora da cena |
| Reduzido, sem JS, `?nogl` | ok | textos visíveis, sem rolagem lateral |
| Teclado, âncoras, árvore de acessibilidade | ok | cada recurso aparece uma vez |
| Globo e voo até o Kanban | ok | desvio de até 0,5 px |
| Memória, cenas, Lenis, console | ok | 32,5 → 33,0 MB em 3 voltas; pico 2; 1 Lenis; console limpo |
| Regressão de Hero, Soluções, Platform, Contato | ok | conferida a olho |

| FPS (pior quadro) | 5.6, 1440 | 5.7, 1440 | 5.6, 390 | 5.7, 390 |
|---|---|---|---|---|
| Título do World, primeira visita | 156 (200 ms) | 152 a 156 (185 a 285 ms) | 156 (194 ms) | 157 (182 ms) |
| World → recursos | 160 (55 ms) | 154 a 161 (42 a 176 ms) | 130 (24 ms) | 145 a 151 (36 ms) |

**Engasgos na primeira passagem:** medindo só o trecho das cartas em 1440, há 4 quadros de 75 a 255 ms antes do título (o código da 5.6
tem os mesmos) e 2 novos, de ~95 e ~180 ms, durante o voo. Não há script nesses quadros, e reduzir de 16 para 12 tiras não mudou o
tempo. A causa exata não foi isolada. Na segunda passagem, no máximo um ou dois quadros lentos.

**Não testado:** aparelhos reais, leitor de tela, Safari e Firefox.
