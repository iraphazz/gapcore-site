# GAPCORE v2 — Arquitetura proposta da nova landing (planejamento, sem implementação)

## 1. Posicionamento
Empresa de tecnologia premium (preto, violeta e branco; robô e 3D na identidade). Em poucos segundos o visitante precisa entender o que a GAPCORE é, que problema resolve, o que oferece, como ajuda e como falar com ela. O CTA principal continua sendo o WhatsApp (`wa.me/5531980380576`).

**Decisão pendente:** o `PRODUCT.md` organiza a oferta em 3 planos (CoreFlow, CoreMedia, MAX). A nova direção lista 5 serviços, e "CoreMedia" passa a ser o nome de uma experiência cinematográfica, não de um plano de redes sociais. É preciso definir se os planos continuam e como os 5 serviços se ligam a eles.

## 2. Seções

| # | Seção | Função comercial | Composição visual | Efeitos (dos 10) |
|---|---|---|---|---|
| 01 | Hero | Responder "o que é a GAPCORE" sem rolar: título, proposta de valor, descrição, CTA "Conhecer soluções" e WhatsApp | Robô 3D integrado (Three.js leve ou vídeo pelo worker), luz violeta, layout assimétrico | Split Text (título), Magnetic Button (CTA), Parallax (camadas), Reveal |
| 02 | Soluções (5) | Para cada serviço: nome, explicação, problema, entrega, benefícios e uma demonstração visual quando aplicável | Uma composição própria por serviço (sem cards genéricos), em painel fixo com troca | Scroll Pin + Flip (troca de serviço), Morph (ícones/forma), Hover |
| 03 | CoreMedia | Experiência de imersão; a apresentação comercial será planejada à parte | Porta com o quadro 0 que leva à experiência intacta | Nenhum dentro da experiência; no máximo Reveal na porta |
| 04 | Projetos e demonstrações | Mostrar trabalhos reais. **Sem conteúdo inventado:** fica vazio ou oculto até haver material | Galeria assimétrica | Flip (filtro/expansão), Hover |
| 05 | Como trabalhamos | Os 5 passos do processo | Uma linha que percorre as etapas | Motion Path, Scroll Pin, Reveal |
| 06 | Sobre | Posicionamento, filosofia, diferenciais (feito sob medida, gente onde importa) | Tipografia grande com vidro/material | Split Text, Parallax |
| 07 | Contato | CTA forte e canais | Bloco de alto contraste | Magnetic Button, Reveal |
| 08 | Universo GAPCORE | Convite opcional: "Quer viver uma experiência mais imersiva?" | Botão para a cópia do CoreFlow | Hover, Magnetic |

O Smooth Scroll (Lenis) é global e cobre a página inteira.

## 3. Organização de arquivos proposta
```
Gapcorev2/gapcore-v2/
  index.html                 landing nova
  css/  tokens.css (do DESIGN.md) · base.css · sections/*.css
  js/
    main.js                  boot, detecção de capacidade, níveis de efeito
    motion/                  lenis.js, reveal.js, split.js, magnetic.js, flip.js, pin.js, path.js
    sections/                hero.js, solucoes.js, processo.js ...
    three/                   robo-hero.js (carregado sob demanda)
  engine/frames/hero-frames.worker.js   (cópia sem edição)
  experiences/coremedia/    (cópia integral)
  experiences/universo/     (cópia do CoreFlow)
  assets/  brand/ · hero-v2/ · solucoes/ · coremedia/ (cópia)
  docs/
```
Sem build, como hoje: módulos ES e CDN com versões fixas. Se o projeto crescer, um bundler pode ser avaliado depois.

