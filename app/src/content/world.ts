/**
 * GAPCORE World — linguagem obrigatória da seção 2.4 do prompt. Nunca prometer cobertura total.
 *
 * Passos 1 e 2: globo ILUSTRADO da landing (engine/world/globe.ts), nunca apresentado como tela do produto.
 * Passos 3 a 6: capturas REAIS do World (tools/world), com estabelecimentos reais do OpenStreetMap de Florianópolis (SC),
 * buscados uma vez no Overpass em 21/12/2026. Só "Adicionar ao CRM" e o Kanban de destino usam dados ilustrativos.
 */

export type Selo = 'ilustracao' | 'real' | 'ilustrativo';

export interface Camada {
  imagem: string;
  alt: string;
  selo: Selo;
  /** Centro do foco (0–1) e aproximação da "câmera". Sem câmera: a tela inteira. */
  camera?: { x: number; y: number; scale: number };
}

export interface Passo {
  id: string;
  titulo: string;
  texto: string;
  /** Peso do passo na rolagem (1 = uma tela). */
  peso: number;
  camadas: Camada[];
}

/**
 * Posição do globo na captura real "Brasil" (tela de 1440×900): o globo ilustrado se encaixa aqui (match cut).
 * Centro: o centro do mapa (geometry.json de tools/world/capture.py, 572,5 × 516,1 px; 15,15° S, 54,36° O).
 * Raio: medido pelo Brasil da captura (522 × 524 px). O globo do MapLibre em z3,3 é perspectivo e amplia o centro,
 * então o raio do halo (494 px) não serve; o raio ortográfico equivalente para o Brasil é ~786 px.
 */
export const encaixe = { x: 572.5 / 1440, y: 516.1 / 900, r: 786 / 1440, lon: -54.36, lat: -15.15 };

/** O ponto do mapa até a coluna do Kanban (MotionPath), em coordenadas da tela de 1440×900. */
export const voo = {
  de: { x: 572, y: 517 },
  ate: { x: 250, y: 398 },
  caminho: 'M572 517 C 600 330, 330 250, 250 398',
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
      peso: 1,
      camadas: [],
    },
    {
      id: 'regiao',
      titulo: 'A região',
      texto: 'Aproxime a América do Sul e o Brasil. No Brasil, o mapa já mostra os estados para escolher.',
      peso: 1.25,
      camadas: [],
    },
    {
      id: 'estado',
      titulo: 'Estado e município',
      texto: 'Desça por estado e município, com as listas e os contornos da API pública do IBGE. A seleção de estados e municípios existe só para o Brasil.',
      peso: 1.2,
      camadas: [
        {
          imagem: 'w-brasil',
          alt: 'GAPCORE World com o globo aproximado no Brasil, os estados contornados e a lista "Escolha o estado"',
          selo: 'real',
        },
        {
          imagem: 'w-estado',
          alt: 'Santa Catarina selecionada no GAPCORE World, com a busca "Flori" encontrando Florianópolis na lista de municípios',
          selo: 'real',
          camera: { x: 0.72, y: 0.4, scale: 1.3 },
        },
      ],
    },
    {
      id: 'mapa',
      titulo: 'O mapa de ruas',
      texto: 'O município abre num mapa de ruas, com o contorno do IBGE. A primeira busca de uma cidade pode levar alguns instantes; as seguintes usam o cache.',
      peso: 0.9,
      camadas: [
        {
          imagem: 'w-cidade',
          alt: 'Florianópolis aberta no mapa de ruas do GAPCORE World, com o contorno do município e a mensagem "Buscando comércios no OpenStreetMap…"',
          selo: 'real',
          camera: { x: 0.45, y: 0.55, scale: 1.25 },
        },
      ],
    },
    {
      id: 'estabelecimentos',
      titulo: 'Os estabelecimentos',
      texto: 'Os estabelecimentos mapeados no OpenStreetMap aparecem por categoria, com busca e filtros. A cobertura depende dos dados disponíveis em cada região.',
      peso: 1.3,
      camadas: [
        {
          imagem: 'w-comercios',
          alt: 'Estabelecimentos de Florianópolis agrupados no mapa do GAPCORE World, com filtros por categoria e a lista ao lado',
          selo: 'real',
          camera: { x: 0.72, y: 0.36, scale: 1.3 },
        },
        {
          imagem: 'w-centro',
          alt: 'Centro de Florianópolis aproximado no GAPCORE World, com os estabelecimentos como pontos coloridos por categoria',
          selo: 'real',
          camera: { x: 0.4, y: 0.5, scale: 1.35 },
        },
      ],
    },
    {
      id: 'crm',
      titulo: 'Direto para o CRM',
      texto: 'Abra um estabelecimento e adicione ao CRM: a empresa e a negociação são criadas com origem “GapCore World”, sem duplicar o que já foi adicionado.',
      peso: 2,
      camadas: [
        {
          imagem: 'w-detalhe',
          alt: 'Card de um restaurante do centro de Florianópolis no GAPCORE World, com endereço, telefone, site e horário do OpenStreetMap e o botão "Adicionar ao CRM"',
          selo: 'real',
          camera: { x: 0.74, y: 0.42, scale: 1.4 },
        },
        {
          imagem: 'w-adicionado',
          alt: 'O estabelecimento adicionado ao CRM, com o aviso "foi para o CRM"',
          selo: 'ilustrativo',
        },
        {
          imagem: 'crm-world-kanban',
          alt: 'Kanban de negociações do CRM com o estabelecimento na coluna "Novo lead"',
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
    ilustrativo: 'Adicionar ao CRM e o Kanban de destino usam dados ilustrativos: as outras negociações, pessoas e valores são fictícios.',
  } satisfies Record<Selo, string>,
  nota: 'A primeira busca de uma cidade pode levar alguns instantes. As seguintes usam o cache.',
  transparencia:
    'Dados de estabelecimentos: © colaboradores do OpenStreetMap. Detalhamento por estado e município disponível para o Brasil. Módulo em beta.',
  cobertura: 'A cobertura depende dos dados disponíveis em cada região: o World mostra os estabelecimentos mapeados no OpenStreetMap, até 2.500 por cidade.',
} as const;
