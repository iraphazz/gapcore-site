import { createElement, useEffect, useRef, useState } from 'react';
import { motion, useScroll, useTransform, type MotionValue } from 'framer-motion';
import { cn } from '../../lib/cn';
import { useReducedMotion } from './hooks/useReducedMotion';
import styles from './ConvergeText.module.css';

/**
 * Convergência Tipográfica (Fase 5.5, 6.5), versão React/Framer para seções SEM pin (Processo, Sobre).
 * Técnica do "Text Scroll Animation" (21st.dev, Skiper31; licença não informada no material de origem):
 * CharacterV1 — cada letra deslocada em x e rotateX proporcionais à distância do centro, convergindo com a rolagem
 * entre 0 e 0,5 do progresso; perspective 500 px. Sem o <ReactLenis root> do original: a rolagem é a do Lenis único.
 * Texto: só frases já aprovadas em content/*.ts. O servidor (e o primeiro render) mostra o texto formado; as letras
 * animadas recebem aria-hidden e o texto inteiro fica num span visualmente oculto.
 * Acima de ~40 caracteres, as palavras (não as letras) são as unidades animadas.
 */
interface Props {
  text: string;
  as?: 'h2' | 'h3' | 'p' | 'span';
  id?: string;
  className?: string;
}

const MAX_CHARS = 40;

function Unit({ unit, index, center, progress, px }: { unit: string; index: number; center: number; progress: MotionValue<number>; px: number }) {
  const d = index - center;
  const x = useTransform(progress, [0, 0.5], [d * px, 0]);
  const rotateX = useTransform(progress, [0, 0.5], [d * 50, 0]);
  return (
    <motion.span className={cn(styles.unit, unit === ' ' && styles.space)} style={{ x, rotateX }}>
      {unit === ' ' ? '\u00a0' : unit}
    </motion.span>
  );
}

export default function ConvergeText({ text, as = 'h2', id, className }: Props) {
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const [px, setPx] = useState(0);
  const { scrollYProgress } = useScroll({ target: ref });

  useEffect(() => {
    if (reduced || !ref.current) return;
    // o original: 50 px por posição numa fonte de 60 px → ~0,83 em
    setPx(parseFloat(getComputedStyle(ref.current).fontSize) * 0.83);
  }, [reduced]);

  const words = text.replace(/\s+/g, ' ').length > MAX_CHARS;
  const units = words ? text.split(/(\s+)/).filter(Boolean).map((w) => (/^\s+$/.test(w) ? ' ' : w)) : Array.from(text);
  const center = Math.floor(units.length / 2);
  const animate = !reduced && px > 0;

  const children = animate ? (
    <>
      <span className={styles.srOnly}>{text}</span>
      <span aria-hidden="true" className={styles.track}>
        {units.map((u, i) => (
          <Unit key={i} unit={u} index={i} center={center} progress={scrollYProgress} px={words ? px * 2.2 : px} />
        ))}
      </span>
    </>
  ) : (
    text
  );
  return createElement(as, { ref, id, className: cn(styles.converge, className), 'data-converge': '' }, children);
}
