# Warp Carousel: origem e licença

| Item | Valor |
|---|---|
| Componente | Warp Carousel |
| Autor | Louis Studios (@louisstudios), louisstudios.dev |
| Página oficial | https://21st.dev/@louisstudios/components/warp-carousel |
| Licença indicada na página | MIT License |
| Publicado em | 10/11/2026 |
| Conferido em | 16/12/2026, na página, sem login |

## Arquivo guardado
- `original/prompt-21st-warp-carousel.txt`: o prompt do "Copy prompt" exatamente como o dono enviou (componente + demo + instruções para Claude Code).

## Atenção: mesmo defeito de cópia do Particle Agent
No texto recebido, as sequências `\n` dentro das strings viraram quebras de linha reais (por exemplo, nos títulos `"Motion budget⏎per page"` e em `split("⏎")`). Do jeito que está, o arquivo **não compila**. O código oficial quase certamente usa `"\n"`. Antes de qualquer uso, baixar o arquivo oficial (precisa de conta gratuita no 21st.dev) ou corrigir só esses escapes, registrando a correção.

## Notas técnicas rápidas (para a fase de integração, ainda não autorizada)
- Exige **WebGL2** (`#version 300 es`, `sampler2DArray`). Sem WebGL2, cai num fallback em Canvas 2D que já vem pronto no componente.
- React, sem dependências externas. Os textos dos cards são desenhados em canvas e há uma região `aria-live` com o texto do card da frente.
- Os dados de exemplo (cards) são fictícios e **não podem ir para o site**. Os números e textos precisam vir de conteúdo real da GAPCORE.
- Na arquitetura Astro, entra como ilha React, ou o motor pode ser separado do React como foi feito no Particle Agent.
- MIT: manter aviso de copyright e licença (o arquivo só traz o comentário "Warp Carousel by Louis Studios").

Integração ao site: **não iniciada**. Aguarda o prompt e a autorização do dono.
