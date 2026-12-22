/** Espelho em JS das curvas e durações de src/styles/tokens.css (segundos, para o GSAP). */
export const motion = {
  ease: {
    out: 'expo.out',
    inOut: 'power3.inOut',
    soft: 'power2.out',
  },
  duration: {
    fast: 0.16,
    base: 0.3,
    slow: 0.8,
  },
  reveal: {
    distance: 24,
    stagger: 0.08,
    start: 'top 88%',
    /** Desfoque leve de entrada (px), a mesma família de revelação da luz. */
    blur: 6,
  },
  /** Luz de transição (engine/light). */
  light: {
    /** Suavização do ScrollTrigger (o original perseguia o valor; aqui só o scrub). */
    scrub: 0.8,
    /** Opacidade da figura durante a subida da luz. */
    figureDim: 0.45,
  },
  /** Troca de texto da frente ativa em Soluções. */
  swap: {
    out: 0.25,
    in: 0.45,
    distance: 16,
  },
  lenis: {
    lerp: 0.1,
  },
  /** Entrada do título do Hero: ~0,8 s no total. */
  intro: {
    duration: 0.65,
    stagger: 0.03,
  },
  magnetic: {
    strength: 0.3,
    /** O texto do botão anda esta fração a mais que o botão. */
    label: 0.4,
    duration: 0.5,
  },
} as const;
