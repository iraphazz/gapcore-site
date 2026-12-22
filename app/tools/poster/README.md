# Poster estático da figura (Hero)

Gerado **uma vez** pelo próprio motor (`src/engine/particles/gapcore-figure.ts`), no estado `idle`, assentado
(`reduced: true` desenha direto a figura pronta), com o mesmo enquadramento que o Hero usa (`FRAME` em
`src/engine/particles/framing.ts`). Saída: `public/media/hero/figura-poster-{960,480}.webp` (WebP sobre preto, até 60 KB; no Hero usa `mix-blend-mode: screen`).

Refazer (só se o motor ou o enquadramento mudarem):

```
node tools/poster/transpile.mjs          # motor TS -> JS temporário em tools/poster/.tmp/
py -I tools/poster/capture.py            # Chrome isolado (CDP 9352), grava os WebP em public/media/hero/
```
