/** Junta nomes de classe, ignorando valores falsos (substitui o cn() do shadcn dos originais). */
export const cn = (...parts: Array<string | false | null | undefined>): string => parts.filter(Boolean).join(' ');
