# Warp Carousel: correções no texto copiado

Fonte: `gapcore-v2/lab/warp-carousel/original/prompt-21st-warp-carousel.txt` (o "Copy prompt" do 21st.dev, guardado sem alteração).

**Única correção feita no código original:** na cópia, as sequências `\n` dentro de strings viraram quebras de
linha reais, e o arquivo não compilava. Cada uma foi restaurada para `\n`. Nada mais foi mudado no código que
veio do original (geometria, curva de giro, pintor dos cards, `glowShape`, shaders GLSL, fallback 2D).

Os trechos inalterados foram extraídos por script (linhas 22–48, 83–973 e 991–1012 do arquivo original), com esta
correção aplicada; a casca React (linhas 1014–1459) foi reescrita como a classe `WarpCarousel`.

| Linhas no original | Onde | Antes (quebra real) | Depois |
|---|---|---|---|
| 27–28 | comentário de `WarpCard.title` | `Use "⏎" for the line break.` | `Use "\n" for the line break.` |
| 88–89 | card de exemplo 1, `title` | `"Motion budget⏎per page"` | `"Motion budget\nper page"` |
| 101–102 | card de exemplo 2, `title` | `"Loop length⏎seconds"` | `"Loop length\nseconds"` |
| 114–115 | card de exemplo 3, `title` | `"Frame rate⏎steady"` | `"Frame rate\nsteady"` |
| 126–127 | card de exemplo 4, `title` | `"Components⏎in the kit"` | `"Components\nin the kit"` |
| 426–427 | `paintCard`, divisão do título | `split("⏎")` | `split("\n")` |
| 1454–1455 | região `aria-live` (JSX, agora em `updateLiveRegion`) | `replace("⏎", " ")` | `replace("\n", " ")` |

Os cards de exemplo (`WARP_CAROUSEL_CARDS`) continuam no arquivo como no original (são o valor padrão quando
nenhum card é passado), mas **nunca são exibidos**: a landing sempre passa os 4 cards GAPCORE (`cards.ts`).

## O que a casca nova preserva
Autoplay (intervalo, passo de 2 cards, abertura no meio do repouso), arraste com mola, clique nas laterais,
teclado (setas), região `aria-live`, pausa fora da tela e com a aba oculta, perda e recuperação do contexto
WebGL, repintura quando a fonte carrega (`loadingdone`) e movimento reduzido (cross-fade em vez de giro).

Diferenças de forma, sem efeito no comportamento:
- não há modo "controlado" por prop; `setIndex(i)` faz o mesmo papel (caminho mais curto) e não chama `onIndexChange`;
- `className` vira opção; `style` não existe (o tamanho vem do elemento que recebe o carrossel).

## Acréscimos da casca (não mudam o código original)
- `setAutoplay(on)`: pausa o giro automático enquanto a pessoa lê o painel de Soluções (o original só pausava durante o arraste).
- Na landing, as opções usadas são `step: 1` (com 4 cards e o passo original de 2, só duas frentes apareceriam no autoplay) e `interval: 6`.