## 4. Tecnologias reaproveitáveis
- GSAP 3.15 + ScrollTrigger e Lenis 1.3.26 (já fixados). Flip, SplitText e MotionPath são plugins oficiais do GSAP e gratuitos desde a versão 3.13, o que cobre 8 dos 10 efeitos sem biblioteca nova. **A instalação fica para depois da aprovação.**
- Three.js 0.170.0 (a mesma versão do CoreFlow) para o robô 3D, carregado por import dinâmico só depois da primeira pintura.
- O worker de frames, se alguma seção usar vídeo controlado pelo scroll.
- O sistema de qualidade do CoreFlow (`core/quality.js`, `governor.js`) como modelo para os níveis de efeito da v2.

## 5. Responsividade e performance
- Três níveis de efeito, decididos no boot:
  - **completo**: GPU, memória ≥ 8 GB e tela larga;
  - **reduzido**: sem 3D em tempo real (o robô vira vídeo ou imagem), parallax leve;
  - **estático**: com movimento reduzido, sem WebGL ou em aparelho fraco.
- Pontos de quebra: ≥1440 / 1024 / 768 / <768. No celular, Pin e Motion Path viram sequência vertical simples.
- Carregamento progressivo: primeira dobra com HTML/CSS e poster; Three.js e vídeos depois do `load` e por proximidade (IntersectionObserver).
- Orçamento de memória: o robô 3D e o worker nunca ficam ativos ao mesmo tempo (o 3D pausa e descarta texturas fora da tela). A CoreMedia continua numa página própria, com o próprio orçamento de 256 MB.
- Sem tela de carregamento (regra que continua valendo).

## 6. Riscos e conflitos técnicos
1. **Embutir a CoreMedia na landing.** Ela trava a página inteira (`lenis.stop`, `overflow:hidden`, `scrollRestoration`), usa um pin com muitas telas de altura e baixa cerca de 25 MB na transição. Dentro de uma landing longa, isso entra em conflito com os outros ScrollTriggers e com a rolagem por âncoras. **Recomendação:** manter a experiência como página própria na primeira versão.
2. **Um worker por página.** O `gcHero` é global e espera uma única lista de vídeos. Hero em vídeo e CoreMedia na mesma página exigiriam mudar o worker, o que está proibido agora.
3. **WebGL + WebCodecs + 256 MB de cache** ao mesmo tempo podem estourar a memória de GPU em notebooks. Por isso o orçamento de memória do item 5.
4. **Vários pins e Lenis**: é preciso uma única instância do Lenis e `ScrollTrigger.refresh()` coordenado depois de fontes e imagens. Vários pins seguidos exigem ordem de criação correta.
5. **Caminhos relativos**: o worker, os assets e o import map do Three dependem da raiz. Copiar para `experiences/` exige conferir todos os caminhos (o prefetch do CoreFlow precisa usar a URL idêntica à do import map).
6. **Conteúdo**: o portfólio e os textos das seções Sobre e Processo não existem. Pelo princípio de não inventar, essas seções ficam ocultas ou mínimas até haver material.
7. **Regra de "sem efeitos na CoreMedia"**: os 10 efeitos ficam fora dela.
8. **Dependência de CDN**: cdnjs e jsdelivr fora do ar derrubam as animações. O fallback estático precisa estar previsto, como o site atual já faz.
9. **SEO e acessibilidade**: textos comerciais devem estar no HTML, não só em canvas ou 3D. Respeitar `prefers-reduced-motion`.
10. **Publicação**: hoje `site.html` vira `index.html` no repositório. É preciso definir quando a v2 substitui o v1 em produção (`gapcore.setupx.pro`).

## 7. Decisões para aprovar antes da implementação
- [ ] Executar a estratégia de preservação (cópia, manifesto, pasta `gapcore-v2/`).
- [ ] 3 planos versus 5 serviços (seção 1).
- [ ] Robô do Hero: 3D em tempo real ou vídeo pré-renderizado.
- [ ] CoreMedia como página própria (recomendado) ou embutida na landing.
- [ ] Textos reais para Sobre, Processo e Projetos.
- [ ] Liberar o uso dos plugins GSAP Flip, SplitText e MotionPath.
