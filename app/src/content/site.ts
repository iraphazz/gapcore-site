/** Textos gerais da landing. */

export const site = {
  nome: 'GAPCORE',
  titulo: 'GAPCORE | Tecnologia, automação e presença digital',
  descricao:
    'Empresa de tecnologia e soluções digitais: automação, inteligência artificial e CRM (CoreFlow), marketing e presença digital (CoreMedia), desenvolvimento web e tráfego pago. Criadora da GAPCORE Platform e do GAPCORE World.',
  /** Número do PRODUCT.md do legado. Confirmar com o dono antes de publicar (Decisão 5). */
  whatsapp: {
    numero: '5531980380576',
    confirmado: false,
    mensagemPadrao: 'Olá, GAPCORE! Quero conversar sobre a minha operação.',
  },
} as const;

export function whatsappUrl(mensagem: string = site.whatsapp.mensagemPadrao): string {
  return `https://wa.me/${site.whatsapp.numero}?text=${encodeURIComponent(mensagem)}`;
}

export const hero = {
  selo: 'GAPCORE',
  titulo: 'Tecnologia que trabalha pela sua operação.',
  proposta:
    'Automação, inteligência artificial e presença digital, e os produtos que nós mesmos desenvolvemos para isso.',
  ctaPrincipal: 'Falar com a GAPCORE',
  ctaSecundario: 'Conhecer as soluções',
} as const;

export interface NavItem {
  label: string;
  href: string;
  secao: 'solucoes' | 'platform' | 'world' | 'processo' | 'contato';
}

export const nav: NavItem[] = [
  { label: 'Soluções', href: '#solucoes', secao: 'solucoes' },
  { label: 'Platform', href: '#platform', secao: 'platform' },
  { label: 'World', href: '#world', secao: 'world' },
  { label: 'Como trabalhamos', href: '#processo', secao: 'processo' },
  { label: 'Contato', href: '#contato', secao: 'contato' },
];

export const processo = {
  titulo: 'Como trabalhamos',
  /** Nomes das etapas: texto do dono. */
  etapas: [
    'Entendimento do negócio',
    'Identificação das necessidades',
    'Planejamento da solução',
    'Desenvolvimento e implementação',
    'Acompanhamento e evolução',
  ],
} as const;

// RASCUNHO — aprovar (Decisão 4). Seção desligada em flags.ts até a aprovação.
export const sobre = {
  titulo: 'Sobre a GAPCORE',
  texto:
    'A GAPCORE é uma empresa de tecnologia. Presta serviços de automação, inteligência artificial e CRM (CoreFlow), marketing e presença digital (CoreMedia), desenvolvimento web e tráfego pago, e desenvolve produtos próprios: a GAPCORE Platform e o GAPCORE World.',
} as const;

export const contato = {
  titulo: 'Fale com a GAPCORE',
  texto: 'Conte como funciona a sua operação e o que você quer resolver. A conversa começa pelo WhatsApp.',
  cta: 'Falar com a GAPCORE no WhatsApp',
} as const;

export const universo = {
  convite: 'Quer viver uma experiência mais imersiva?',
  cta: 'Entrar no Universo GAPCORE',
  href: '/experiences/universo/coreflow.html',
} as const;
