import { useEffect, useRef, useState } from 'react';
import { cn } from '../../lib/cn';
import { qualityTier } from '../../engine/gl/tier';
import { registerScene } from '../../engine/gl/gl-budget';
import { detectCapabilities } from '../../engine/device/capabilities';
import { prefersReducedMotion } from '../../engine/motion/media';
import { useScrollTriggerProgress } from './hooks/useScrollTriggerProgress';
import styles from './GlassReveal.module.css';

/**
 * Revelação da Marca em Vidro (Fase 5.5, 6.2). Motor portado em engine/gl/glass-reveal (zanwei/glass-icon-reveal,
 * MIT; ver NOTICE.ts). Parte do preset "dark" com halo e contorno violeta; o tempo da revelação vem da rolagem
 * (0 … endOf(P)), sem loop e sem clique. O canvas ocupa só a área do logo.
 * Movimento reduzido ou sem WebGL2: a máscara CSS do logo, igual ao estado final (o quadro parado do original deformava a
 * ponta do símbolo na borda do vidro).
 */
interface Props {
  /** URL do PNG/SVG da marca (só a forma é usada). */
  logo: string;
  /** Nome acessível. */
  label: string;
  /** Elemento que mede a rolagem (seletor dentro da seção). Padrão: a própria seção. */
  scrollTarget?: string;
  /** Onde a revelação começa (sintaxe do ScrollTrigger). */
  start?: string;
  /** Parte da rolagem (0–1) em que a revelação termina. */
  until?: number;
  className?: string;
}

// Violeta GAPCORE (tokens: --c-violet-light #b880ff, --c-violet #9d4edd) em vez do azul frio fixo do original.
const HALO: [number, number, number] = [0.722, 0.502, 1.0];
const RIM: [number, number, number] = [0.91, 0.86, 1.0];

function canWebGL2(): boolean {
  if (import.meta.env.DEV && new URLSearchParams(location.search).has('nogl')) return false;
  if (!detectCapabilities().webgl) return false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}

export default function GlassReveal({ logo, label, scrollTarget, start = 'top top', until = 0.8, className }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const [fallback, setFallback] = useState(false);
  // Até o primeiro desenho do vidro, a máscara CSS segura o lugar (nunca uma área vazia).
  const [ready, setReady] = useState(false);
  const engineRef = useRef<{ setTime(t: number): void } | null>(null);

  const progress = useScrollTriggerProgress(
    () => {
      const sec = wrap.current?.closest('section');
      if (!sec || prefersReducedMotion()) return null;
      const target = scrollTarget ? sec.querySelector(scrollTarget) ?? sec : sec;
      return { trigger: target, start, end: 'bottom bottom' };
    },
    [scrollTarget, start],
    0,
  );

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    if (prefersReducedMotion() || !canWebGL2()) {
      setFallback(true);
      return;
    }
    const tier = qualityTier();
    const small = detectCapabilities().phone || window.innerWidth < 768;
    const TEX = tier === 'B1' && !small ? 1024 : 512;
    let disposed = false;
    let cleanup = () => {};
    void Promise.all([import('../../engine/gl/glass-reveal/renderer'), import('../../engine/gl/glass-reveal/timeline'), import('../../engine/gl/glass-reveal/sdf')]).then(
      ([{ startGlassEngine }, { LOOKS }, { loadLogo }]) => {
        if (disposed) return;
        const settings = {
          ...LOOKS.dark,
          // sem arco-íris chamativo: dispersão ~0,6 e colorBleed ~0,35 (preset dark: 0,9 e 0,45)
          dispersion: 0.6,
          colorBleed: 0.35,
          tileSize: 300,
        };
        const live = { current: { settings, time: 0, halo: HALO, rim: RIM } };
        const engine = startGlassEngine(el, TEX, live);
        if (!engine) {
          setFallback(true);
          return;
        }
        const handle = registerScene({
          id: 'glass-reveal',
          el,
          priority: 30,
          preemptible: true,
          integration: 'nova',
          start: () => engine.setAllowed(true),
          stop: () => engine.setAllowed(false), // quadro parado
        });
        engineRef.current = {
          setTime: (t) => {
            live.current.time = t;
            engine.invalidate();
          },
        };
        engineRef.current.setTime(Math.min(1, progress.get() / until) * engine.end);
        loadLogo(logo, TEX).then(
          (data) => {
            if (disposed) return;
            engine.setLogo(data);
            setReady(true);
          },
          (err) => {
            console.error(err);
            setFallback(true);
          },
        );
        const off = progress.on('change', (p) => {
          const k = Math.min(1, Math.max(0, p / until));
          engineRef.current?.setTime(k * engine.end);
          // Momento principal do Contato: enquanto o vidro anima, o Campo de Luz reduz a intensidade (gl-budget).
          handle.setBusy(k > 0.001 && k < 0.999);
        });
        cleanup = () => {
          off();
          handle.unregister();
          engine.dispose();
          engineRef.current = null;
        };
      },
    );
    return () => {
      disposed = true;
      cleanup();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [logo]);

  return (
    <div ref={wrap} className={cn(styles.glass, className)} role="img" aria-label={label} data-glass-reveal>
      {/* Máscara CSS do logo: fica por baixo até o WebGL2 desenhar (e é o fallback sem WebGL2). */}
      <span aria-hidden="true" className={cn(styles.mask, (fallback || !ready) && styles.maskOn)} style={{ ['--glass-logo' as string]: `url("${logo}")` }} />
    </div>
  );
}
