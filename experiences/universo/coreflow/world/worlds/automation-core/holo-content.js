// CONTEÚDO DOS PAINÉIS HOLOGRÁFICOS DO AUTOMATION CORE (ordem = da esquerda para a direita na parede)
// Índices e tags da referência aprovada: 02.2 WHATSAPP, 04 AI CORE, 01 CORE HUB, 03 CRM.
// WhatsApp e IA reaproveitam o texto de automation/content.js (a IA só com o título da referência).
// Central e CRM: RASCUNHO para revisão, no mesmo tom — descreve o problema e a abordagem sem
// prometer integrações, números ou funcionalidades ainda não confirmadas.

import { CONTENT } from "../automation/content.js";

export const HOLO_CONTENT = {
    whatsapp: { index: "02.2", ...CONTENT.whatsapp },
    ai: { ...CONTENT.ai, index: "04", tag: "AI CORE", title: "Inteligência Artificial" },
    central: {
        index: "01",
        tag: "CORE HUB",
        title: "Central de Automação",
        problem: "Cada parte do trabalho acontece num lugar diferente — mensagens, formulários, planilhas, agenda — e alguém precisa levar a informação de um para o outro à mão.",
        solution: "Reunimos as automações num ponto central: cada etapa concluída aciona a seguinte, com regras definidas junto com a sua equipe e um registro do que aconteceu em cada uma.",
        benefits: [
            "Processos de ponta a ponta, sem repasses manuais",
            "Uma visão única do que está em andamento",
            "Regras fáceis de ajustar quando o processo muda"
        ]
    },
    crm: {
        index: "03",
        tag: "CRM",
        title: "Gestão de Clientes",
        problem: "Contatos e conversas ficam espalhados entre telefones, planilhas e e-mails, e é difícil saber em que etapa cada cliente está e quem deve dar o próximo passo.",
        solution: "Organizamos o relacionamento com os clientes em etapas claras, com o histórico de cada contato, lembretes de acompanhamento e indicadores simples para a equipe.",
        benefits: [
            "Cada cliente com etapa e responsável definidos",
            "Retornos no momento certo, sem esquecimentos",
            "Indicadores para acompanhar a evolução das etapas"
        ]
    }
};
