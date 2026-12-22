# GAPCORE — Continuidade da reestruturação (2026-12-16)

Estado: **só planejamento**. Nada do site foi alterado, instalado ou publicado. Esta pasta (`Gapcorev2/docs-reestruturacao/`) é nova e fica fora de `GapCode-main/`.

Arquivos:
- `01_INVENTARIO_LEGADO.md`: tudo o que existe, como funciona e do que depende.
- `02_ESTRATEGIA_PRESERVACAO.md`: como congelar o legado e reaproveitá-lo.
- `03_ARQUITETURA_NOVA_LANDING.md`: as 8 seções, os efeitos, as pastas, a performance, os riscos e a lista de decisões.

Regras permanentes que continuam valendo:
- responder em português;
- nunca usar a porta 5500;
- backup antes de alterar;
- sem tela de carregamento;
- não mexer nos vídeos originais;
- não usar créditos do Higgsfield sem autorização;
- sem commit nem GitHub sem pedido;
- usar `py`;
- não inventar resultados, projetos ou depoimentos;
- nenhum efeito dentro da CoreMedia.

Pendências herdadas da CoreMedia 2K estão em `../CONTINUIDADE_COREMEDIA_2K.md`: revisão visual, rolagem rápida pós-transição, testes em outro hardware.

Próximo passo: o dono aprova os itens da seção 7 da arquitetura. Depois, a primeira tarefa é executar a preservação (cópia, manifesto) antes de qualquer código da v2.

## Atualização de 2026-12-16 (18h): preservação executada
- Decisões do dono: 3 planos mantidos; "CoreMedia" = experiência; Hero com robô em vídeo pré-renderizado; CoreMedia em página própria; Sobre, Processo e Projetos fora da publicação até haver conteúdo real; GSAP Flip, SplitText e MotionPath autorizados.
- Feito:
  - `legado/gapcore-v1-2026-12-16/` com cópia integral de 235 arquivos;
  - `legado/MANIFESTO_SHA256.txt`;
  - `.claude/` guardado em `legado/dot-claude-gapcore-v1.zip`, porque as ferramentas remotas não podem escrever em pastas `.claude`;
  - estrutura de `gapcore-v2/` com cópias intactas da CoreMedia, do CoreFlow 3D (como "universo") e do worker.
- `GapCode-main` não foi tocado.
- Pendente: escolher a nomenclatura (`04_PROPOSTA_NOMENCLATURA.md`) e, depois, definir o visual do Hero novo. Nenhuma implementação começou.

## Atualização de 2026-12-16 (18h40): laboratório do Particle Agent
- Origem conferida: 21st.dev/@movin/components/particle-agent, MIT, publicado em 15/12/2026. A demo é idêntica à recebida. O arquivo do componente exige conta gratuita para baixar e não foi comparado. O código recebido tem erro de sintaxe (crases no shader), então não é idêntico ao publicado.
- Laboratório em `lab/particle-agent/`, com o motor enxuto GAPCORE (B1/B2/B3) e o original (A).
- Medição sem GPU (servidor, renderização por software): A ~22 fps; B1 ~37 fps; B2/B3 60 fps. Depois de assentar, a CPU do motor cai de ~1,4 ms por quadro para ~0,02 ms.
- Pendente: o dono rodar a bateria (`dist/index.html` → "Rodar bateria") no PC com GPU, num notebook sem GPU e em celulares, e enviar o JSON.
