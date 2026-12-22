# PROMPT PARA O CLAUDE CODE — NOVA LANDING PAGE GAPCORE (v2)

> Preparado em 16/12/2026, a partir da análise dos três repositórios da GAPCORE Platform, do vídeo de demonstração, do laboratório do Particle Agent e do Warp Carousel. Cole este arquivo inteiro no Claude Code.
> Tudo o que está marcado **[DECISÃO PENDENTE]** precisa de resposta do dono antes da etapa correspondente. Não decida sozinho.

---

## 0. Como trabalhar (leia primeiro)

Você vai implementar a nova landing page da GAPCORE em `C:\Users\rapha\Downloads\Gapcorev2\gapcore-v2\`.

**Eficiência obrigatória**
- **Não faça auditoria geral.** Tudo o que você precisa saber está neste documento. Leia só os arquivos citados aqui, e só quando for usar cada um.
- Não releia arquivos já lidos. Não liste pastas inteiras recursivamente sem necessidade (as pastas `.claude/`, `.agents/` e `node_modules/` nunca precisam ser listadas).
- Trabalhe por fases (seção 14). Ao fim de cada fase, pare, mostre o resultado e espere aprovação.
- Responda sempre em português.

**Regras permanentes do dono (valem em todas as fases)**
1. **Nunca usar a porta 5500** (é o Live Server do dono). Use a porta padrão do Astro (4321) ou outra livre.
2. Backup antes de alterar arquivos que já existem.
3. **Sem tela de carregamento.** O conteúdo aparece imediatamente; efeitos chegam depois.
4. Não alterar nem regenerar vídeos originais.
5. **Não consumir créditos do Higgsfield (nem de outra ferramenta paga) sem autorização explícita, item por item.**
6. **Sem commit, push ou publicação no GitHub** sem pedido explícito.
7. No Windows, usar `py`, não `python`.
8. **Não inventar** resultados, métricas, clientes, depoimentos, empresas atendidas, funcionalidades ou promessas de resultado.
9. Sem fallback pago.
10. Não modificar `PRODUCT.md` (nem o do legado, nem um da v2) sem apresentar o impacto e pedir autorização.

**O que NÃO tocar**
- `Gapcorev2\GapCode-main\`: site antigo. Intacto, nem leitura é necessária.
- `Gapcorev2\legado\`: cópia congelada com manifesto SHA-256.
- `gapcore-v2\lab\particle-agent\`: laboratório. **Não editar.** Copie o que precisar.
- `gapcore-v2\lab\warp-carousel\original\`: prompt original guardado.
- `gapcore-v2\experiences\coremedia\` e `gapcore-v2\experiences\universo\`: cópias intactas das experiências antigas (CoreMedia cinematográfica e Universo GAPCORE 3D). Só podem ser **linkadas** ou copiadas para `public/`, nunca editadas.
- `gapcore-v2\engine\frames\hero-frames.worker.js`: motor de vídeo por quadros. Pode ser **copiado e usado**, não editado.
- Os repositórios da GAPCORE Platform (frontend, backend, banco): são **fonte de consulta**. Não editar.

---

## 1. Contexto da empresa

A GAPCORE é uma **empresa de tecnologia e soluções digitais** que também desenvolve **produtos próprios**. A página não pode parecer uma agência de marketing genérica.

Frentes de serviço (nomes **exatos**):

| Frente | O que inclui | Condição comercial |
|---|---|---|
| **CoreFlow**: Automação, Inteligência Artificial e CRM | automação de processos; atendimento automatizado pelo WhatsApp; gestão e automação de agendas; integração de IA; fluxos automatizados; integração entre ferramentas e sistemas; CRM e gestão comercial; contatos e empresas; negociações e funis de vendas | serviço principal |
| **CoreMedia**: Marketing e presença digital | gestão de redes sociais; planejamento de conteúdo; criação e produção de posts e conteúdo; branding e identidade de marca; posicionamento digital | serviço principal |
| **Desenvolvimento Web** | sites profissionais; landing pages; soluções web personalizadas | contratação separada, **mediante orçamento personalizado** |
| **Tráfego Pago** | Meta Ads; Google Ads; estratégias de aquisição; otimização de campanhas | **serviço adicional ou contratação específica**. Nunca dizer que está incluído automaticamente. |

**Nomes proibidos:** "CoreSocial" e "GAPCORE MAX". Nenhum dos dois pode aparecer na página, nem em código, comentários visíveis, metadados ou textos alternativos.

**Produtos próprios:** **GAPCORE Platform** e **GAPCORE World** (seções 5 e 6).

> **Relação que precisa ficar clara:** o CoreFlow é um **serviço** (a GAPCORE implanta automação, IA e CRM para o cliente). A GAPCORE Platform é um **produto** da GAPCORE, cujo módulo CRM pode ser usado nesse trabalho. Nunca escreva que CoreFlow e Platform são a mesma coisa. Formulação segura: "No CoreFlow, a gestão comercial pode rodar no CRM da GAPCORE Platform, desenvolvido pela própria GAPCORE."

> **[DECISÃO PENDENTE 1 — nome CoreMedia]** "CoreMedia" passou a nomear o **serviço de marketing**. Até a etapa anterior, "CoreMedia" também era o nome da **experiência cinematográfica em vídeo 2K** (`experiences/coremedia/`). Pergunte ao dono se: (a) a experiência cinematográfica vira a vitrine visual do serviço CoreMedia (link "Ver experiência" dentro do card CoreMedia); (b) ela ganha outro nome; ou (c) fica fora da landing por enquanto. Até ele responder, **não coloque a experiência cinematográfica na página** e use "CoreMedia" só para o serviço.

---

## 2. O que realmente existe nos produtos (verificado nos repositórios)

Use **somente** o que está nesta seção para descrever os produtos.

### 2.1 Arquitetura da GAPCORE Platform
- **Frontend** (`GapCorePlatform`): React 19 + Vite + MapLibre GL. Shell modular em estética *Liquid Glass* (inspirada no macOS), com roxo como cor da marca (`--brand-h: 266`). Tem tema escuro (roxo) e tema claro (laranja/âmbar), escolhido pelo usuário. Logo em `public/logo.svg`.
- **Backend** (`GapCorePlatformBackend`): Go + PostgreSQL, monolito modular (auth, crm, team, notify, world, home).
- **Banco** (`GapCorePlatformDatabase`): migrations SQL de 0001 a 0014 (auth, empresas, papéis, convites, CRM, integrações, mensagens, Google Agenda, World, recuperação de senha, inbox, automações, IA, propostas, metas).
- **Segurança implementada (pode ser citada com sobriedade):** senhas com Argon2id; sessões no servidor em cookie HttpOnly (não JWT); proteção CSRF por origem; limite contra força bruta no login; cabeçalhos de segurança e CSP; login com Google validado no servidor.

### 2.2 Módulos e status reais

| Módulo | Status no código | Pode ser apresentado como |
|---|---|---|
| **CRM** | `active` | **Disponível** |
| **World** | `beta` | **Beta** (dizer "beta" quando citar status) |
| **Marketing** (pasta `prospect`) | `soon`: só um marcador de "em breve" | **Em breve.** Não mostrar como existente. |
| **Social** | `soon`: só um marcador de "em breve" | **Em breve.** Não mostrar como existente. |
| Home (dashboard) | ativo | Disponível. Os números vêm da API; sem dados, mostra "Sem dados ainda". |
| Equipe, papéis e módulos | ativo | Disponível: convites por e-mail, papéis admin, gestor e vendedor, módulos liberados por papel |

> A lista inicial do dono citava "Prospecção" e "Módulo Social" como recursos. No código, **ambos são "Em breve"**. Não os apresente como prontos. Se aparecerem, use o selo "Em breve".

### 2.3 CRM — recursos implementados (rotas do backend e telas do frontend)
- **Negociações em quadro Kanban** com arrastar (mouse e toque), várias pipelines e etapas configuráveis, ganhar, perder e reabrir.
- **Contatos e Empresas**, com perfil da empresa e **preenchimento automático pela Receita Federal (CNPJ)**, que pode ser ligado e desligado.
- **Produtos e itens** na negociação; **Propostas**, com envio e página pública da proposta.
- **Tarefas**, **Metas** e **Relatórios**.
- **Inbox** e **Chat**: conversa no contato ou na negociação. **WhatsApp** por QR code, pela API oficial da Meta ou por API própria.
- **E-mail** a partir do contato; integração com **Google Agenda**.
- **Integrações:** receber leads por link ou formulário (webhook de entrada), avisar outro sistema (webhook de saída), mapeamento de campos, logs, teste e rotação de chave.
- **Importação** por CSV ou células coladas do Excel/Sheets; exportação.
- **Automações "Quando… então…"**:
  - gatilhos: a negociação entrou numa etapa, foi criada, ficou parada N dias, foi ganha ou perdida;
  - ações: criar tarefa, enviar WhatsApp, passar para alguém, notificar.
- **Assistente de IA (Assistente GapCore)**:
  - resumir a conversa;
  - sugerir de 1 a 3 respostas que o vendedor edita ("nada é enviado sozinho");
  - sugerir atualizações do CRM (etapa, valor, produtos, próxima tarefa), que o usuário aplica ou ignora.

  Fica desligado até um admin ativar, tem limite mensal e remove senhas e tokens antes do envio. **Formule assim:** "IA que resume conversas e sugere respostas e atualizações. Você decide o que aplicar."
- Lixeira com restauração; tour guiado; paleta de comandos (Ctrl+K); notificações.

### 2.4 GAPCORE World — como funciona de verdade
- **Globo interativo** (MapLibre GL em modo globo, geometria Natural Earth): arrastar para girar, roda do mouse para aproximar; países reagem ao passar o mouse e ao clicar.
- **Dentro do Brasil:** estados e municípios pela **API pública do IBGE**. *Seleção de estados e municípios existe só para o Brasil.* Fora do Brasil, a navegação é por país.
- **Mapa de ruas** do município, com estabelecimentos do **OpenStreetMap**, obtidos por servidores **Overpass**. O backend busca cada cidade uma vez, em segundo plano, e **guarda em cache no PostgreSQL**: a primeira busca de uma cidade pode demorar (a tela mostra "Buscando comércios no OpenStreetMap…"), as seguintes são instantâneas. O limite é de **2.500 estabelecimentos por cidade**.
- **Categorias** em português (Padaria, Farmácia, Academia, Cafeteria, Autopeças etc.), com cor por categoria, busca e filtros.
- **Painel da cidade:** lista, filtros e detalhes do estabelecimento quando o OSM tiver o dado (telefone, por exemplo).
- **Adicionar ao CRM:** cria a empresa e uma negociação, com origem "GapCore World". Se o estabelecimento já foi adicionado, abre o existente em vez de duplicar.

**Linguagem obrigatória:**
- Não prometa cobertura total. Use "estabelecimentos mapeados no OpenStreetMap", "a cobertura depende dos dados disponíveis em cada região" e "detalhamento por estado e município no Brasil".
- Nunca "todas as empresas da sua cidade".

---

## 3. Material de referência visual

Os arquivos de referência estão em `gapcore-v2\referencias\` (criada nesta preparação):
- `frames\`: quadros do vídeo de demonstração em 1920×1020:
  - `t03s-home-escuro`: home no tema escuro, roxo. **Melhor imagem do dashboard.**
  - `t15s-home-claro`: home no tema claro.
  - `t23s-crm-kanban-arrastando`: Kanban com um card sendo arrastado e as zonas "Marcar perdida" e "Marcar ganha". **Melhor cena do CRM.**
  - `t59s-crm-negociacoes`: Kanban parado.
  - `t31s-crm-empresas`: lista de empresas.
  - `t35s-crm-integracoes`: central de integrações (WhatsApp, Planilha ou outro CRM, Formulário/site, Avisar outro sistema, Receita Federal).
  - `t37s-world-globo`: globo com o painel "Onde você quer prospectar?".
  - `t39s-world-america-do-sul`: aproximação na América do Sul.
  - `t41s-world-brasil-estado`: Brasil por estados, com a lista de municípios do Acre.
  - `t43s-world-municipio-mapa`: mapa do município de Bujari, com o painel "Buscando comércios no OpenStreetMap…".
- `video-contato-2s.jpg`: folha de contato do vídeo inteiro, um quadro a cada 2 s.
- `repos\`: os três ZIPs da Platform, para consulta.
- `PLATFORM-screenshots\home.png` e `login.png`, de `docs/screenshots` do frontend.

**Limitações do material (importante):**
1. O vídeo é uma gravação de tela (WhatsApp, 61 s, 1920×1020) com **dados quase vazios**: R$ 0, 0%, "Sem dados ainda" e só 2 ou 3 negociações de teste. **Ele não mostra Relatórios, Inbox, IA, Automações nem estabelecimentos carregados no mapa do World** (a gravação para no "Buscando comércios…").
2. De 47 s a 57 s o vídeo mostra telas em branco (carregamento). Não use esse trecho.
3. A qualidade é de vídeo comprimido. Serve como **referência**; para a página, o ideal é capturar de novo (seção 5.3).

> **[DECISÃO PENDENTE 2 — dados de demonstração]** Para as demonstrações ficarem convincentes, a Platform precisa aparecer com dados (negociações, contatos, gráficos). Opções:
> - (a) o dono fornece uma conta com dados reais autorizados;
> - (b) usar um conjunto de **dados de demonstração** claramente fictícios (empresas e nomes genéricos), com o rótulo visível "Dados ilustrativos" em cada demonstração;
> - (c) mostrar as telas como estão (vazias).
>
> Pergunte antes da Fase 4. **Nunca** mostre números fictícios como se fossem resultados da GAPCORE ou de clientes.

**Ativos de marca autorizados:**
- `gapcore-v2\assets\brand\gapcore-logo-original.png` e `gapcore-simbolo-branco.png`: logo e símbolo da GAPCORE.
- `public/logo.svg` do repositório da Platform: logo da GapCore Platform, para uso só dentro da seção da Platform.
- Não reutilize mais nada do site antigo (nem estrutura, nem CSS, nem JS).

---

## 4. Identidade visual da landing

- **Preto** predominante, **branco** para tipografia e contraste, **violeta** como cor de identidade e luz (base `#9d4edd`, versão clara `#b880ff` para brilhos sobre o preto). Use o violeta com parcimônia: luz e acento, nunca preencher grandes áreas.
- Estética tecnológica, minimalista, premium e cinematográfica, com profundidade e microinterações. Nada de cara de template de agência.
- **Tipografia:** uma família sem serifa elegante, auto-hospedada (sem Google Fonts em tempo de execução). Sugestão: Inter ou Geist, em pesos 300/400/600. Títulos grandes com tracking negativo leve, corpo de 16 a 18 px.
- Tokens em `src/styles/tokens.css`: cores, espaçamentos, raios, curvas de animação e durações. Nada de valores soltos espalhados.
- **Demonstrações dos produtos mantêm a identidade original deles** (Liquid Glass roxo ou laranja da Platform; laranja e coral do World no tema claro). A moldura em volta pode ser GAPCORE (preto e violeta); o conteúdo da tela, não. **Não redesenhe as interfaces.**

