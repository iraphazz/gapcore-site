# GAPCORE: site institucional

Landing page da GAPCORE, feita em **Astro + TypeScript**, com GSAP, Lenis, React (ilhas), Framer Motion e Three.js.

## Rodar

```bash
cd app
npm ci
npm run dev      # http://localhost:4321 (nunca use a porta 5500)
npm run build    # checagem de tipos + versão final em app/dist
```

## O que há na página

- **Hero:** figura de partículas e luz violeta
- **Soluções:** CoreFlow, CoreMedia, Desenvolvimento Web e Tráfego Pago, num carrossel em tela cheia
- **GAPCORE Platform:** gravações reais do produto, com dados ilustrativos
- **GAPCORE World:** globo com uma onda de luz atrás, títulos em 3D com movimento (fonte Unbounded) e telas reais com dados do OpenStreetMap
- **Recursos da Platform:** quatro cartas que sobem curvadas e pousam numa grade, módulos e segurança
- **Como trabalhamos:** cinco etapas ligadas por um fio de luz
- **Contato:** a luz sobe, o símbolo se forma em vidro e a chamada leva ao WhatsApp
- `/experiences/coremedia/`: experiência CoreMedia em página própria

Seções prontas, mas desligadas em `app/src/content/flags.ts`: Projetos (volta quando houver projetos de clientes),
Sobre e Universo. Textos e número do WhatsApp: `app/src/content/site.ts`.

## Pastas

| Pasta | Conteúdo |
|---|---|
| `app/` | o site |
| `app/docs/CAMADA_VISUAL.md` | decisões técnicas, licenças e testes de cada etapa |
| `app/tools/` | gravação das telas, geração do globo e contorno vetorial do símbolo |
| `docs/` | planejamento e prompts de cada etapa |
| `experiences/` | cópias originais das experiências CoreMedia e Universo |
| `lab/`, `referencias/` | estudos e materiais de referência |

As capturas de teste ficam só no computador local. Licenças de terceiros: `app/public/licenses/` e a página `/creditos`.
