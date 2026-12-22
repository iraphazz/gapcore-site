import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { motion } from './tokens';

gsap.registerPlugin(ScrollTrigger, SplitText);

/**
 * Text Blur In (Ajuste 5.5.2): cada palavra entra com opacity 0 → 1 e blur 10px → 0, em 0,8 s, com 0,04 s entre
 * palavras. Técnica do componente "Text Blur In" do 21st.dev (autor e licença não informados no material de origem),
 * refeita com GSAP + SplitText para os textos .astro, sem React.
 *
 * No HTML:
 *   data-text-blur            anima por tempo quando o texto entra na tela, uma vez.
 *   data-text-blur="entrada"  segue a rolagem enquanto a seção sobe até o topo (títulos de Platform e World, antes de
 *                             o pin da seção começar): termina antes do pin, então não disputa com a timeline dela.
 *   data-text-blur="cena"     não é iniciado aqui: a timeline da própria seção chama createTextBlur() (Hero, Soluções).
 *
 * Diferenças do original: anima ao entrar na tela (não ao carregar); texto longo anima por linha e bloco com link ou
 * <strong> anima inteiro; o total fica em ~1,2 s; no fim o texto volta a ser o HTML original. A quebra de linha é
 * medida antes de dividir e fixada: é a mesma antes, durante e depois. Leitores de tela leem uma
 * cópia com a frase inteira enquanto o texto está dividido.
 */
export interface TextBlur {
  /** Quantas unidades (palavras, linhas ou 1 bloco) desfocam. */
  readonly units: number;
  /** O elemento anima inteiro (tem link, <strong> etc.), sem divisão. */
  readonly whole: boolean;
  /** Duração total em segundos (modo por tempo). */
  readonly seconds: number;
  /** 0 = escondido, 1 = pronto. */
  setProgress(p: number): void;
  /** Desfaz a divisão e limpa os estilos. */
  revert(): void;
}

const DURATION = 0.8;
const STAGGER = 0.04;
const MAX_TOTAL = 1.2;
const LONG_WORDS = 25;
const MAX_BLURRING = 40;
const ease = gsap.parseEase('sine.inOut');
const blurPx = () => (matchMedia('(max-width: 767px)').matches ? 6 : 10);

/** Texto direto do elemento num <span aria-hidden> + a cópia para leitores de tela. Devolve como desfazer. */
function wrapText(el: HTMLElement) {
  const nodes = Array.from(el.childNodes).filter((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim());
  const wrap = document.createElement('span');
  wrap.setAttribute('aria-hidden', 'true');
  const sr = document.createElement('span');
  sr.className = 'visually-hidden';
  sr.textContent = nodes.map((n) => n.textContent).join(' ').replace(/\s+/g, ' ').trim();
  nodes[0]!.before(sr, wrap);
  wrap.append(...nodes);
  return {
    wrap,
    unwrap() {
      wrap.replaceWith(...Array.from(wrap.childNodes));
      sr.remove();
      el.normalize();
    },
  };
}

/** Índices das palavras que começam uma linha nova no texto ainda inteiro. */
function lineStarts(root: HTMLElement): { words: number; starts: number[] } {
  const starts: number[] = [];
  const range = document.createRange();
  let words = 0;
  let last: number | null = null;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    for (const m of node.data.matchAll(/\S+/g)) {
      range.setStart(node, m.index);
      range.setEnd(node, m.index + m[0].length);
      const { top, height } = range.getBoundingClientRect();
      if (last !== null && Math.abs(top - last) > height / 2) starts.push(words);
      last = top;
      words++;
    }
  }
  return { words, starts };
}

