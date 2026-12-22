Antes de iniciar a Fase 3, incorpore uma nova referência visual ao projeto.

1. Leia **somente** `gapcore-v2/docs/DIRETRIZ_VISUAL_SCROLL_GRADIENT.md`. O código original do componente está em `gapcore-v2/lab/scroll-gradient-reveal/original/prompt-21st-scroll-gradient-reveal.txt`; consulte-o só quando for portar o efeito.

2. A partir de agora, essa diretriz vale para a Fase 3 e todas as seguintes, junto com `gapcore-v2/docs/PROMPT_CLAUDE_CODE_LANDING.md`. Ela define a linguagem de fundos, transições e revelações da GAPCORE: **luz violeta que nasce do preto nos momentos de virada**. Não é para aplicar o mesmo efeito em todas as seções. Use a tabela da seção 4 e o checklist da seção 7 da diretriz para decidir, seção por seção, onde ele agrega.

3. Regras:
   - Não modifique nada do que foi concluído nas Fases 1 e 2. Se achar que uma parte já entregue ganharia com a diretriz, apenas proponha e espere minha aprovação.
   - Sem React, Tailwind ou shadcn. O efeito vira um módulo TypeScript único (`app/src/engine/light/light-reveal.ts`) controlado pelo ScrollTrigger e pelo Lenis já existentes, com fallback em CSS sem WebGL e versão para `prefers-reduced-motion`.
   - Licença MIT (Cycloto): cabeçalho `/*! … */`, `public/licenses/LICENSE-scroll-gradient-reveal.txt` e entrada em `/creditos`.
   - Sem auditoria geral e sem reler o que você já leu.

4. Antes de começar a Fase 3, responda em poucas linhas:
   - que entendeu a referência;
   - como pretende aplicá-la na transição Hero → Soluções e na seção Soluções (Fase 3);
   - em quais fases seguintes ela terá aparições fortes e onde ficará só na versão discreta.

   Depois disso, aguarde minha confirmação para executar a Fase 3.
