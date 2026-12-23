/**
 * GAPCORE World — linguagem obrigatória da seção 2.4 do prompt. Nunca prometer cobertura total.
 *
 * Passos 1 e 2: globo ILUSTRADO da landing (engine/world/globe.ts), nunca apresentado como tela do produto.
 * Passos 3 a 6: capturas REAIS do World (tools/world), com estabelecimentos reais do OpenStreetMap de Florianópolis (SC),
 * buscados uma vez no Overpass em 21/12/2026. O Kanban de destino usa dados ilustrativos: o card que chega nele é
 * "Restaurante (exemplo)", nunca um negócio real.
 */

export type Selo = 'ilustracao' | 'real' | 'ilustrativo';

export interface Camada {
  imagem: string;
  alt: string;
  selo: Selo;
  /** Centro do foco (0–1) e aproximação da "câmera". Sem câmera: a tela inteira. */
  camera?: { x: number; y: number; scale: number };
  /** Enquadramento fixo no celular e no tablet (moldura 10:9). */
  mob: { x: number; y: number; scale: number };
}

export interface Passo {
  id: string;
  titulo: string;
  texto: string;
  camadas: Camada[];
}

/**
 * Posição do globo na captura real "Brasil" (tela de 1440×900): o globo ilustrado se encaixa aqui (match cut).
 * Centro: o centro do mapa (geometry.json de tools/world/capture.py, 572,5 × 516,1 px; 15,15° S, 54,36° O).
 * Raio: medido pelo Brasil da captura (522 × 524 px). O globo do MapLibre em z3,3 é perspectivo e amplia o centro,
 * então o raio do halo (494 px) não serve; o raio ortográfico equivalente para o Brasil é ~786 px.
 */
export const encaixe = { x: 572.5 / 1440, y: 516.1 / 900, r: 786 / 1440, lon: -54.36, lat: -15.15 };

/**
 * O ponto do mapa até a coluna do Kanban, em frações da captura de 1440×900: sai do estabelecimento
 * no mapa (w-detalhe) e pousa no centro do card "Restaurante (exemplo)" (posição impressa por tools/world/capture.py kanban).
 * `curva`: os dois pontos de controle (x: fração do trajeto; y: quanto sobe, em alturas da tela).
 * `mob`: no celular, o enquadramento do mapa em que o ponto parte.
 */
export const voo = {
  de: { x: 572 / 1440, y: 517 / 900 },
  ate: { x: 281 / 1440, y: 405 / 900 },
  curva: [{ x: -0.087, y: 0.208 }, { x: 0.752, y: 0.297 }],
  mob: { x: 0.45, y: 0.55, scale: 1.2 },
};