**Textos:** profissionais, específicos e verificáveis. Proibido clichê ("transformamos sonhos", "o futuro da sua empresa", "tecnologia que conecta você ao amanhã"). Mostre autoridade pelo que o produto faz. Exemplos de tom (reescreva se quiser):
- Hero: "Tecnologia que trabalha pela sua operação." / "Automação, inteligência artificial e presença digital, e os produtos que nós mesmos desenvolvemos para isso."
- World: "Escolha uma região. Encontre os negócios mapeados. Leve-os direto para o seu funil."

---

## 5. Arquitetura técnica (definida — não mudar)

- **Astro** (última estável) + **TypeScript** (strict). Site estático (`output: 'static'`).
- **Sem React. Sem Tailwind. Sem shadcn.** CSS próprio, organizado por seção.
- **GSAP** (com ScrollTrigger, Flip, MotionPath e SplitText, que são plugins oficiais e gratuitos) e **Lenis**, via npm, com versões fixas.
  - O dono citou SplitType: **use o SplitText do GSAP** (já incluso, sem dependência extra). Só use SplitType se encontrar incompatibilidade, e registre o motivo.
- **Three.js** só se alguma seção realmente precisar; carregado sob demanda, nunca na primeira tela.
- **Motores existentes, reaproveitados por cópia:**
  - Particle Agent (versão GAPCORE B) → `src/engine/particles/`
  - Warp Carousel portado para TS puro → `src/engine/warp/`
  - Worker de quadros (para sequências de vídeo controladas pela rolagem, se usadas) → `public/workers/hero-frames.worker.js`, cópia exata do arquivo.

