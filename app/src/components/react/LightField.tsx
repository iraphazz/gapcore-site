import { useEffect, useRef } from 'react';
import { cn } from '../../lib/cn';
import { qualityTier } from '../../engine/gl/tier';
import { registerScene } from '../../engine/gl/gl-budget';
import { cssVarRgb } from '../../engine/gl/color';
import { useScrollTriggerProgress } from './hooks/useScrollTriggerProgress';
import styles from './LightField.module.css';

/**
 * Campo de Luz (Fase 5.5, 6.1): ambiente de fundo em Three.js (engine/gl/light-field-scene.ts), carregado por
 * import() só quando a ilha monta. Decorativo (aria-hidden). Sem WebGL, B3 ou movimento reduzido: o gradiente CSS
 * equivalente (sempre presente por baixo, também no HTML do servidor). Entra no gl-budget como cena nova.
 *
 * Troca de cor/intensidade de fora (ex.: o serviço ativo em Soluções):
 *   window.dispatchEvent(new CustomEvent('gapcore:light-field', { detail: { channel, tint: 'var(--x)', intensity } }))
 */
export const LIGHT_FIELD_EVENT = 'gapcore:light-field';
export interface LightFieldEventDetail {
  channel: string;
  tint?: string;
  intensity?: number;
  /** false: a cena está coberta (ex.: carrossel em tela cheia) e cede a vaga no gl-budget; true: volta. */
  active?: boolean;
}

interface Props {
  /** Nome da cena no orçamento WebGL. */
  id: string;
  /** Cor CSS do campo (aceita var(--token)). */
  tint?: string;
  intensity?: number;
  speed?: number;
  density?: number;
  /** Canal de eventos LIGHT_FIELD_EVENT. */
  channel?: string;
  /** Abre o campo enquanto a seção entra na tela (uProgress). Sem isso, fica aberto. */
  openWithScroll?: boolean;
  priority?: number;
  className?: string;
}

const DUCK = 0.35;

export default function LightField({ id, tint = 'var(--c-violet)', intensity = 0.85, speed = 1, density = 1, channel, openWithScroll = false, priority = 10, className }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const api = useRef<{ setProgress(p: number): void } | null>(null);

  const progress = useScrollTriggerProgress(
    () => {
      const el = wrap.current?.closest('section');
      if (!openWithScroll || !el || qualityTier() === 'static') return null;
      return { trigger: el, start: 'top bottom', end: 'top 15%' };
    },
    [openWithScroll],
    1,
  );
  useEffect(() => progress.on('change', (v) => api.current?.setProgress(v)), [progress]);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    el.style.setProperty('--lf-tint', tint);
    const tier = qualityTier();
    // B3, sem WebGL ou movimento reduzido: só o gradiente CSS (nenhum contexto WebGL é criado).
    if (tier === 'static' || tier === 'B3') {
      el.dataset.mode = 'css';
      return;
    }
    let disposed = false;
    let base = intensity;
    let ducked = false;
    let cleanup = () => {};
    void import('../../engine/gl/light-field-scene').then(({ createLightFieldScene }) => {
      if (disposed) return;
      const scene = createLightFieldScene(
        el,
        tier === 'B2' ? 0.35 : 0.5,
        { intensity: 0, speed, density, progress: progress.get(), tint: cssVarRgb(el, '--lf-tint'), base: cssVarRgb(el, '--lf-bg', [0, 0, 0]) },
        () => el.classList.add(styles.fallbackOn!),
      );
      if (!scene) {
        el.dataset.mode = 'css';
        return;
      }
      el.dataset.mode = 'webgl';
      scene.set({ intensity: base });
      const handle = registerScene({
        id,
        el,
        priority,
        preemptible: true,
        integration: 'nova',
        start: () => scene.start(),
        stop: () => scene.stop(),
        fallback: (on) => el.classList.toggle(styles.fallbackOn!, on),
        duck: (on) => {
          ducked = on;
          scene.set({ intensity: on ? base * DUCK : base });
        },
      });
      api.current = { setProgress: (v) => scene.set({ progress: v }) };
      const onEvent = (e: Event) => {
        const d = (e as CustomEvent<LightFieldEventDetail>).detail;
        if (!d || d.channel !== channel) return;
        if (d.tint) {
          el.style.setProperty('--lf-tint', d.tint);
          scene.set({ tint: cssVarRgb(el, '--lf-tint') });
        }
        if (typeof d.active === 'boolean') handle.setSuppressed(!d.active);
        if (typeof d.intensity === 'number') {
          base = d.intensity;
          scene.set({ intensity: ducked ? base * DUCK : base });
        }
      };
      if (channel) window.addEventListener(LIGHT_FIELD_EVENT, onEvent);
      cleanup = () => {
        if (channel) window.removeEventListener(LIGHT_FIELD_EVENT, onEvent);
        handle.unregister();
        scene.dispose();
        api.current = null;
      };
    });
    // Sem WebGL a cor ainda acompanha o canal (o gradiente CSS usa --lf-tint).
    const onCssEvent = (e: Event) => {
      const d = (e as CustomEvent<LightFieldEventDetail>).detail;
      if (d?.channel === channel && d.tint) el.style.setProperty('--lf-tint', d.tint);
    };
    if (channel) window.addEventListener(LIGHT_FIELD_EVENT, onCssEvent);
    return () => {
      disposed = true;
      if (channel) window.removeEventListener(LIGHT_FIELD_EVENT, onCssEvent);
      cleanup();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div ref={wrap} className={cn(styles.field, className)} style={{ ['--lf-tint' as string]: tint }} aria-hidden="true" data-light-field={id}>
      <div className={styles.fallback} />
      <div className={styles.veil} />
    </div>
  );
}