export const world = {
  titulo: 'GAPCORE World',
  lead: 'Escolha uma região. Encontre os negócios mapeados. Leve-os direto para o seu funil.',
  cidade: 'Florianópolis (SC)',
  passos: [
    {
      id: 'globo',
      titulo: 'O globo',
      texto: 'No produto, um globo interativo: arraste para girar e use a roda do mouse para aproximar. Os países reagem ao passar o mouse e ao clicar.',
      camadas: [],
    },
    {
      id: 'regiao',
      titulo: 'A região',
      texto: 'Aproxime a América do Sul e o Brasil. No Brasil, o mapa já mostra os estados para escolher.',
      camadas: [],
    },
    {
      id: 'estado',
      titulo: 'Estado e município',
      texto: 'Desça por estado e município, com as listas e os contornos da API pública do IBGE. A seleção de estados e municípios existe só para o Brasil.',
      camadas: [
        {
          imagem: 'w-brasil',
          alt: 'GAPCORE World com o globo aproximado no Brasil, os estados contornados e a lista "Escolha o estado"',
          mob: { x: 0.45, y: 0.55, scale: 1.2 },
          selo: 'real',
        },
        {
          imagem: 'w-estado',
          alt: 'Santa Catarina selecionada no GAPCORE World, com a busca "Flori" encontrando Florianópolis na lista de municípios',
          mob: { x: 0.84, y: 0.3, scale: 1.75 },
          selo: 'real',
          camera: { x: 0.72, y: 0.4, scale: 1.3 },
        },
      ],
    },
    {
      id: 'mapa',
      titulo: 'O mapa de ruas',
      texto: 'O município abre num mapa de ruas, com o contorno do IBGE. A primeira busca de uma cidade pode levar alguns instantes; as seguintes usam o cache.',
      camadas: [
        {
          imagem: 'w-cidade',
          alt: 'Florianópolis aberta no mapa de ruas do GAPCORE World, com o contorno do município e a mensagem "Buscando comércios no OpenStreetMap…"',
          mob: { x: 0.36, y: 0.6, scale: 1.6 },
          selo: 'real',
          camera: { x: 0.45, y: 0.55, scale: 1.25 },
        },
      ],
    },
    {
      id: 'estabelecimentos',
      titulo: 'Os estabelecimentos',
      texto: 'Os estabelecimentos mapeados no OpenStreetMap aparecem por categoria, com busca e filtros. A cobertura depende dos dados disponíveis em cada região.',
      camadas: [
        {
          imagem: 'w-comercios',
          alt: 'Estabelecimentos de Florianópolis agrupados no mapa do GAPCORE World, com filtros por categoria e a lista ao lado',
          mob: { x: 0.84, y: 0.42, scale: 1.75 },
          selo: 'real',
          camera: { x: 0.72, y: 0.36, scale: 1.3 },
        },
        {
          imagem: 'w-centro',
          alt: 'Centro de Florianópolis aproximado no GAPCORE World, com os estabelecimentos como pontos coloridos por categoria',
          mob: { x: 0.38, y: 0.6, scale: 1.5 },
          selo: 'real',
          camera: { x: 0.4, y: 0.5, scale: 1.35 },
        },
      ],
    },
    {
      id: 'crm',
      titulo: 'Direto para o CRM',
      texto: 'Abra um estabelecimento e adicione ao CRM: a empresa e a negociação são criadas com origem “GapCore World”, sem duplicar o que já foi adicionado.',
      camadas: [
        {
          imagem: 'w-detalhe',
          alt: 'Card de um restaurante do centro de Florianópolis no GAPCORE World, com endereço, telefone, site e horário do OpenStreetMap e o botão "Adicionar ao CRM"',
          mob: { x: 0.84, y: 0.42, scale: 1.75 },
          selo: 'real',
          camera: { x: 0.74, y: 0.42, scale: 1.4 },
        },
        {
          imagem: 'crm-world-kanban',
          alt: 'Kanban de negociações do CRM com o card "Restaurante (exemplo)" na coluna "Novo lead"',
          mob: { x: 0.16, y: 0.45, scale: 1.75 },
          selo: 'ilustrativo',
          camera: { x: 0.22, y: 0.45, scale: 1.45 },
        },
      ],
    },
  ] satisfies Passo[],
  selos: {
    ilustracao: 'Ilustração',
    real: 'Tela real · dados do OpenStreetMap',
    ilustrativo: 'Dados ilustrativos',
  } satisfies Record<Selo, string>,
  notas: {
    ilustracao: 'Ilustração da landing, desenhada com contornos do Natural Earth e do IBGE. Não é a tela do produto.',
    real: 'Tela real do GAPCORE World. Estabelecimentos reais do OpenStreetMap em Florianópolis (SC); mapa © colaboradores do OpenStreetMap · OpenFreeMap.',
    ilustrativo: 'O Kanban de destino usa dados ilustrativos: negociações, empresas, pessoas e valores são fictícios.',
  } satisfies Record<Selo, string>,
  nota: 'A primeira busca de uma cidade pode levar alguns instantes. As seguintes usam o cache.',
  transparencia:
    'Dados de estabelecimentos: © colaboradores do OpenStreetMap. Detalhamento por estado e município disponível para o Brasil. Módulo em beta.',
  cobertura: 'A cobertura depende dos dados disponíveis em cada região: o World mostra os estabelecimentos mapeados no OpenStreetMap, até 2.500 por cidade.',
} as const;
