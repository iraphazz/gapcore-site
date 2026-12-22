# gapcore-v2/lab/particle-agent: laboratório isolado

Laboratório para avaliar o Particle Agent (Ahmed Raza, @movin, MIT) como figura central da GAPCORE. **Não faz parte da landing.** Nada aqui é importado pelo site.

## Como usar
- Abra `dist/index.html` direto no navegador (arquivo único, sem servidor e sem internet), ou use o servidor de testes: `py hero-lag-testes/serve_hero.py` (porta 5504) → `/gapcore-v2/lab/particle-agent/dist/index.html`. **Nunca a 5500.**
- Na barra do topo: escolha o cenário (A, B1, B2, B3) e o estado, ligue ou desligue o violeta, e use "Onda" (ripple), "Pulso" e "Rodar bateria".

## Arquivos
| Caminho | O que é |
|---|---|
| `original/particle-agent.tsx`, `original/demo.tsx` | Código recebido, sem alteração (hashes em `ORIGEM.md`) |
| `src/original-engine.ts` | Motor original para comparação (só correção das crases e medição) |
| `src/gapcore-figure.ts` | Motor enxuto GAPCORE, TypeScript puro, sem React (gerado a partir de `figure-part*.ts`) |
| `src/lab.ts`, `shell.html` | Página do laboratório e bateria de medição |
| `build.sh` | Gera `dist/index.html` (usa esbuild só como ferramenta; nenhuma dependência foi instalada no projeto) |
| `ORIGEM.md`, `LICENSE-particle-agent.txt` | Origem, conferência e licença MIT |
| `RESULTADOS.md`, `resultados/` | Medições |

## API do motor GAPCORE (resumo)
`createGapcoreFigure(canvas, { surface, eyes, rings, dprMax, tint, tintAmount, settle, autoGaze, reduced, onContextLost })` devolve `setState`, `ripple`, `pulse`, `setHaloStyle`, `setFrame`, `setPointer`, `setTint`, `setLevel`, `stats`, `destroy`.
