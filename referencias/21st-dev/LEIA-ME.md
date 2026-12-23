# Referências originais do 21st.dev: GAPCORE V2

Esta pasta guarda os prompts e códigos **originais e completos** dos 10 componentes selecionados no 21st.dev.

- Os arquivos não foram resumidos, reescritos nem corrigidos.
- São apenas para consulta. **Não** são código do site e não devem ser importados.
- A implementação adaptada fica em `gapcore-v2/app/`.

| Arquivo | Componente | Bibliotecas do original | Estado na GAPCORE |
|---|---|---|---|
| `warp-carousel.txt` | Warp Carousel (Louis Studios, MIT) | React, WebGL2 | **Já portado** (`app/src/engine/warp/`). Preservar |
| `scroll-gradient-reveal.txt` | Scroll Gradient Reveal (Cycloto, MIT) | React | **Já portado** (`app/src/engine/light/`). Preservar |
| `liquid-glass-logo-reveal.txt` | Liquid Glass Logo Reveal (shader de zanwei/glass-icon-reveal, MIT) | React, WebGL2 | **Adaptado** (`app/src/engine/gl/glass-reveal/`) |
| `shader-animation.txt` | Shader Animation | React, Three.js | **Adaptado** (`app/src/engine/gl/light-field-shader.ts`) |
| `container-scroll-animation.txt` | Container Scroll Animation (Aceternity) | React, Framer Motion | **Adaptado** (`PerspectiveStage.tsx`) |
| `parallax-scrolling.txt` | Parallax Scrolling (recurso Osmo) | React, GSAP, Lenis | **Adaptado** (`app/src/engine/motion/parallax-layers.ts`) |
| `text-scroll-animation.txt` | Text Scroll Animation (Skiper31) | React, Framer Motion, Lenis | **Adaptado** (`app/src/engine/motion/converge-text.ts`) |
| `text-blur-in.txt` | Text Blur In (autor e licença não informados no material) | React, Motion (`motion/react`) | **Adaptado** (`app/src/engine/motion/text-blur.ts`, Ajuste 5.5.2) |
| `card-deal.txt` | Card Deal (autor e licença não informados no material) | React | **Adaptado** (`app/src/engine/fim/cartas.ts`, Ajuste 5.7) |
| `siri-wave.txt` | Siri Wave (autor e licença não informados no material) | React, WebGL | **Adaptado** (`app/src/engine/world/onda.ts`, só a variante "wave", Ajuste 5.7) |

Os hashes completos estão em `SHA256.txt`.

## Avisos sobre os originais

As linhas ficam como chegaram. Estes avisos não alteram nada nos arquivos.

- **Warp Carousel:** a cópia do "Copy prompt" trocou `\n` por quebras de linha reais dentro de strings. Na porta, foram 7 correções, registradas em `app/src/engine/warp/CORRECOES.md`.
- **Parallax Scrolling:**
  - usa `@studio-freight/lenis`, pacote antigo, e cria um **segundo Lenis**;
  - ao sair, roda `ScrollTrigger.getAll().kill()`, que destruiria todas as animações da página;
  - as imagens são da Osmo, no CDN do 21st.dev.
- **Text Scroll Animation:**
  - cria um Lenis concorrente (`<ReactLenis root>`);
  - os ícones são logotipos de terceiros, no CDN do 21st.dev;
  - os comentários estão em russo.
- **Liquid Glass:**
  - o logo embutido é a marca do 21st.dev e não deve ser usado;
  - o halo e o contorno vêm fixos em azul frio dentro do shader.
- **Todos:** pressupõem shadcn e Tailwind. A GAPCORE não usa nenhum dos dois; as classes viram CSS do projeto.

## Material faltando

Nenhum. Os 10 originais estão completos.
