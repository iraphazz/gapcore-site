# GAPCORE — Site institucional

Landing page da GAPCORE — tecnologia, automação e presença digital — construída em **Astro + TypeScript**.

- 🤖 **Hero cinematográfico** — robô em vídeo pré-renderizado, sincronizado com o scroll
- ⚙️ **CoreFlow** — automação, inteligência artificial e CRM
- 🎬 **CoreMedia** — experiência audiovisual própria, com motor de frames dedicado
- 🌌 **Universo GAPCORE** — mundo 3D navegável (Three.js)
- 🧩 **GAPCORE Platform** — a plataforma própria, apresentada dentro do site
- ♿ **Performance adaptativa** e `prefers-reduced-motion` respeitado em toda animação

```bash
cd app
npm install
npm run dev       # http://localhost:4321
npm run build
```

## Histórico do planejamento

Notas de arquitetura de quando a estrutura ainda estava vazia (2026-12-16) — mantidas como registro.

```
gapcore-v2/
  index.html              (ainda não existe: só depois da aprovação visual)
  css/sections/           estilos por seção (vazio)
  js/motion/              Lenis, Reveal, SplitText, Flip, MotionPath, Magnetic, Pin (vazio)
  js/sections/            hero, soluções, contato... (vazio)
  engine/frames/          worker de frames (cópia intacta do legado)
  experiences/coremedia/  CoreMedia completa, página própria (cópia intacta)
  experiences/universo/   CoreFlow 3D, futura seção 08 "Universo GAPCORE" (cópia intacta)
  assets/brand/           logo, símbolo, ícones dos planos
  assets/hero-v2/         vídeos do novo robô pré-renderizado (vazio)
  assets/solucoes/        demonstrações dos serviços (vazio)
  docs/                   inventário, preservação, arquitetura, nomenclatura
  ORIGEM.md / ORIGEM_SHA256.txt
```

Decisões aprovadas (2026-12-16):
1. **Preservação:** feita. O legado está em `../legado/gapcore-v1-2026-12-16/`, e `GapCode-main` continua intacto.
2. **Oferta:** continuam os 3 planos comerciais, e os 5 serviços passam a ser organizados dentro deles. "CoreMedia" passa a ser o nome da experiência cinematográfica. Proposta em `docs/04_PROPOSTA_NOMENCLATURA.md`; o `PRODUCT.md` só muda depois da aprovação.
3. **Hero:** robô em vídeo pré-renderizado, com scroll, servido pelo motor de frames. Sem 3D em tempo real.
4. **CoreMedia:** página própria, acessada por uma seção de apresentação. Motor, vídeos e worker intactos.
5. **Sobre, Processo e Projetos:** ficam fora da versão publicada até haver conteúdo real. Nada inventado.
6. **GSAP:** autorizados Flip, SplitText e MotionPath, na mesma versão 3.15.0 e no mesmo CDN.

Servidor de testes: `py hero-lag-testes/serve_hero.py` (porta 5504, raiz em Gapcorev2). **Nunca a porta 5500.**
Endereços: `/gapcore-v2/experiences/coremedia/coremedia.html` e `/gapcore-v2/experiences/universo/coreflow.html`.

## Decisões de 16/12/2026 (18h30)
- Nomenclatura definitiva: **CoreFlow** (automação e IA), **CoreSocial** (redes sociais, conteúdo, branding), **GAPCORE MAX** (solução completa). Desenvolvimento web é vendido avulso, mediante orçamento, e também faz parte do MAX. Tráfego pago (Meta e Google Ads) continua sendo oferecido. **CoreMedia** = experiência cinematográfica; **Universo GAPCORE** = experiência 3D.
- Hero: figura de partículas baseada no **Particle Agent** (Ahmed Raza, @movin, licença MIT). Origem, conferência e licença em `lab/particle-agent/ORIGEM.md` e `LICENSE-particle-agent.txt`.
- Arquitetura recomendada (aguarda confirmação): Astro + TypeScript, com o motor da figura em TS puro, sem React.
- `lab/particle-agent/` é um laboratório isolado, fora da landing. O Hero ainda não foi iniciado.
