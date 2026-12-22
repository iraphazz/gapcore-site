import { detectCapabilities } from '../device/capabilities';
import { initialQuality } from '../particles/quality';
import { prefersReducedMotion } from '../motion/media';

/**
 * Nível visual das cenas novas (Fase 5.5), lido do mesmo sistema da figura (quality.ts + capabilities.ts):
 *  - 'B1' / 'B2': WebGL (B2 com resolução interna menor);
 *  - 'B3': aparelho fraco: shaders de ambiente viram gradiente CSS;
 *  - 'static': sem WebGL, movimento reduzido ou renderização por software em tela grande: tudo estático.
 * Só em desenvolvimento: ?nogl força 'static' (teste do fallback) e ?figura=B1|B2|B3|static força o nível.
 */
export type Tier = 'B1' | 'B2' | 'B3' | 'static';

let cached: Tier | null = null;

export function qualityTier(): Tier {
  if (cached) return cached;
  if (import.meta.env.DEV) {
    const q = new URLSearchParams(location.search);
    if (q.has('nogl')) return (cached = 'static');
    const f = q.get('figura');
    if (f === 'B1' || f === 'B2' || f === 'B3' || f === 'static') return (cached = f);
  }
  if (prefersReducedMotion()) return (cached = 'static');
  const c = detectCapabilities();
  if (!c.webgl) return (cached = 'static');
  const choice = initialQuality(c);
  cached = choice === 'static' ? 'static' : choice.level;
  return cached;
}

/** WebGL2 disponível (o Glass Reveal exige WebGL2). */
export function hasWebGL2(): boolean {
  if (qualityTier() === 'static') return false;
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}
