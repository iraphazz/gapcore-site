/** Projetos de clientes verificados. Vazio por padrão: nada é inventado. */
export interface Projeto {
  cliente: string;
  titulo: string;
  resumo: string;
  href?: string;
}

export const projetos: Projeto[] = [];
