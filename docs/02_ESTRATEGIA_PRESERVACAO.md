# GAPCORE — Estratégia de preservação do legado (proposta, aguarda aprovação)

## Princípio
O legado continua **executável** exatamente onde está e como está. A nova landing nasce em outra pasta e **copia** o que for reaproveitar; ela nunca move nem edita os arquivos do legado.

## Passos propostos (nada disto foi executado)
1. **Congelar `GapCode-main/` como referência funcional.**
   - Gerar um manifesto sha256 de todos os arquivos (`legado/MANIFESTO_SHA256.txt`). Esse manifesto permite provar mais tarde que nada mudou.
   - Copiar a pasta inteira para `Gapcorev2/legado/gapcore-v1-2026-12-16/`, com um `LEIA-ME.md` que explica como servir a cópia (`py hero-lag-testes/serve_hero.py`, porta 5504, nunca a 5500).
   - Se você autorizar Git no futuro: uma tag `legado-v1` no repositório, sem push.
2. **Nova landing em pasta separada**: `Gapcorev2/gapcore-v2/`. Ela começa vazia e recebe só cópias.
3. **Extrair os motores reaproveitáveis como módulos** (cópia dentro da v2, com origem e hash anotados):
   - `engine/frames/hero-frames.worker.js`, copiado sem edição (protocolo descrito no inventário, §2.2);
   - `experiences/coremedia/`, com página, script e assets idênticos, servido como rota própria;
   - `experiences/universo/`, uma cópia do CoreFlow inteiro (`coreflow.html`, `coreflow.css`, `coreflow/`, `assets/hero/coreflow/`), reservada para a futura seção 08.
4. **Ficha de reaproveitamento por componente**, já começada no inventário. Cada ficha registra:
   - entrada (como é aberto);
   - dependências;
   - mensagens e API;
   - assets;
   - testes de regressão disponíveis.
5. **Não apagar** backups, testes nem originais. A limpeza de `upscale-testes/` e outras pastas continua opcional e só acontece com o seu OK explícito.

## Como reutilizar cada experiência depois
- **CoreMedia**: na v2, a seção 03 vira uma "porta" (teaser com o quadro 0 em `coremedia-cena1-frame0.webp`) que leva para `experiences/coremedia/`. O motor e a página continuam idênticos. Se mais tarde a experiência for embutida na própria landing, isso vira uma etapa própria (veja os riscos).
- **CoreFlow / Universo**: o botão da seção 08 leva para a cópia. A reformulação visual acontece só nessa cópia.
- **Hero antigo**: fica no legado como referência. Na v2 só se aproveita a técnica (worker e scroll scrub), se o novo Hero usar vídeo.
