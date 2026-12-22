# Referências originais do 21st.dev: GAPCORE V2

Esta pasta guarda os prompts e códigos **originais e completos** dos 8 componentes selecionados no 21st.dev.

- Os arquivos não foram resumidos, reescritos nem corrigidos.
- São apenas para consulta. **Não** são código do site e não devem ser importados.
- A implementação adaptada fica em `gapcore-v2/app/`.

| Arquivo | Componente | Bibliotecas do original | Estado na GAPCORE |
|---|---|---|---|
| `warp-carousel.txt` | Warp Carousel (Louis Studios, MIT) | React, WebGL2 | **Já portado** (`app/src/engine/warp/`). Preservar |
| `scroll-gradient-reveal.txt` | Scroll Gradient Reveal (Cycloto, MIT) | React | **Já portado** (`app/src/engine/light/`). Preservar |
| `liquid-glass-logo-reveal.txt` | Liquid Glass Logo Reveal (shader de zanwei/glass-icon-reveal, MIT) | React, WebGL2 | A implementar |
| `shader-animation.txt` | Shader Animation | React, Three.js | A implementar |
| `container-scroll-animation.txt` | Container Scroll Animation (Aceternity) | React, Framer Motion | A implementar |
| `parallax-scrolling.txt` | Parallax Scrolling (recurso Osmo) | React, GSAP, Lenis | A implementar |
| `text-scroll-animation.txt` | Text Scroll Animation (Skiper31) | React, Framer Motion, Lenis | A implementar |
| `text-blur-in.txt` | Text Blur In (autor e licença não informados no material) | React, Motion (`motion/react`) | A implementar (Ajuste 5.5.2) |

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

Nenhum. Os 8 originais estão completos.
