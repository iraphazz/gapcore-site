/** As quatro frentes de serviço (nomes exatos — seção 1 do prompt). */

export type Detalhe = 'wave' | 'ring' | 'cross' | 'slider';
export type EstadoFigura = 'analyse' | 'streaming' | 'review' | 'research';

export interface Servico {
  id: 'coreflow' | 'coremedia' | 'web' | 'trafego';
  indice: string;
  nome: string;
  linhaCurta: string;
  inclui: string[];
  /** Rótulo curto do rodapé do card. */
  condicao: string;
  /** Texto completo da condição comercial, no painel HTML. */
  condicaoTexto: string;
  detalhe: Detalhe;
  estadoFigura: EstadoFigura;
  /** Variável CSS do acento da frente. */
  acento: string;
  /** Tom do Campo de Luz da seção (Fase 5.5): só variações do violeta da marca, nunca cores novas. */
  tom: string;
  /** Link para uma experiência própria da frente (CoreMedia: a experiência cinematográfica, decisão 1 = a). */
  experiencia?: { texto: string; href: string };
}

export const servicos: Servico[] = [
  {
    id: 'coreflow',
    indice: '01',
    nome: 'CoreFlow',
    linhaCurta: 'Automação, Inteligência Artificial e CRM',
    inclui: [
      'Automação de processos',
      'Atendimento automatizado pelo WhatsApp',
      'Gestão e automação de agendas',
      'Integração de IA',
      'Fluxos automatizados',
      'Integração entre ferramentas e sistemas',
      'CRM e gestão comercial',
      'Contatos e empresas',
      'Negociações e funis de vendas',
    ],
    condicao: 'Serviço principal',
    condicaoTexto: 'Serviço principal.',
    detalhe: 'wave',
    estadoFigura: 'analyse',
    acento: 'var(--c-acc-coreflow)',
    tom: 'var(--c-violet)', // violeta
  },
  {
    id: 'coremedia',
    indice: '02',
    nome: 'CoreMedia',
    linhaCurta: 'Marketing e presença digital',
    inclui: [
      'Gestão de redes sociais',
      'Planejamento de conteúdo',
      'Criação e produção de posts e conteúdo',
      'Branding e identidade de marca',
      'Posicionamento digital',
    ],
    condicao: 'Serviço principal',
    condicaoTexto: 'Serviço principal.',
    detalhe: 'ring',
    estadoFigura: 'streaming',
    acento: 'var(--c-acc-coremedia)',
    tom: 'var(--c-violet-light)', // violeta frio
    experiencia: { texto: 'Ver experiência', href: '/experiences/coremedia/coremedia.html' },
  },
  {
    id: 'web',
    indice: '03',
    nome: 'Desenvolvimento Web',
    linhaCurta: 'Sites e soluções web sob medida',
    inclui: ['Sites profissionais', 'Landing pages', 'Soluções web personalizadas'],
    condicao: 'Sob orçamento personalizado',
    condicaoTexto: 'Contratação separada, mediante orçamento personalizado.',
    detalhe: 'cross',
    estadoFigura: 'review',
    acento: 'var(--c-acc-web)',
    tom: 'var(--c-violet-white)', // violeta e branco
  },
  {
    id: 'trafego',
    indice: '04',
    nome: 'Tráfego Pago',
    linhaCurta: 'Meta Ads e Google Ads',
    inclui: ['Meta Ads', 'Google Ads', 'Estratégias de aquisição', 'Otimização de campanhas'],
    condicao: 'Serviço adicional',
    condicaoTexto: 'Serviço adicional ou contratação específica. Não está incluído automaticamente nas outras frentes.',
    detalhe: 'slider',
    estadoFigura: 'research',
    acento: 'var(--c-acc-trafego)',
    tom: 'var(--c-violet-deep)', // violeta profundo
  },
];

export const solucoes = {
  titulo: 'Soluções',
  lead: 'Quatro frentes de serviço. Cada uma pode ser contratada conforme a necessidade da sua operação.',
  ligacaoPlatform: {
    texto: 'Como o CoreFlow usa a GAPCORE Platform',
    frase: 'No CoreFlow, a gestão comercial pode rodar no CRM da GAPCORE Platform, desenvolvido pela própria GAPCORE.',
    href: '#platform',
  },
} as const;