### 5.1 Estrutura de diretórios

Crie o projeto Astro **dentro de `gapcore-v2\app\`** (sem mover nada do que já existe em `gapcore-v2`):

```
gapcore-v2/
  app/                         ← NOVO projeto Astro (a landing)
    astro.config.mjs, package.json, tsconfig.json
    src/
      pages/index.astro, 404.astro, creditos.astro
      layouts/Base.astro
      sections/  Hero.astro, Solucoes.astro, Platform.astro, World.astro,
                 Projetos.astro, Processo.astro, Sobre.astro, Contato.astro, Universo.astro
      components/ Button.astro, MagneticButton.astro, SectionHeading.astro, DeviceFrame.astro, Badge.astro
      engine/
        particles/   gapcore-figure.ts (cópia de lab/particle-agent/src/gapcore-figure.ts), quality.ts, states.ts
        warp/        warp-carousel.ts (porte TS puro), cards.ts
        motion/      lenis.ts, reveal.ts, split.ts, magnetic.ts, flip.ts, pin.ts, path.ts, parallax.ts
        device/      capabilities.ts
      content/     site.ts (textos), servicos.ts, platform.ts, world.ts, flags.ts (seções ligadas/desligadas)
      styles/      tokens.css, base.css, sections/*.css
    public/
      media/       posters, capturas, vídeos curtos otimizados
      licenses/    LICENSE-particle-agent.txt, LICENSE-warp-carousel.txt
      experiences/ (só quando aprovado: cópias de ../experiences/universo e, se decidido, coremedia)
  assets/ brand/ (existente)   lab/ (não tocar)   experiences/ (não tocar)   referencias/ (consulta)
```

Antes de criar, confira `gapcore-v2\README.md` e `gapcore-v2\ORIGEM.md`. **São os únicos arquivos da estrutura que você precisa ler.** As pastas vazias `gapcore-v2\css`, `js` e `assets\hero-v2` são do planejamento antigo; pode deixá-las como estão.

---

## 6. Seções da página

Ordem, propósito e implementação. Cada efeito tem um porquê; não acrescente efeitos fora desta lista.

### 6.1 HERO — Particle Agent
- **Desktop:** texto à esquerda (selo "GAPCORE", título, proposta de valor, CTA principal "Falar com a GAPCORE" no WhatsApp, CTA secundário "Conhecer as soluções", que rola até Soluções). Figura de partículas na **metade direita**.
- **Mobile:** figura no topo, ocupando cerca de **55%** da altura inicial; texto e CTAs abaixo.
- **O texto aparece imediatamente** (HTML real, sem esperar o canvas). Título com SplitText, entrada de cerca de 0,8 s, que nunca bloqueia o clique.
- **Figura:**
  - monta-se a partir de poeira em cerca de 1 s (molas do motor);
  - branca em repouso, **borda sempre branca**, **violeta só na luz dos estados ativos** (`tintAmount = 1`);
  - **sem olhos e sem boca**: nunca usar os estados `reading` e `speaking`, e criar com `eyes: 0`;
  - em repouso a cabeça acompanha o cursor; nos estados ativos fica estável (o motor já faz isso);
  - no toque, o olhar fica autônomo (`autoGaze: true` com `pointer: coarse`).
- **Poster estático** antes do canvas: uma imagem da figura assentada, gerada pelo próprio motor numa captura feita uma vez, em WebP de até 60 KB. O canvas assume por cima com um fade de 300 ms.
- **Estados ligados à página** (sem rótulos visíveis):

| Momento | Estado |
|---|---|
| Hero em repouso | `idle` |
| Mouse sobre o CTA ou foco no formulário de contato | `listening` + `ripple(1)` |
| Clique no WhatsApp | `pulse()` |
| Rolagem saindo do Hero | `thinking` |
| Card CoreFlow em foco | `analyse` |
| Card CoreMedia em foco | `streaming` |
| Desenvolvimento Web em foco | `review` |
| Tráfego Pago em foco | `research` |
| Figura fora da tela ou aba oculta | pausa (o motor já pausa) |
| Página 404 | `error` |

  A figura pode continuar visível, menor e mais escura, ao fundo da seção Soluções, por meio de um pin curto. Se isso pesar no desempenho, ela simplesmente sai de cena no fim do Hero.
- **Movimento reduzido:** poster estático, sem loop.

### 6.2 SOLUÇÕES — Warp Carousel
- **Uso estratégico:** o carrossel tem exatamente o número de cards para o qual foi desenhado (**4**), um para cada frente: **CoreFlow, CoreMedia, Desenvolvimento Web, Tráfego Pago**.
- O componente original exibe um "número grande" por card. **Não use métricas.**
  - O numeral vira o índice da frente ("01" a "04"), sem unidade.
  - Título de duas linhas: o nome da frente e a linha curta.
  - Rodapé com a condição comercial ("Serviço principal", "Sob orçamento personalizado", "Serviço adicional").
  - O "detalhe" gráfico de cada card: CoreFlow `wave`, CoreMedia `ring`, Web `cross`, Tráfego `slider` **sem rótulos numéricos**. No `slider`, use rótulos de texto como "Meta Ads" e "Google Ads".
- **Paleta dos cards:** malhas de gradiente em preto, violeta, índigo e um acento por frente (por exemplo: CoreFlow violeta e ciano frio; CoreMedia violeta e magenta; Web violeta e azul; Tráfego violeta e âmbar). Fundo do palco preto (`background: "#000"` ou o token). Brilhos e flare lateral em tons violeta e branco. **Não copie as cores originais.**
- **Ao lado ou abaixo do carrossel,** em HTML real, mostre o texto completo da frente que está na frente: o que inclui (as listas da seção 1) e a condição comercial. O carrossel avisa a troca de card (`onIndexChange`), o texto troca com Flip ou fade, e a figura do Hero muda de estado.
- O texto em HTML é obrigatório para acessibilidade e SEO. O canvas sozinho não basta.
- O link "Como o CoreFlow usa a GAPCORE Platform" leva à seção Platform.

### 6.3 GAPCORE PLATFORM
- **Objetivo:** provar que a GAPCORE faz tecnologia própria. Mostre as telas reais.
- **Formato:** um "palco" com **scroll pin** e uma moldura de dispositivo (janela de navegador minimalista, em preto e vidro). Dentro dela, as telas reais trocam conforme a rolagem:
  1. **Dashboard (home):** aproximação nos cards e no launcher de módulos.
  2. **CRM, Negociações:** um card sendo arrastado entre etapas (use um trecho curto de vídeo real ou uma sequência de quadros).
  3. **Contatos e Empresas.**
  4. **Relatórios:** só se houver captura real; o vídeo não mostra essa tela.
  5. **Integrações e WhatsApp.**
  6. **IA:** só com captura real do painel do Assistente; senão, apenas texto.
- **Técnica:** cada tela é uma imagem ou um vídeo curto (WebP/AVIF ou MP4 H.264, com poster). Use **zoom/pan com GSAP** sobre regiões da tela (uma "câmera" que se aproxima de um elemento) e **Flip** na troca entre telas. Legendas curtas ao lado, em HTML, com o recurso correspondente da seção 2.3.
- Selos de status: CRM "Disponível", World "Beta", Marketing e Social "Em breve" (estes só numa linha de "próximos módulos", sem telas).
- **Não embutir o app real** (é React e exige backend). São capturas.

**5.3 Capturas novas (recomendado; [DECISÃO PENDENTE 3]).** Para ter qualidade, capture as telas de novo, rodando o frontend da Platform localmente:
- `npm run dev` com `VITE_DEV_SESSION=1` (entra como usuário de teste, sem backend);
- ou, com o backend no ar, com os dados decididos na Decisão 2;
- capturas a 2× com Playwright, nos dois temas, e o tema escuro (roxo) como principal na landing, por combinar com o preto.

Isso exige `npm install` **numa cópia** do repositório da Platform fora de `gapcore-v2\app`. **Peça autorização antes.** Sem autorização, use os quadros de `referencias\frames\`.

### 6.4 GAPCORE WORLD
- **Narrativa cinematográfica em 6 passos,** com scroll pin e um passo por "tela" de rolagem:
  1. o globo girando no espaço;
  2. a aproximação da América do Sul e do Brasil;
  3. a seleção de um estado e de um município;
  4. a transição para o mapa de ruas;
  5. os estabelecimentos aparecendo como pontos coloridos por categoria;
  6. o card de um estabelecimento → "Adicionar ao CRM" → a negociação aparecendo no Kanban.
- **Implementação recomendada:**
  - Passos 1 e 2: **globo próprio da landing** em WebGL leve (Three.js sob demanda, ou canvas 2D com d3-geo para economizar), no estilo GAPCORE (pontos e contornos brancos, luz violeta). É uma **ilustração da ideia**, e a legenda não a apresenta como tela do produto.
  - Passos 3 a 6: **telas reais do World**, com captura nova ou os quadros de referência, com a mesma técnica de câmera e Flip da Platform.
  - A passagem do globo ilustrado para a tela real é um *match cut*: o globo se encaixa na posição do globo da tela real.
- **Passo 5:** o vídeo de referência **não mostra estabelecimentos carregados**. Sem captura nova, use só os passos 1 a 4 e o 6 em texto. Não desenhe pontos falsos sobre a tela real.
- **Destaque:** a ligação World → CRM ("encontre negócios numa região e leve-os direto para o funil"), com o MotionPath de um ponto do mapa até uma coluna do Kanban.
- Rodapé de transparência, discreto: "Dados de estabelecimentos: © colaboradores do OpenStreetMap. Detalhamento por estado e município disponível para o Brasil. Módulo em beta." (A atribuição ao OSM é exigida pela licença ODbL.)

### 6.5 PROJETOS E DEMONSTRAÇÕES
- **Não há projetos de clientes verificados no material.**
- Estrutura pronta, alimentada por `content/projetos.ts` (lista vazia por padrão) e **escondida por `flags.ts`** enquanto vazia.
- O que pode aparecer com segurança: "Demonstrações", com cards para GAPCORE Platform e GAPCORE World, que são da própria GAPCORE e levam às seções acima.

### 6.6 COMO TRABALHAMOS
- Cinco etapas (texto do dono): **Entendimento do negócio → Identificação das necessidades → Planejamento da solução → Desenvolvimento e implementação → Acompanhamento e evolução**.
- Uma linha que percorre as etapas com MotionPath, acompanhando a rolagem. No mobile, lista vertical simples.
- Textos de uma frase por etapa, sem prometer prazos nem resultados.
- **[DECISÃO PENDENTE 4]** O dono disse antes que os textos de Sobre, Processo e Projetos ainda não existiam. Escreva rascunhos curtos e neutros, marcados no código com `// RASCUNHO — aprovar`, e apresente-os para aprovação. Se não forem aprovados, a seção fica desligada em `flags.ts`.

### 6.7 SOBRE A GAPCORE
- Posicionamento: empresa de tecnologia que presta serviços (CoreFlow, CoreMedia, Web, Tráfego) e desenvolve produtos próprios (Platform, World).
- Sem números, sem anos de mercado, sem quantidade de clientes, a menos que o dono forneça.
- Mesmo tratamento de rascunho da 6.6.

### 6.8 CONTATO
- CTA forte. Canal principal: **WhatsApp** (o número está no `PRODUCT.md` do legado; **confirme com o dono antes de publicar**).
- **Formulário:** o site é estático e não há backend próprio da landing. **[DECISÃO PENDENTE 5]** Opções:
  - (a) o formulário monta uma mensagem e abre o WhatsApp (`wa.me`), sem servidor;
  - (b) o formulário envia para o **webhook de entrada do CRM da GAPCORE Platform** (a rota de integrações recebe leads por link). Exige URL e chave da integração, CORS e LGPD;
  - (c) sem formulário.

  Implemente a (a) por padrão e deixe a (b) preparada só com a configuração vazia.
- LGPD: texto curto de consentimento, se houver formulário.

### 6.9 UNIVERSO GAPCORE (opcional, no final)
- Convite: "Quer viver uma experiência mais imersiva?" e um botão "Entrar no Universo GAPCORE".
- O botão abre a experiência 3D preservada. **Só depois de aprovação,** copie `gapcore-v2\experiences\universo\` para `app\public\experiences\universo\` **sem editar nada**: os caminhos relativos já funcionam a partir da própria pasta.
- **Não carregue nada da experiência na landing.** Ela é uma página separada, com prefetch apenas quando o mouse chegar perto do botão.

---

## 7. Animações — mapa de uso (cada uma com propósito)

| Técnica | Onde | Por quê |
|---|---|---|
| Smooth Scroll (Lenis) | página toda, **uma instância** ligada ao ticker do GSAP | base para pins e scrubs sem tranco |
| Split Text (GSAP SplitText) | título do Hero e títulos de seção | hierarquia e entrada cinematográfica |
| Magnetic Button | CTAs principais (Hero e Contato) | convite ao clique |
| Reveal | blocos de texto e cards ao entrar na tela | ritmo de leitura |
| Parallax | camadas de luz violeta e moldura dos dispositivos | profundidade |
| Hover | cards, links, selos e moldura das telas | resposta imediata |
| Scroll Pin | Platform (troca de telas) e World (6 passos) | narrativa controlada |
| Flip | troca de texto das Soluções e troca de telas da Platform | continuidade entre estados |
| Motion Path | linha do Processo; ponto World → Kanban | mostrar fluxo |
| Morph | ícone e forma do selo da frente ativa nas Soluções (SVG) | identidade de cada frente |

Regras:
- Um único `ScrollTrigger.refresh()` coordenado, depois das fontes e imagens.
- Os pins são criados na ordem do documento.
- Nada de animação contínua fora da tela.
- `prefers-reduced-motion`: sem pins nem scrubs. As seções ficam em fluxo normal e as transições viram fades curtos.

---

## 8. Particle Agent — como usar o motor

- **Fonte:** `gapcore-v2\lab\particle-agent\src\gapcore-figure.ts` (versão GAPCORE B). **Copie** para `app/src/engine/particles/gapcore-figure.ts` sem mudar o motor. Mantenha o cabeçalho `/*! … */` com autor, origem e licença.
- **API:** `createGapcoreFigure(canvas, { surface, eyes:0, rings, dprMax, tint, tintAmount:1, settle:true, autoGaze, reduced, onContextLost })`. Métodos: `setState`, `ripple`, `pulse`, `setHaloStyle`, `setFrame`, `setPointer`, `setTint`, `setLevel`, `stats`, `destroy`.
- **Origem e licença:** Particle Agent, de Ahmed Raza (@movin), licença MIT (ver `lab\particle-agent\ORIGEM.md`). Copie `LICENSE-particle-agent.txt` para `public/licenses/` e cite na página `/creditos`.
- **Níveis de qualidade:** B1 = 70k de superfície e DPR até 2 (o lab usou +6k de anéis só para teste do halo, que **não é usado** na landing: `rings: 0`); B2 = 35k e DPR até 1,5; B3 = 15k e DPR 1; estático = poster.
- **Seleção automática** (`engine/device/capabilities.ts` + `engine/particles/quality.ts`):
  1. **Imagem estática:** sem WebGL, com `prefers-reduced-motion`, ou com renderização por software (nome da GPU contendo SwiftShader, llvmpipe ou Microsoft Basic Render) numa tela grande.
  2. **B3:** renderização por software, `deviceMemory` até 2, até 4 núcleos com toque, ou `saveData`.
  3. **B1:** GPU dedicada (nome com NVIDIA, Radeon RX ou Apple M), `deviceMemory` de 8 ou mais e tela que não seja de celular.
  4. **B2:** todos os outros casos, inclusive dados desconhecidos.
- **Adaptação dinâmica,** medida **depois** de a figura assentar, em janelas de cerca de 2 s, com o alvo igual à taxa de atualização da tela:
  - descer: primeiro o DPR (2 → 1,5 → 1); depois o nível (B1 → B2 → B3) se os 5% mais lentos passarem de 1,5× o alvo em duas janelas seguidas;
  - subir: só depois de 10 a 15 s com os 5% mais lentos abaixo de 0,7× o alvo, um degrau por vez, no máximo uma subida por sessão;
  - intervalo mínimo de 20 s entre trocas de nível; depois de 2 quedas, o nível fica fixo;
  - troca de nível com a figura fora da tela ou com um fade curto, nunca no meio de uma animação;
  - guardar o último nível estável no `localStorage` (com try/catch) para a próxima visita;
  - ignorar medições com a aba oculta ou logo depois de um redimensionamento.
- **Testes de referência do lab:** RTX 3060, 16 GB, 16 núcleos. **Não repita a bateria.** Valide só o funcionamento na página.

---

## 9. Warp Carousel — porte para TypeScript puro

- **Fonte:** `gapcore-v2\lab\warp-carousel\original\prompt-21st-warp-carousel.txt`. Componente "Warp Carousel", de **Louis Studios** (@louisstudios), **licença MIT**, publicado no 21st.dev em 10/11/2026.
- **Correção obrigatória e única no texto original:** as sequências `\n` dentro de strings viraram quebras de linha reais na cópia do 21st.dev (nos títulos dos cards, em `split("…")` e em `replace("…", " ")`). Restaure só esses `\n`. **Registre cada linha corrigida** em `app/src/engine/warp/CORRECOES.md`.
- **Porte sem React** (`engine/warp/warp-carousel.ts`):
  - mantenha intactos a geometria (`poseAt`), a curva de giro (`spin` e `spinN`), o pintor dos cards, `glowShape`, os shaders GLSL e o **fallback em Canvas 2D**;
  - troque só a casca React (`useState`, `useRef`, `useEffect`, os handlers JSX) por uma classe com `mount(el, options)`, `setIndex`, `onIndexChange`, `destroy`;
  - preserve autoplay, arraste, clique nas laterais, teclado (setas), região `aria-live`, pausa fora da tela, aba oculta, perda de contexto e movimento reduzido (cross-fade).
- **Não remova** funcionalidades nem simplifique efeitos. **Não reescreva** a matemática.
- Requer **WebGL2**. Sem WebGL2, usa o fallback 2D que já vem no componente.
- Os dados de exemplo (25%, 20 s, 95 fps, 72 componentes) **não podem aparecer**. Use os cards da seção 6.2.
- Ajuste `font` para a família da landing. A fonte precisa estar carregada antes de pintar os cards: use o evento `loadingdone`, que o componente já escuta.
- Licença: `public/licenses/LICENSE-warp-carousel.txt` (MIT, "Copyright (c) 2026 Louis Studios") e cabeçalho `/*! … */` no arquivo portado.

---

## 10. Desempenho e responsividade

- **Pontos de quebra:** ≥1440, 1024–1439, 768–1023, <768. Teste em 390×844, 768×1024, 1366×768, 1920×1080 e 2560×1440.
- **Primeira dobra:** HTML, CSS crítico, fonte com `preload` e poster da figura. O JS do Particle Agent é carregado depois do primeiro desenho da página.
- Warp Carousel, telas da Platform, World e Three.js são carregados **por proximidade** (IntersectionObserver com margem de cerca de 1 tela).
- **Uma experiência WebGL pesada ativa por vez:** a figura pausa fora da tela; o carrossel e o globo também.
- **Mídia:**
  - imagens em AVIF/WebP com `srcset`;
  - vídeos em MP4 H.264 + WebM, com `preload="none"`, poster, sem áudio, de 3 a 8 s;
  - nenhum vídeo maior que 4 MB na página principal.
- **Metas no build de produção (`astro build && astro preview`):**
  - LCP abaixo de 2,5 s em 4G simulado;
  - CLS abaixo de 0,05;
  - JS inicial abaixo de 120 KB gzip (fora o motor de partículas, que é carregado depois).
- **Acessibilidade:**
  - HTML semântico; todo texto comercial em HTML, não só em canvas;
  - foco visível; contraste AA;
  - canvas com `aria-hidden`;
  - carrossel navegável por teclado;
  - `prefers-reduced-motion` respeitado em toda a página.
- **SEO:** `title`, `meta description`, Open Graph (imagem 1200×630 com a figura e a marca), `lang="pt-BR"` e dados estruturados `Organization`.

---

## 11. Imagens, vídeos e o Higgsfield

- Você pode **propor** assets gerados por IA, desde que cada um tenha função na narrativa. Exemplos úteis:
  - imagem Open Graph com a figura e a marca;
  - texturas de luz violeta para o fundo de Soluções;
  - um fundo espacial sutil para o globo do World.
- **Antes de gerar qualquer coisa no Higgsfield (ou em outra ferramenta paga):** apresente a lista (asset, finalidade, onde entra, formato, custo estimado em créditos) e **espere autorização item por item**. Nunca simule que um asset foi gerado.
- **Nunca** gere imagens ou vídeos que imitem as interfaces da Platform ou do World. Demonstrações são sempre capturas reais.
- Enquanto não houver asset aprovado, use luz e gradientes em CSS/canvas (custo zero).

---

## 12. Créditos e licenças

- Página `/creditos` com:
  - Particle Agent (Ahmed Raza, @movin, MIT);
  - Warp Carousel (Louis Studios, MIT);
  - GSAP, Lenis, Astro e, se usado, Three.js;
  - dados geográficos (Natural Earth; IBGE; © colaboradores do OpenStreetMap).
- Os avisos `/*! … */` são preservados nos bundles (configure o minificador para manter comentários legais).

---

## 13. Lacunas e decisões pendentes (pergunte antes da fase correspondente)

| # | Decisão | Necessária antes de |
|---|---|---|
| 1 | Destino da experiência cinematográfica (antiga "CoreMedia") | Fase 3 |
| 2 | Dados das demonstrações da Platform (reais, ilustrativos rotulados ou vazios) | Fase 4 |
| 3 | Autorização para rodar a Platform localmente (`npm install` numa cópia) e capturar telas novas | Fase 4 |
| 4 | Aprovação dos rascunhos de Processo e Sobre | Fase 6 |
| 5 | Formulário: WhatsApp, webhook do CRM ou nenhum; confirmar o número do WhatsApp | Fase 6 |
| 6 | Assets do Higgsfield (lista e custo) | quando propostos |
| 7 | Domínio e hospedagem de produção (o atual é `gapcore.setupx.pro`) | publicação |

---

## 14. Fases de execução (pare ao fim de cada uma)

1. **Fase 1 — Base:** criar `gapcore-v2/app` (Astro + TS strict), tokens, layout base, Lenis + GSAP, `flags.ts` e esqueleto de todas as seções com o conteúdo real da seção 1. Rodar na porta 4321.
2. **Fase 2 — Hero:** copiar o motor de partículas, `capabilities.ts` e `quality.ts`, poster estático, SplitText e CTAs magnéticos. Validar nos 5 tamanhos de tela e com movimento reduzido.
3. **Fase 3 — Soluções:** porte do Warp Carousel (com `CORRECOES.md`), os 4 cards GAPCORE, o painel de texto sincronizado e a ligação com os estados da figura.
4. **Fase 4 — GAPCORE Platform:** palco com pin, câmera e Flip com as telas (quadros de referência ou capturas novas, conforme as Decisões 2 e 3).
5. **Fase 5 — GAPCORE World:** globo ilustrado sob demanda, transição para as telas reais, MotionPath World → CRM e atribuição OSM.
6. **Fase 6 — Projetos, Processo, Sobre, Contato e Universo:** conforme as Decisões 4 e 5; Universo só com autorização para copiar a experiência.
7. **Fase 7 — Polimento:** desempenho (metas da seção 10), acessibilidade, SEO, `/creditos`, 404 com o estado `error`. Entregar um relatório curto: arquivos criados, medições, pendências.

**Ao fim de cada fase,** informe em poucas linhas:
- o que foi feito;
- os arquivos criados ou alterados;
- como testar (URL local);
- as decisões pendentes da próxima fase.

Não avance sem aprovação.
