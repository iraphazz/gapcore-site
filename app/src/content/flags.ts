import { projetos } from './projetos';

/**
 * Seções ligadas e desligadas. Desligada = o HTML da seção não é renderizado.
 * Mudanças aqui dependem das decisões pendentes do dono (ver docs/PROMPT_CLAUDE_CODE_LANDING.md, seção 13).
 */
export const flags = {
  hero: true,
  solucoes: true,
  platform: true,
  world: true,
  /** Desligada (Ajuste 5.6): "Demonstrações" repetia Platform e World. Volta quando content/projetos.ts tiver projetos de clientes. */
  projetos: false,
  projetosClientes: projetos.length > 0,
  /** Nomes e frases das etapas: textos do dono. */
  processo: true,
  /** Sem texto aprovado (Decisão 4). */
  sobre: false,
  contato: true,
  /** Fase 5.5: o vidro (GlassReveal) como assinatura do Hero. Desligado: o vidro fica só no Contato. */
  glassHeroSignature: false,
  /** Fase 5.5: estrutura de pin horizontal dos Projetos. Desligada enquanto content/projetos.ts estiver vazio. */
  projetosHorizontal: false,
  /** Só depois de autorização para copiar experiences/universo para public/ (seção 6.9). */
  universo: false,
  /** Experiência cinematográfica em 2K: fora da página até a Decisão 1. */
  experienciaCinematografica: false,
} as const;

export type Flags = typeof flags;
