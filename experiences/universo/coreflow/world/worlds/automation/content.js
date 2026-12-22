// CONTEÚDO DOS MÓDULOS DO AUTOMATION — dados do painel (hud/module-panel.js)
// Texto em português; rótulos curtos (tag) em inglês, na linguagem do HUD.
// RASCUNHO para revisão: descreve o problema e a abordagem sem prometer integrações,
// números ou funcionalidades ainda não confirmadas.
// Um módulo sem entrada aqui não ganha ponto de seleção nem aba.

export const CONTENT = {
    workflow: {
        tag: "WORKFLOW",
        title: "Automação de processos",
        problem: "Tarefas repetitivas — copiar dados entre planilhas, enviar avisos, aprovar pedidos — consomem horas da equipe e abrem espaço para erros e atrasos.",
        solution: "Mapeamos o processo junto com a sua equipe e transformamos as etapas manuais em fluxos automáticos, com regras claras e revisão humana onde ela faz diferença.",
        benefits: [
            "Menos retrabalho e menos erros de digitação",
            "Equipe livre para o que exige julgamento",
            "Processos padronizados e fáceis de acompanhar"
        ]
    },
    whatsapp: {
        tag: "WHATSAPP",
        title: "Atendimento no WhatsApp",
        problem: "Mensagens chegam a qualquer hora, as mesmas perguntas se repetem e o cliente espera resposta enquanto a equipe está ocupada com outras demandas.",
        solution: "Fluxos de atendimento que respondem às dúvidas frequentes, organizam as solicitações e passam a conversa para uma pessoa quando o assunto pede atenção humana.",
        benefits: [
            "Respostas rápidas também fora do horário comercial",
            "Conversas organizadas, sem mensagens esquecidas",
            "Equipe concentrada nos casos que pedem atenção"
        ]
    },
    scheduling: {
        tag: "SCHEDULING",
        title: "Agendamentos automáticos",
        problem: "Marcar, remarcar e confirmar horários por telefone ou mensagem toma tempo da equipe — e faltas sem aviso deixam buracos na agenda.",
        solution: "Um fluxo que apresenta os horários disponíveis, registra o agendamento e envia confirmações e lembretes, reduzindo a troca manual de mensagens.",
        benefits: [
            "Agenda organizada, sem idas e vindas",
            "Lembretes que ajudam a reduzir faltas",
            "Menos tempo da equipe ao telefone"
        ]
    },
    ai: {
        tag: "AI CORE",
        title: "Inteligência artificial aplicada",
        problem: "Informações importantes ficam espalhadas em mensagens, documentos e formulários, e analisá-las manualmente é lento e inconsistente.",
        solution: "Aplicamos IA a tarefas específicas do seu negócio — como classificar solicitações, resumir conversas e sugerir respostas —, com supervisão humana e limites bem definidos.",
        benefits: [
            "Triagem mais rápida das demandas",
            "Respostas mais consistentes",
            "Decisões apoiadas por informação organizada"
        ]
    }
};
