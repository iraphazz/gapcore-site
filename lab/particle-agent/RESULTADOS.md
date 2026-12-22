# Laboratório Particle Agent: resultados (16/12/2026)

## Cenários comparados

| Cenário | Motor | Partículas | O que muda |
|---|---|---|---|
| **A** | original (como publicado; só a correção de sintaxe e medição) | 107.600 (70k superfície + 2,4k olhos + 18k anéis + 17,2k braços e mãos) | — |
| **B1** | GAPCORE enxuto, completo | 76.000 (70k + 6k da coroa do MAX) | sem braços, "hug" e oclusão; estados só calculados quando ativos; molas param ao assentar; DPR ≤ 2 |
| **B2** | GAPCORE médio | 35.000 | DPR ≤ 1,5 |
| **B3** | GAPCORE leve | 15.000 | DPR 1 |

Em todos os cenários B, a figura é **visualmente igual à de A**: mesmas formas, mesma luz, mesmos estados. A diferença é a opção de violeta na luz dos estados (veja `resultados/estados-B1-headless.jpg`).

## Medição 1: sem placa de vídeo (renderização por software)

Ambiente: Chrome headless no servidor do assistente, 2 núcleos, **sem GPU** (o WebGL roda na CPU via SwiftShader/llvmpipe), palco de 1280×648, DPR 1. É o pior caso possível, próximo de um computador sem aceleração gráfica. **Não é o hardware do dono.** Esta medição serve para comparar A e B entre si.

| Cenário | Montagem (0–2 s) fps | Estados (idle…review) fps | p95 do quadro | CPU do motor por quadro, depois de assentar |
|---|---|---|---|---|
| A | 21–24 | 21–25 | 50–67 ms | 0,9–1,6 ms (nunca para) |
| B1 | 37 | 36–39 | 33 ms | 0,01–0,03 ms |
| B2 | 56–58 | 58–60 | 17 ms | ~0,02 ms |
| B3 | 59 | 60 | 17 ms | ~0,01 ms |

Leitura:
- **B1 roda ~65% mais rápido que A** com a mesma aparência.
- **A gasta CPU para sempre**, recalculando molas e reenviando ~1,3 MB por quadro. **B para de simular** depois que a figura se monta (~3,5 s nesse ambiente lento) e só retoma quando recebe um `pulse()`.
- Sem GPU, só **B2 e B3 chegam a 60 fps**. Isso confirma os níveis propostos: aparelho sem aceleração recebe B2 ou B3.
- Arquivo completo: `resultados/headless-swiftshader.json`.

## Medição 2: hardware real (PENDENTE)

Para medir no PC do dono, abra `dist/index.html` com dois cliques (funciona sem servidor) ou pelo servidor de testes na porta 5504. Clique em **"Rodar bateria"** e deixe a aba visível por cerca de 2 minutos. Depois copie o JSON (seção "JSON" no fim da página) e mande na conversa.

Testes desejados:
- [ ] PC principal (com GPU), tela atual
- [ ] mesmo PC numa tela de 2560 px, se houver
- [ ] notebook sem GPU dedicada
- [ ] iPhone (Safari)
- [ ] Android intermediário

O que o assistente não conseguiu fazer daqui: o navegador do app não está logado no claude.ai (a versão online do laboratório pede login), e o painel do navegador estava oculto, o que distorce a medição. Por isso a medição real fica com o dono.

## Conclusões até aqui

1. O componente é viável como figura central. A versão B mantém o visual e elimina o custo contínuo de CPU.
2. Os níveis B1, B2 e B3 funcionam como previsto. Quando o hardware real for medido, é preciso fixar os limites de escolha (qual aparelho recebe qual nível).
3. O código recebido tem um erro de sintaxe (crases no shader), então não é idêntico ao publicado. Ver `ORIGEM.md`.
4. Nada foi integrado à landing. O Hero não foi iniciado.
