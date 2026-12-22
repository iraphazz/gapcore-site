import { useEffect, useRef, useState, type ReactNode } from 'react';
import { motion, useTransform } from 'framer-motion';
import { cn } from '../../lib/cn';
import { prefersReducedMotion } from '../../engine/motion/media';
import { useScrollTriggerProgress } from './hooks/useScrollTriggerProgress';
import styles from './PerspectiveStage.module.css';

/**
 * Palco em Perspectiva (Fase 5.5, 6.3): técnica do "Container Scroll Animation" (21st.dev; licença não informada
 * no material de origem; a imagem do demo aponta para ui.aceternity.com, origem provável, não confirmada).
 * Preservado: rotateX 20° → 0, escala 1,05 → 1 (desktop), título 0 → −100 px, perspective 1000 px, sombra em camadas.
 * Adaptado: o progresso vem do ScrollTrigger (useScrollTriggerProgress), porque na Platform o palco está dentro de
 * um pin do GSAP; no celular, no máximo 8° e escala 0,82 → 1 (o palco seguinte espera a tela inteira).
 * O conteúdo (a captura real) chega pelo slot do Astro: HTML do servidor, legível sem JS.
 * Movimento reduzido / sem JS: estado final (reto, escala 1).
 */
interface Props {
  children?: ReactNode;
  /** Título opcional que sobe enquanto a tela endireita. */
  title?: ReactNode;
  /** Seletor do elemento que mede a rolagem (closest a partir do palco). Padrão: o próprio palco. */
  trigger?: string;
  start?: string;
  /** Fim da medida em alturas de tela a partir do início (ex.: a abertura de luz da Platform). */
  endVh?: number;
  endVhMobile?: number;
  /** Fim como texto do ScrollTrigger (quando não há endVh). */
  end?: string;
  /** Parte do progresso em que a tela endireita. */
  range?: [number, number];
  /** Abaixo desta largura de janela o palco fica reto (a Platform não tem pin no celular). */
  flatBelow?: number;
  className?: string;
}

const SHADOW =
  '0 0 #0000004d, 0 9px 20px #0000004a, 0 37px 37px #00000042, 0 84px 50px #00000026, 0 149px 60px #0000000a, 0 233px 65px #00000003';

export default function PerspectiveStage({ children, title, trigger, start = 'top bottom', endVh, endVhMobile, end = 'center center', range = [0, 1], flatBelow = 0, className }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [mobile, setMobile] = useState(false);
  const [flat, setFlat] = useState(false);
  useEffect(() => {
    const check = () => {
      setMobile(window.innerWidth <= 768);
      setFlat(window.innerWidth < flatBelow);
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, [flatBelow]);

  const progress = useScrollTriggerProgress(
    () => {
      const el = ref.current;
      if (!el || window.innerWidth < flatBelow || prefersReducedMotion() || !document.documentElement.classList.contains('motion')) return null;
      const target = trigger ? el.closest(trigger) ?? el : el;
      const len = window.innerWidth <= 768 ? endVhMobile ?? endVh : endVh;
      return { trigger: target, start, end: len !== undefined ? () => `+=${len * window.innerHeight}` : end, invalidateOnRefresh: true };
    },
    [trigger, start, end, endVh, endVhMobile, flat],
    1,
  );

  const rotateX = useTransform(progress, range, mobile ? [8, 0] : [20, 0]);
  const scale = useTransform(progress, range, mobile ? [0.82, 1] : [1.05, 1]);
  const titleY = useTransform(progress, range, [0, -100]);

  return (
    <div ref={ref} className={cn(styles.stage, className)} data-perspective-stage>
      {title && <motion.div className={styles.title} style={{ y: titleY }}>{title}</motion.div>}
      <motion.div className={styles.card} style={{ rotateX, scale, boxShadow: SHADOW }}>
        {children}
      </motion.div>
    </div>
  );
}
