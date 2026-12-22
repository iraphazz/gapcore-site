# Particle Agent: origem, licença e conferência

| Item | Valor |
|---|---|
| Componente | Particle Agent |
| Autor | Ahmed Raza (@movin), mais mascotes em movin.design/agent-mascots |
| Página oficial | https://21st.dev/@movin/components/particle-agent (o link enviado pelo dono, `21st.dev/?preview=…`, abre a mesma página) |
| Licença indicada na página | MIT License |
| Publicado em | 15/12/2026 (data mostrada na página) |
| Conferido em | 16/12/2026: a página às 18h30, sem login; o arquivo oficial às 20h45 |

## Situação atual (16/12/2026, 20h50): comparação concluída

O dono baixou o arquivo oficial do componente no 21st.dev. Ele está guardado sem nenhuma alteração em `original/particle-agent.oficial.tsx` (mesmos bytes recebidos: finais de linha CRLF, crases escapadas, nada reformatado).

**Conclusão: o código oficial e o código recebido antes (`original/particle-agent.tsx`, vindo do "Copy prompt") são idênticos em conteúdo e comportamento.** Há só duas diferenças de formatação:
1. **As crases.** No oficial, as crases dos comentários GLSL dentro da string do shader estão escapadas (`` \` ``), em 5 linhas (10 crases). Com o escape, o arquivo compila normalmente (conferido com esbuild). No arquivo recebido antes, as barras de escape tinham sido removidas durante a cópia do prompt.
2. **Os finais de linha.** O oficial usa CRLF (padrão do Windows); o recebido antes usava LF.

Fora isso, o código e os comentários são iguais linha por linha.

### Correção da conclusão anterior

Na primeira conferência (18h30, abaixo, em "Histórico"), registramos que o arquivo recebido "não compila como está" e que, por isso, "não é byte a byte o arquivo publicado". **A primeira parte estava certa sobre o arquivo recebido, mas a causa era a cópia, não o componente.** O componente oficial não tem erro de sintaxe: as crases estão corretamente escapadas. O defeito surgiu quando o texto passou pelo "Copy prompt" e as barras de escape se perderam.

## Oficial × laboratório

| Parte do laboratório | Resultado da comparação |
|---|---|
| **Cenário A** (`src/original-engine.ts`) | Idêntico ao motor oficial. Diferenças: as 10 crases trocadas por aspas simples (feito antes de termos o oficial, para contornar o defeito da cópia; o efeito é o mesmo do escape) e as linhas de medição marcadas `MEDIÇÃO`. |
| **Versão GAPCORE B** (B1, B2, B3), formas do busto e dos olhos | Cópia literal do oficial |
| **Versão GAPCORE B**, tabela de estados (`PATTERNS`) e poses da cabeça (`POSE`) | Cópia literal do oficial |
| **Versão GAPCORE B**, shader | Mesmas fórmulas do oficial em todos os estados mantidos |

No shader da versão B, das 227 linhas de código, 45 não aparecem idênticas no oficial. As adaptações são:
- **Forma, sem efeito visual:** comentários do fim de linha removidos; variáveis declaradas em duas etapas para caber nos blocos que só rodam com o estado ativo; três nomes trocados para não colidir (`across` → `acrossR`, `band` → `bandR`).
- **Remoções:** braços, mãos, "hug", oclusão e boca dirigida por fala, recursos que a landing não usa.
- **Simplificações equivalentes,** que dão o mesmo resultado do oficial sem os braços e mãos: brilho por densidade (`light *= uDensity`), fusão com a base (`hem`) e tamanho das partículas. A boca ("speaking") ficou só com a forma de onda automática, que é o que o oficial faz quando nenhuma boca é controlada pela página.
- **Otimizações:** estados só calculados quando ativos; simulação das molas parando quando a figura assenta; anéis e olhos criados só quando pedidos; sementes fixas.

**A única alteração visual intencional da versão B é a tonalidade violeta na luz dos estados** (`uTint`, `uTintAmount`, `stateShare`). A borda e a luz-chave da figura continuam brancas. Com o violeta desligado (`tintAmount = 0`), a cor é a mesma do oficial.

## SHA-256

```
f09233359c0a19c92d1103332b426371297e74a748c4cf0db87eba2cf33e6343  original/particle-agent.oficial.tsx   (oficial, 77.078 bytes, CRLF)
b0ddc32ba96f8473d571f5a4089844ca898f7d4eb7ff9765cf3bec9f31f4a0af  original/particle-agent.tsx           (recebido via "Copy prompt", sem escapes, LF)
3be26f231f455ffb245abbbbfd80c04f4b60b4f952eaa49aee19b527784bc2a2  original/demo.tsx
```
O hash do oficial foi calculado no arquivo recebido e conferido de novo no arquivo guardado.

## Uso comercial (MIT)

A licença MIT permite uso comercial, modificação e redistribuição. A condição é manter o aviso de copyright e o texto da licença em todas as cópias ou partes substanciais do código. Como cumprimos:
- `LICENSE-particle-agent.txt` acompanha o código derivado;
- o cabeçalho de `src/gapcore-figure.ts` cita autor, origem e licença;
- o rodapé do laboratório mostra a atribuição;
- no site, o aviso irá junto do JavaScript publicado (comentário preservado no bundle, `/*! … */`) e numa página ou arquivo de créditos.

**O arquivo oficial não traz aviso de copyright nem texto de licença dentro dele.** A licença MIT aparece só na página do 21st.dev, que também não exibe o texto completo nem o nome usado no aviso. Por isso, `LICENSE-particle-agent.txt` (texto MIT padrão, "Copyright (c) 2026 Ahmed Raza (@movin)") continua sendo o registro da licença. Não existe aviso oficial diferente que precise prevalecer.

---

## Histórico: primeira conferência (16/12/2026, 18h30)

Registro mantido como foi escrito na época. A conclusão do item 3 foi corrigida acima.

1. **Demo (`Usage.tsx`):** a página mostra o código da demo sem login. Ele é **idêntico** ao `original/demo.tsx` que recebemos (conferido lado a lado).
2. **Componente (`particle-agent.tsx`):** a página diz que o código-fonte do componente "vem com uma conta gratuita". Não criei conta (criar conta exige autorização do dono), então **o arquivo do componente não pôde ser comparado** com a versão publicada.
3. **O arquivo recebido não compila como está.** Dentro da string do shader (`const VERT = \`…\``) há 5 trechos de comentário GLSL com crases (por exemplo, "(see \`Rig\`)"). A crase encerra a string do JavaScript, e o TypeScript/esbuild acusa erro de sintaxe. A versão que funciona no site com certeza não tem esse defeito, então o texto recebido (vindo do "Copy prompt") **não é byte a byte o arquivo publicado**. O restante é coerente com a descrição da página: WebGL puro, sem biblioteca 3D, os mesmos estados e a cabeça que segue o cursor.
   - Para o laboratório, a cópia de comparação (`src/original-engine.ts`) troca essas 10 crases por aspas simples. Isso não muda nenhum comportamento.
   - ~~Pendente: baixar o arquivo oficial com uma conta gratuita do 21st.dev e comparar com `original/particle-agent.tsx`.~~ **Concluído em 16/12/2026, 20h45** (veja "Situação atual").
