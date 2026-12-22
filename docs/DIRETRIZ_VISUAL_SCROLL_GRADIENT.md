# Diretriz visual permanente: Scroll Gradient Reveal (linguagem de transição GAPCORE)

> **Status:** referência obrigatória da **Fase 3 até o fim** da landing page.
> **Como usar:** consulte este documento ao planejar **cada** seção. Ele não manda repetir o mesmo efeito. Ele define a *linguagem* de fundos, transições e revelações da página.
> **Não altera** nada do que foi concluído nas Fases 1 e 2.

---

## 1. Origem

| Item | Valor |
|---|---|
| Componente | Scroll Gradient Reveal |
| Autor | Cycloto (https://cycloto.com), @cycloto no 21st.dev |
| Link enviado pelo dono | https://21st.dev/community/components/popular/today?preview=%2F%40cycloto%2Fcomponents%2Fscroll-gradient-reveal |
| Página oficial | https://21st.dev/@cycloto/components/scroll-gradient-reveal |
| Licença | MIT License (indicada na página) |
| Publicado em | 12/12/2026 |
| Código guardado | `gapcore-v2/lab/scroll-gradient-reveal/original/prompt-21st-scroll-gradient-reveal.txt` (o prompt do "Copy prompt", sem alteração) |

Conferência de cópia: este texto **não** apresenta a corrupção de escapes `\n` vista no Particle Agent e no Warp Carousel. Mesmo assim, ao portar o código, compile e confirme.

Licença MIT: manter o aviso de copyright (Cycloto) num cabeçalho `/*! … */` no código portado, adicionar `public/licenses/LICENSE-scroll-gradient-reveal.txt` e citar em `/creditos`.

---

## 2. Como o componente funciona

**Visual.** A seção começa com uma cor sólida e calma (a cor "antes"). Ao rolar, uma **colina de luz** sobe da base da tela: a borda dela é uma faixa suave e desfocada com o gradiente (até 6 cores), e o interior é a cor "depois". Um toque na roda já mostra um brilho tênue; continuando, a colina cresce até cobrir a tela. Enquanto isso, a tela fica **fixa (sticky)**, com um texto antes e outro depois.

**Técnica.**
- **Estrutura:** uma *trilha* alta (`scrollLength` × 100vh) e, dentro dela, um *palco* `position: sticky; top: 0; height: 100lvh`. O progresso é `-rect.top / (altura da trilha − altura do palco)`, de 0 a 1.
- **Render:** WebGL1, com **um triângulo de tela cheia** e um único *fragment shader*:
  - `ramp(t)` percorre a lista de cores [antes, gradiente…, depois];
  - a borda da colina = `rise·(1+band) + amp·grow·exp(−((x−center)/w)²)`, ou seja, um **sino gaussiano** somado a uma subida geral;
  - `grow` é rápido no começo (curva ease-out sobre a primeira metade), e é isso que faz "um clique mostrar o brilho";
  - `rise = smoothstep(p)^1.35` sobe devagar e depois acelera até cobrir a tela;
  - em telas verticais, a colina alarga (`w · clamp(1.6/aspect, 1, 1.9)`) para não virar uma ponta;
  - a transição na borda é um `smoothstep` sobre a largura `uBand` (a "suavidade");
  - **grão de filme** (`hash` por pixel, 0 a 20/255) esconde o *banding* do gradiente.
- **Tempo da revelação:** os primeiros **85%** da rolagem são a revelação; os últimos **15%** são uma **pausa na cor final**, para o texto "depois" ser lido.
- **Textos:** o texto "antes" sai entre 12% e 45% (fade + sobe 24 px + blur até 6 px); o texto "depois" entra entre 78% e 100% (o movimento inverso).
- **Suavização:** o valor desenhado persegue o valor real da rolagem (`shown += (target−shown)·k`) com `smoothness` de 0 a 0,95. Com movimento reduzido, `k = 1` (sem atraso).
- **Economia:** só desenha enquanto o valor muda (`requestAnimationFrame` sob demanda) e só com a seção na tela (IntersectionObserver). DPR limitado a 1,5. Libera a GPU ao desmontar. Trata perda de contexto.
- **Fallback sem WebGL:** um `div` com a cor final cujo `opacity` acompanha o progresso (fade simples).

**O que torna o efeito bom:** luz que **nasce** de um ponto e **toma** a tela (não é um corte nem um slide), borda difusa com o grão anti-banding, a pausa para ler, e o texto que se desfoca ao sair. É **luz como transição**.

---

## 3. Tradução para a linguagem GAPCORE

**Princípio:** na GAPCORE, a luz violeta **nasce do escuro** para anunciar algo novo. O mesmo conceito do Particle Agent (branco em repouso, violeta quando "trabalha") passa a valer para os fundos: **preto em repouso, violeta quando uma ideia aparece.**

**Paleta para a colina** (adapte com os tokens de `tokens.css`):
- antes: `#000000` ou o preto do token (`#050507`);
- gradiente da borda, do mais claro ao mais escuro: `#e9dcff` (só um fio, quase branco) → `#b880ff` → `#7b2cbf` → `#2a0e4a`;
- depois: `#0a0612` (preto violáceo profundo). **Nunca** termine num violeta chapado: o violeta é a **borda da luz**, não a superfície.
- grão: 3 a 5. Suavidade: 0,3 a 0,45. Altura da colina: 0,4 a 0,7.

**Regras de identidade:**
1. Uma colina de luz por "momento de virada". Nunca duas seções seguidas com o mesmo efeito.
2. O conteúdo sempre vence: texto branco sobre o depois escuro, com contraste AA garantido em qualquer progresso. Se o texto ficar sobre a borda clara, escureça a borda nessa área (diminua a altura) ou posicione o texto fora dela.
3. Variação controlada: posição da colina (`wavePosition`), largura e altura mudam conforme a seção, para cada aparição ter a sua "assinatura" (por exemplo, nascendo do lado da figura do Hero).
4. A borda branca da figura do Hero e o fio claro da colina são a mesma família de luz. Mantenha a coerência.

---

## 4. Onde aplicar (decisão consciente, por seção)

| Seção | Uso recomendado | Intensidade | Por quê |
|---|---|---|---|
| **Hero → Soluções** | **Sim, o momento principal.** Ao sair do Hero, a colina nasce sob a figura de partículas (`wavePosition` ≈ 0,7 no desktop, 0,5 no mobile) e cobre a tela. Texto "antes": nenhum (o Hero já falou). Texto "depois": a chamada de Soluções. A figura entra no estado `thinking` durante a subida. | alta (`scrollLength` ≈ 2–2,5) | marca a passagem da *presença* (Hero) para a *oferta* (Soluções) |
| **Soluções** (Warp Carousel) | **Não repita a colina.** Use só o *resíduo*: um brilho violeta sutil e estático no topo e na base do palco, que combina com os brilhos do carrossel. O texto da frente ativa usa o mesmo par sair (blur+subir) e entrar. | baixa | o carrossel já é o protagonista visual |
| **CoreFlow / CoreMedia** (painel de texto das Soluções) | O tom da borda pode variar por frente (CoreFlow mais frio, CoreMedia mais magenta) num *glow* estático, não numa nova colina. | baixa | identidade própria de cada frente sem repetir efeito |
| **GAPCORE Platform** | **Sim, como abertura.** Uma colina curta (`scrollLength` ≈ 1,5) revela a seção; no "depois", a moldura do dispositivo aparece com a primeira tela. Durante o pin das telas, o fundo fica parado (o conteúdo é a tela real). | média | anuncia "produto próprio" sem competir com as telas |
| **GAPCORE World** | **Adaptação, não a colina padrão:** a luz nasce em **arco, como o horizonte de um planeta**. É a mesma função gaussiana, com a borda curvada e o globo surgindo de dentro dela. Depois disso, o pin dos 6 passos assume. | alta, mas com outra forma | o tema "planeta" pede um nascer de luz próprio |
| **Projetos / Sobre** | Não usar a colina. Usar a família de revelação de texto (blur + subida) e o parallax leve das luzes. | baixa | descanso visual entre momentos fortes |
| **Contato** | **Sim, como fechamento:** a colina sobe até o violeta profundo e o CTA aparece no "depois" (o texto "depois" é a chamada). A figura entra em `listening` quando o formulário recebe foco. | média | a última luz leva à ação |
| **Universo GAPCORE** | Opcional: um fio de luz no horizonte como convite. Sem colina completa. | mínima | é uma saída, não um novo capítulo |

Resultado: **três a quatro aparições fortes** (Hero→Soluções, Platform, World em arco, Contato) e o resto com os mesmos princípios em versão discreta (brilhos, revelação com blur, grão). Isso dá continuidade sem repetição.

---

## 5. Adaptação técnica (Astro + TypeScript + CSS, sem React)

**Módulo único e reutilizável:** `app/src/engine/light/light-reveal.ts`
- `createLightReveal(stageEl, canvasEl, options)` → `{ setProgress(p), setOptions(o), destroy() }`.
- **Não lê a rolagem sozinho:** o progresso vem do **ScrollTrigger** (`onUpdate: self => reveal.setProgress(self.progress)`), dentro do Lenis já existente. Uma instância do Lenis e um sistema de rolagem só.
- O *pin* é do ScrollTrigger (`pin: true`, `end: "+=" + scrollLength*100 + "%"`), não um `position: sticky` paralelo. Assim ele convive com os outros pins na ordem do documento.
- Mantenha o *fragment shader* original (ramp, sino, grow, rise, banda, grão) e acrescente só:
  - `uniform float uArc;`: curvatura da borda (0 = colina padrão; > 0 = horizonte em arco para o World);
  - os textos ficam em HTML (fora do canvas), animados pelo GSAP com os mesmos intervalos (sai entre 0,12 e 0,45; entra entre 0,78 e 1,0; revelação nos primeiros 85%).
- Suavização: use o `scrub` do ScrollTrigger (≈ 0,6–1) **ou** a perseguição do original, nunca as duas.
- Componente Astro de casca: `src/components/LightReveal.astro` (os slots "antes" e "depois" em HTML, o canvas e as `data-*` options). O script é carregado por proximidade.
- **Um contexto WebGL por instância visível:** crie ao entrar na tela (margem de 1 tela) e libere ao sair para longe. Não mantenha 4 contextos vivos ao mesmo tempo (o limite dos navegadores é de cerca de 16 contextos, e o Particle Agent e o Warp Carousel também usam).

**Fallbacks, em camadas:**
1. **Sem WebGL:** gradiente em CSS (`radial-gradient` elíptico nas cores da borda) cuja posição e opacidade seguem o progresso via variável CSS (`--p`). É mais bonito que o fade simples do original e custa zero de GPU.
2. **Com `prefers-reduced-motion`:** sem pin e sem scrub. A seção aparece com a cor final e um gradiente estático, e os textos ficam visíveis.
3. **Perda de contexto:** cai no fallback 1 sem quebrar a página.

**Mobile:**
- palco em `100lvh` (o original usa isso para a barra de endereço não "pular");
- a colina alarga (a regra do aspecto já está no shader);
- DPR até 1,5 (como no original) e até 1 nos aparelhos de nível B3 do sistema de qualidade;
- `scrollLength` menor no mobile (≈ 1,5–2) para não cansar o polegar.

---

## 6. Desempenho: limites

- O shader é barato (um triângulo, sem texturas), mas cobre a tela inteira: **o custo é proporcional aos pixels.** Mantenha o DPR ≤ 1,5.
- Desenhe só quando o progresso mudar (sob demanda), nunca num loop contínuo.
- Nunca rode a colina e o Particle Agent em tela cheia **e** com animação ao mesmo tempo além da transição Hero→Soluções. Durante essa passagem, a figura reduz o brilho e fica estável.
- Integre ao sistema de qualidade (`engine/device`): no nível estático/B3, use o fallback CSS em vez de WebGL.
- Meta: nenhuma transição com quadros acima de 25 ms em B1/B2.

---

## 7. Checklist por fase (o Claude Code deve preencher mentalmente antes de cada seção)

1. Esta seção é um **momento de virada**? Se sim, cabe uma luz que nasce (colina, arco ou fio). Se não, use só a revelação com blur e os brilhos estáticos.
2. A aparição anterior usou o mesmo efeito? Se sim, **varie a forma ou não use**.
3. O texto mantém contraste AA em todo o progresso?
4. O progresso vem do ScrollTrigger (sem rolagem paralela)?
5. Existem fallback sem WebGL, versão com movimento reduzido e versão mobile?
6. Quantos contextos WebGL estarão vivos nesse trecho?
7. O efeito **valoriza o conteúdo** ou compete com ele?

---

## 8. O que não fazer

- Não copiar as cores do demo (tons de terra e laranja) nem os textos de exemplo ("Scroll to / reveal the glow", "Something new / is rising").
- Não aplicar a colina em todas as seções.
- Não usar violeta chapado de tela inteira.
- Não introduzir React, Tailwind ou shadcn.
- Não alterar o que já foi entregue nas Fases 1 e 2 por causa desta diretriz. Se uma transição já existente puder ganhar com ela, **proponha** e espere aprovação.
