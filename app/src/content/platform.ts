/** GAPCORE Platform — somente o que existe no código (seção 2 do prompt). */

export type Status = 'disponivel' | 'beta' | 'em-breve';

export const statusLabel: Record<Status, string> = {
  disponivel: 'Disponível',
  beta: 'Beta',
  'em-breve': 'Em breve',
};

export const platform = {
  titulo: 'GAPCORE Platform',
  lead: 'O produto da GAPCORE para gestão comercial: CRM, equipe e módulos por papel, desenvolvido por nós.',
  /**
   * Os passos do palco da Platform. Capturas reais do frontend da Platform rodando localmente
   * (tools/platform), com dados ilustrativos (Decisão 2 = b). `camera`: centro do foco (0–1) e aproximação.
   */
  telas: [
    {
      id: 'dashboard',
      titulo: 'Painel inicial',
      texto: 'Os números da operação vêm direto da API, e cada pessoa vê os módulos liberados para o seu papel.',
      imagem: 'home',
      alt: 'Painel inicial da GAPCORE Platform no tema escuro, com pipeline aberto, conversão, módulos, meta da equipe e agenda do dia',
      camera: { x: 0.36, y: 0.42, scale: 1.45 },
    },
    {
      id: 'negociacoes',
      titulo: 'Negociações em Kanban',
      texto: 'Arraste negociações entre etapas, com várias pipelines e etapas configuráveis. Ganhe, perca ou reabra.',
      imagem: 'crm-negociacoes',
      video: 'kanban',
      alt: 'Quadro Kanban de negociações do CRM, com um card sendo arrastado de "Contato feito" para "Proposta enviada"',
      camera: { x: 0.56, y: 0.56, scale: 1.12 },
    },
    {
      id: 'empresas',
      titulo: 'Contatos e Empresas',
      texto: 'Contatos e empresas ligados às negociações. O perfil da empresa pode ser preenchido automaticamente pela Receita Federal a partir do CNPJ.',
      imagem: 'crm-empresas',
      alt: 'Lista de empresas do CRM com cidade, telefone e negociações em andamento',
      camera: { x: 0.42, y: 0.5, scale: 1.3 },
    },
    {
      id: 'relatorios',
      titulo: 'Relatórios e metas',
      texto: 'Vendido, conversão, ticket médio e tempo até vender, com a meta da equipe e de cada vendedor.',
      imagem: 'crm-relatorios',
      alt: 'Relatórios do CRM com indicadores de vendas e o quadro de meta e realizado por vendedor',
      camera: { x: 0.5, y: 0.44, scale: 1.35 },
    },
    {
      id: 'integracoes',
      titulo: 'Integrações e WhatsApp',
      texto: 'WhatsApp por QR code, pela API oficial da Meta ou por API própria. Leads por link ou formulário, avisos para outros sistemas e importação por CSV ou planilha.',
      imagem: 'crm-integracoes',
      alt: 'Central de integrações do CRM com WhatsApp, formulário do site, planilha, aviso para outro sistema e Receita Federal',
      camera: { x: 0.4, y: 0.44, scale: 1.35 },
    },
    {
      id: 'ia',
      titulo: 'Assistente de IA',
      texto: 'IA que resume conversas e sugere respostas e atualizações. Você decide o que aplicar. Fica desligada até um administrador ativar.',
      imagem: 'crm-ia-respostas',
      alt: 'Conversa de WhatsApp no CRM com o Assistente GapCore sugerindo três respostas para o vendedor editar',
      camera: { x: 0.7, y: 0.7, scale: 1.6 },
    },
  ],
  /** Aviso obrigatório em toda demonstração (regra 8 e Decisão 2). */
  dadosIlustrativos: 'Dados ilustrativos',
  notaCapturas: 'Telas reais da GAPCORE Platform. Nomes, empresas, telefones e valores são ilustrativos.',
  recursos: [
    {
      titulo: 'Automações “Quando… então…”',
      texto: 'Quando a negociação entra numa etapa, é criada, fica parada ou é ganha ou perdida: crie uma tarefa, envie um WhatsApp, passe para alguém ou notifique.',
    },
    {
      titulo: 'Conversas no CRM',
      texto: 'Inbox e chat no contato ou na negociação, com WhatsApp e e-mail, e integração com o Google Agenda.',
    },
    {
      titulo: 'Propostas e tarefas',
      texto: 'Produtos e itens na negociação, propostas com envio e página pública, tarefas e lembretes.',
    },
    {
      titulo: 'Equipe e papéis',
      texto: 'Convites por e-mail, papéis de admin, gestor e vendedor, e módulos liberados por papel.',
    },
  ],
  modulos: [
    { nome: 'CRM', status: 'disponivel' as Status },
    { nome: 'World', status: 'beta' as Status },
    { nome: 'Marketing', status: 'em-breve' as Status },
    { nome: 'Social', status: 'em-breve' as Status },
  ],
  seguranca:
    'Senhas com Argon2id, sessões no servidor em cookie HttpOnly, proteção CSRF, limite contra força bruta no login e cabeçalhos de segurança com CSP.',
} as const;