/** `blur: false`: só opacidade (limite de palavras desfocando ao mesmo tempo). */
export function createTextBlur(el: HTMLElement, { blur = true }: { blur?: boolean } = {}): TextBlur {
  const extras = Array.from(el.children) as HTMLElement[];
  // Só o selo (Badge) pode acompanhar o texto dividido; links, <strong> etc. animam com o bloco inteiro.
  const whole = extras.some((c) => !c.classList.contains('badge')) || !el.textContent?.trim();
  const long = el.textContent!.trim().split(/\s+/).length > LONG_WORDS;
  let targets: HTMLElement[] = [el];
  let undo = () => {};
  const build = () => {
    if (whole) return;
    const { wrap, unwrap } = wrapText(el);
    const { words, starts } = lineStarts(wrap);
    if (long) wrap.style.display = 'block';
    const split = SplitText.create(wrap, { type: long ? 'lines' : 'words', aria: 'none' });
    if (!long) {
      split.words.forEach((w) => ((w as HTMLElement).style.display = 'inline'));
      // O navegador não aplica text-wrap (balance/pretty) do mesmo jeito ao texto dividido: as quebras medidas antes
      // são fixadas com <br>, e nenhuma linha muda durante a animação.
      if (split.words.length === words) {
        wrap.style.whiteSpace = 'nowrap';
        starts.forEach((i) => split.words[i]!.before(document.createElement('br')));
      }
    }
    targets = [...((long ? split.lines : split.words) as HTMLElement[]), ...extras]; // o selo entra no fim
    undo = () => {
      wrap.querySelectorAll('br').forEach((br) => br.remove());
      split.revert();
      unwrap();
    };
  };
  build();

  const radius = blur ? blurPx() : 0;
  let last = 1;
  const timing = () => {
    const n = targets.length;
    const stagger = n > 1 ? Math.min(STAGGER, (MAX_TOTAL - DURATION) / (n - 1)) : 0;
    return { stagger, seconds: DURATION + (n - 1) * stagger };
  };
  const clear = (t: HTMLElement) => {
    t.style.opacity = '';
    t.style.filter = '';
    t.style.willChange = '';
  };
  const setProgress = (p: number) => {
    last = p;
    const { stagger, seconds } = timing();
    targets.forEach((t, i) => {
      const k = gsap.utils.clamp(0, 1, (p * seconds - i * stagger) / DURATION);
      // pronta (ou com p = 1, sem erro de arredondamento): nenhum estilo sobra na palavra
      if (p >= 1 || k >= 1) return clear(t);
      const v = ease(k);
      t.style.opacity = v.toFixed(3);
      t.style.filter = radius && k > 0 ? `blur(${((1 - v) * radius).toFixed(2)}px)` : '';
      t.style.willChange = k > 0 ? 'opacity, filter' : '';
    });
  };
  // Outra largura, outras quebras de linha: divide de novo no mesmo ponto da animação.
  let width = window.innerWidth;
  const onResize = () => {
    if (whole || window.innerWidth === width) return;
    width = window.innerWidth;
    targets.forEach(clear);
    undo();
    build();
    setProgress(last);
  };
  window.addEventListener('resize', onResize);
  return {
    units: targets.length,
    whole,
    seconds: timing().seconds,
    setProgress,
    revert() {
      window.removeEventListener('resize', onResize);
      targets.forEach(clear);
      undo();
    },
  };
}

/**
 * Alvo de tween que escreve direto no texto. Um setter, e não onUpdate: num ScrollTrigger.refresh() no meio da página o
 * GSAP leva a timeline à posição nova com os callbacks suprimidos, e as palavras ficariam no estado antigo (sumidas).
 */
function progressTarget(tb: TextBlur) {
  let p = 0;
  return {
    get p() {
      return p;
    },
    set p(v: number) {
      p = v;
      tb.setProgress(v);
    },
  };
}

/** Põe o texto numa timeline com scrub: progresso 0 → 1 em `duration`, a partir de `at`. Devolve a limpeza. */
export function blurInTimeline(tl: gsap.core.Timeline, el: HTMLElement | null, at: number, duration: number): () => void {
  if (!el) return () => {};
  const tb = createTextBlur(el);
  tb.setProgress(0);
  tl.to(progressTarget(tb), { p: 1, duration, ease: 'none' }, at);
  return () => tb.revert();
}

/** Inicia os textos marcados (exceto "cena"). Chamar depois dos pins, sem movimento reduzido. */
export function initTextBlur(root: ParentNode = document): void {
  const all = Array.from(root.querySelectorAll<HTMLElement>('[data-text-blur]'));

  // Títulos de seções com pin: a rolagem comanda, só até a seção encostar no topo. Selo e texto voltam ao original no fim.
  const porSecao = new Map<HTMLElement, HTMLElement[]>();
  all.filter((el) => el.dataset.textBlur === 'entrada').forEach((el) => {
    const s = el.closest('section')!;
    porSecao.set(s, [...(porSecao.get(s) ?? []), el]);
  });
  porSecao.forEach((els, section) => {
    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { trigger: section, start: 'top 62%', end: 'top 20%', scrub: true },
    });
    els.forEach((el, i) => blurInTimeline(tl, el, i * 0.3, 1));
  });

  // Demais textos: por tempo, uma vez. O que já está na tela (ou acima dela) quando o JS inicia fica como está.
  const fold = window.innerHeight * 0.92;
  const pending = all.filter((el) => !el.dataset.textBlur && el.getBoundingClientRect().top > fold);
  if (!pending.length) return;
  pending.forEach((el) => (el.style.opacity = '0'));
  let blurring = 0;
  const play = (el: HTMLElement, delay: number) => {
    const words = el.textContent!.trim().split(/\s+/).length;
    const blur = blurring + words <= MAX_BLURRING;
    if (blur) blurring += words;
    const tb = createTextBlur(el, { blur });
    tb.setProgress(0);
    if (!tb.whole) el.style.opacity = ''; // agora quem esconde são as palavras
    gsap.to(progressTarget(tb), {
      p: 1,
      delay,
      duration: tb.seconds,
      ease: 'none',
      onComplete: () => {
        if (blur) blurring -= words;
        tb.revert();
      },
    });
  };
  const fonts = document.fonts?.ready ?? Promise.resolve();
  ScrollTrigger.batch(pending, {
    start: `clamp(${motion.reveal.start})`,
    end: 'max',
    once: true,
    onEnter: (batch) => void fonts.then(() => batch.forEach((el, i) => play(el as HTMLElement, Math.min(i * motion.reveal.stagger, 0.4)))),
  });
}
