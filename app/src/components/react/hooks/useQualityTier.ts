import { useEffect, useState } from 'react';
import { qualityTier, type Tier } from '../../../engine/gl/tier';

/** Nível visual (engine/gl/tier.ts: quality.ts + capabilities.ts). No servidor: 'static' (fallback CSS). */
export function useQualityTier(): Tier {
  const [tier, setTier] = useState<Tier>('static');
  useEffect(() => setTier(qualityTier()), []);
  return tier;
}
