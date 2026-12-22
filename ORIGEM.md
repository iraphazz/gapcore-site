# gapcore-v2: origem dos arquivos copiados

Todo arquivo copiado do legado veio de `Gapcorev2/GapCode-main/` em 2026-12-16 e foi copiado **sem edição**. Os hashes de cada um estão em `ORIGEM_SHA256.txt` e coincidem com `../legado/MANIFESTO_SHA256.txt`.

| Destino na v2 | Origem no legado | Observação |
|---|---|---|
| `engine/frames/hero-frames.worker.js` | `hero-frames.worker.js` | motor de frames (cópia de referência; não editar sem bateria de testes) |
| `experiences/coremedia/coremedia.html`, `coremedia.js`, `hero-frames.worker.js` | raiz | a página espera o worker ao lado dela |
| `experiences/coremedia/assets/coremedia/**` | `assets/coremedia/**` | 18 MP4 + 2 webp |
| `experiences/universo/coreflow.html`, `coreflow.css`, `coreflow/**` | raiz e `coreflow/` | experiência 3D (futura seção 08) |
| `experiences/universo/assets/hero/coreflow/**` | `assets/hero/coreflow/**` | quadro final e mapa de profundidade usados pelo `config.js` |
| `assets/brand/*` | `assets/brand/*`, `foto.webp`, ícones dos planos | marca |

Os caminhos relativos foram mantidos: cada experiência funciona aberta a partir da própria pasta.

Diferenças conhecidas em relação ao legado:
- A entrada do CoreFlow (os vídeos `coreflow-entry` e `coreflow-dimension` com o prefetch) mora no `site.js` do legado e **não** foi copiada para a v2. Ela será refeita quando a seção 08 existir.
- O prefetch da CoreMedia (o hover no portal) também ficava no `site.js` e será refeito na seção 03.
