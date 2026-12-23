import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { WORLD_LIGHT } from '../light/presets';
import { getLenis } from '../motion/lenis';
import { pinAnchor } from '../motion/anchor';
import { createDepthLayers } from '../motion/parallax-layers';
import { requestRefresh } from '../motion/refresh';
import { createTextBlur, type TextBlur } from '../motion/text-blur';
import type { Globe, GlobeView } from './globe';
import { createOnda } from './onda';
import { createTitle3D, type Title3D } from './title3d';
import { createScreens } from './world-screens';

gsap.registerPlugin(ScrollTrigger);

interface Encaixe {
  x: number;
  y: number;
  r: number;
  lon: number;
  lat: number;
}
type Selo = 'ilustracao' | 'real' | 'ilustrativo';

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
/** 0 → 1 enquanto t vai de a até b. */
const lin = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
const smooth = (v: number) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};
const ease = (t: number, a: number, b: number) => smooth(lin(t, a, b));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Longitude pelo caminho mais curto. */
const mixLon = (a: number, b: number, t: number) => a + ((((b - a + 540) % 360) - 180) * t);
/** Valor por pontos-chave, com aceleração suave entre eles. */
const keys = (t: number, k: readonly (readonly [number, number])[]) => {
  let i = 0;
  while (i < k.length - 2 && t >= k[i + 1]![0]) i++;
  return mix(k[i]![1], k[i + 1]![1], ease(t, k[i]![0], k[i + 1]![0]));
};
/** Passo com mais de uma tela: em que fração do passo cada uma entra. */
const ENTRADAS: Record<number, readonly number[]> = { 1: [0], 2: [0, 0.4] };
/** No celular, a última entra enquanto o texto do passo ainda está à vista. */
const ENTRADAS_MOB: Record<number, readonly number[]> = { 1: [0], 2: [0, 0.28] };

/**
 * GAPCORE World (Ajuste 5.5.4).
 *
 * Desktop (≥ 1024 px): um pin que começa exatamente no fim do sexto tema da Platform, por cima dela. Não há timeline:
 * `render(t)` desenha tudo a partir de t (alturas de tela desde o começo do pin), então globo, títulos, textos, índice,
 * selo e tela batem em qualquer ponto, rápido, devagar, para trás ou depois de um refresh.
 *   1. passagem: a curva do planeta sobe como horizonte, a câmera se afasta e o globo cabe inteiro.
 *   2. abertura: "GAPCORE World" dá a volta no globo e para na frente dele.
 *   3. passos 1 e 2: o título sai de trás do globo e pousa ao lado do texto. No fim do 2, o globo se encaixa na captura.
 *   4. passos 3 a 6: telas reais (world-screens.ts), com título vindo da profundidade.
 * Abaixo de 1024 px: sem pin; globo e telas presos no alto (position: sticky), textos em fluxo.
 * Movimento reduzido ou sem JS: lista vertical com o globo parado e as telas inteiras.
 */
export function initWorldStage({ reduced }: { reduced: boolean }): (() => void) | null {
  const section = document.querySelector<HTMLElement>('#world');
  const pin = section?.querySelector<HTMLElement>('[data-world-pin]');
  if (!section || !pin) return null;
  const cleanups: (() => void)[] = [];
  cleanups.push(initThemeToggle(section));
  const encaixe = JSON.parse(section.dataset.encaixe ?? '{}') as Encaixe;
  if (reduced || !document.documentElement.classList.contains('motion')) {
    cleanups.push(loadTitleFont());
    cleanups.push(initStaticGlobe(section, encaixe));
    return () => cleanups.forEach((c) => c());
  }

  const q = <T extends Element = HTMLElement>(s: string) => pin.querySelector<T>(s);
  const all = <T extends HTMLElement = HTMLElement>(s: string) => Array.from(pin.querySelectorAll<T>(s));
  const ceu = q('[data-world-ceu]');
  const intro = q('[data-world-intro]');
  const h2 = q('#world-title');
  const view = q('[data-world-view]');
  const device = q('[data-world-device]');
  const box = q('[data-world-layers]');
  const canvas = q<HTMLCanvasElement>('[data-world-globe]');
  const legenda = q('[data-world-ilustracao]');
  const nota = q('[data-world-nota]');
  const barSelo = q('[data-world-bar-selo]');
  const indice = q('[data-world-indice]');
  const anuncio = q('[data-world-anuncio]');
  const ondaEl = q('[data-world-onda]');
  const atras = q('[data-world-atras]');
  const frente = q('[data-world-frente]');
  const passos = all('[data-world-passo]');
  const buttons = all<HTMLButtonElement>('[data-ir-passo]');
  const barras = all('[data-passo-barra]');
  const layers = all('[data-world-layer]');
  const N = passos.length;
  if (!ceu || !intro || !h2 || !view || !device || !box || !canvas || !legenda || !nota || !barSelo || !indice || !atras || !frente) return null;
  if (N !== WORLD_LIGHT.desktop.passos.length || buttons.length !== N) return null;
  const screens = createScreens(box, JSON.parse(section.dataset.voo ?? '{}'));
  if (!screens) return null;
  cleanups.push(() => screens.destroy());

  const notas = JSON.parse(section.dataset.notas ?? '{}') as Record<Selo, string>;
  const selos = JSON.parse(section.dataset.selos ?? '{}') as Record<Selo, string>;
  const vh = () => window.innerHeight;
  const partes = passos.map((li) => ({
    n: li.querySelector<HTMLElement>('[data-passo-n]')!,
    titulo: li.querySelector<HTMLElement>('[data-passo-titulo]')!,
    texto: li.querySelector<HTMLElement>('[data-passo-texto]')!,
  }));
  const telasDe = passos.map((_, i) => layers.map((l, k) => (Number(l.dataset.passo) === i ? k : -1)).filter((k) => k >= 0));

  /* ── Passo ativo, tela e selo: sempre pelo mesmo número ─────────────── */
  let active = -1;
  let anuncioTimer = 0;
  const setActive = (i: number) => {
    if (i === active) return;
    const first = active < 0;
    active = i;
    passos.forEach((li, k) => li.classList.toggle('is-active', k === i));
    buttons.forEach((b, k) => b.setAttribute('aria-current', String(k === i)));
    if (first || !anuncio) return;
    window.clearTimeout(anuncioTimer);
    anuncioTimer = window.setTimeout(() => (anuncio.textContent = `${i + 1} de ${N}: ${passos[i]!.dataset.titulo}`), 350);
  };
  cleanups.push(() => window.clearTimeout(anuncioTimer));
  let selo: Selo | null = null;
  const setSelo = (s: Selo) => {
    if (s === selo) return;
    selo = s;
    nota.textContent = notas[s];
    barSelo.textContent = selos[s === 'ilustracao' ? 'real' : s];
    barSelo.classList.toggle('is-ilustrativo', s === 'ilustrativo');
  };
  /** Tela do passo i na fração f dele. Antes do passo 3, a do Brasil espera embaixo do globo. */
  const setTela = (i: number, f: number, entradas = ENTRADAS) => {
    const list = telasDe[i]!;
    if (!list.length) return screens.show(0, screens.current > 0);
    const at = entradas[list.length]!;
    let k = 0;
    while (k < list.length - 1 && f >= at[k + 1]!) k++;
    screens.show(list[k]!, true);
  };
  const setSeloDe = (globo: boolean) => setSelo(globo ? 'ilustracao' : ((layers[Math.max(0, screens.current)]!.dataset.selo as Selo) ?? 'real'));

  let navigate = (_i: number) => {};
  const onClick = (e: Event) => navigate(buttons.indexOf(e.currentTarget as HTMLButtonElement));
  const onKey = (e: KeyboardEvent) => {
    const i = buttons.indexOf(e.currentTarget as HTMLButtonElement);
    const n =
      e.key === 'ArrowRight' || e.key === 'ArrowDown' ? (i + 1) % N
      : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? (i - 1 + N) % N
      : e.key === 'Home' ? 0
      : e.key === 'End' ? N - 1
      : -1;
    if (n < 0) return;
    e.preventDefault();
    buttons[n]!.focus({ preventScroll: true });
    navigate(n);
  };
  buttons.forEach((b) => {
    b.addEventListener('click', onClick);
    b.addEventListener('keydown', onKey);
  });
  cleanups.push(() =>
    buttons.forEach((b) => {
      b.removeEventListener('click', onClick);
      b.removeEventListener('keydown', onKey);
    }),
  );

  /* ── Onda atrás do globo: sem rAF próprio, desenhada em spin() ───────── */
  const celular = matchMedia('(max-width: 1023px)');
  const onda = ondaEl ? createOnda(ondaEl, () => celular.matches) : null;
  cleanups.push(() => onda?.destroy());

  /* ── Globo: carregamento por proximidade e giro ocioso ──────────────── */
  let globe: Globe | null = null;
  let loading = false;
  let drift = 0; // graus
  let girando = false; // o giro ocioso vale neste ponto da cena
  let visible = false;
  let raf = 0;
  let prevNow = 0;
  let vista: () => GlobeView | null = () => null;
  const VAZIO: GlobeView = { cx: 0, cy: 0, r: 0, lon: 0, lat: 0, alpha: 0, brasil: 0, cidade: 0 };
  let apagado = false;
  const drawGlobe = () => {
    const v = vista();
    if (!globe || (!v && apagado)) return;
    apagado = !v;
    globe.draw(v ?? VAZIO);
    // cantos arredondados da moldura, só quando não resta globo fora dela
    const c = v?.clip;
    canvas.style.clipPath = c && c.fora < 0.02 ? `inset(${c.y}px ${canvas.clientWidth - c.x - c.w}px ${canvas.clientHeight - c.y - c.h}px ${c.x}px round 0 0 19px 19px)` : '';
  };
  const spin = (now: number) => {
    raf = 0;
    if (!visible || document.hidden) return;
    const dt = prevNow ? Math.min(0.05, (now - prevNow) / 1000) : 0;
    prevNow = now;
    if (girando && globe) {
      drift = (drift + dt * 4) % 360; // 4°/s
      drawGlobe();
    }
    titulos.forEach((x) => x.live(now));
    onda?.draw(now);
    raf = requestAnimationFrame(spin);
  };
  const startSpin = () => {
    if (raf || !visible || document.hidden) return;
    prevNow = 0;
    raf = requestAnimationFrame(spin);
  };
  async function loadGlobe() {
    if (loading) return;
    loading = true;
    try {
      // Three.js em B1/B2 com WebGL (no gl-budget), globo 2D como reserva (globe-select.ts)
      const { createWorldGlobe } = await import('./globe-select');
      globe = await createWorldGlobe(canvas!, { dprMax: 1.5 });
      apagado = false;
      drawGlobe();
    } catch (err) {
      // sem o globo a seção continua: títulos, textos e telas reais seguem
      console.warn('[world] globo ilustrado indisponível', err);
    }
  }
  const perto = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && (perto.disconnect(), void loadGlobe(), onda?.prepare(), screens.prepare()), { rootMargin: '250% 0px' });
  const naTela = new IntersectionObserver((e) => {
    visible = e[e.length - 1]!.isIntersecting;
    if (visible) startSpin();
  });
  perto.observe(pin);
  naTela.observe(pin);
  const onVis = () => startSpin();
  document.addEventListener('visibilitychange', onVis);
  cleanups.push(() => {
    perto.disconnect();
    naTela.disconnect();
    cancelAnimationFrame(raf);
    document.removeEventListener('visibilitychange', onVis);
    globe?.destroy();
  });

  const opacity = (el: HTMLElement, v: number) => {
    el.style.opacity = v.toFixed(3);
    el.style.visibility = v > 0.004 ? 'visible' : 'hidden';
  };
  const limpar = () => {
    [intro, device, legenda, indice, ...passos, ...partes.flatMap((p) => [p.n, p.texto])].forEach((el) => {
      el.style.opacity = el.style.visibility = el.style.transform = '';
    });
    barras.forEach((b) => (b.style.transform = ''));
    canvas.style.clipPath = '';
    vista = () => null;
    girando = false;
    onda?.set({ cx: 0, cy: 0, forca: 0, abre: 0 });
  };
  const heading = (s: string) => intro.querySelector<HTMLElement>(s)!;
  const textos = () => ({ eyebrow: createTextBlur(heading('.section-heading__eyebrow')), lead: createTextBlur(heading('.section-heading__lead')), passos: partes.map((p) => createTextBlur(p.texto)) });

  let trigger: ScrollTrigger | undefined;
  let destino: () => number | null = () => null;
  let titulos: Title3D[] = [];
  /* A fonte dos títulos só entra depois do load, para não disputar com o Hero; as letras 3D são medidas de novo com ela. */
  cleanups.push(loadTitleFont());
  const mm = gsap.matchMedia();

  /* ── Desktop: a sequência presa ─────────────────────────────────────── */
  mm.add('(min-width: 1024px)', () => {
    const cfg = WORLD_LIGHT.desktop;
    const { sobre, abertura, encaixe: E } = cfg;
    const inicio: number[] = [];
    let total: number = abertura;
    cfg.passos.forEach((d) => {
      inicio.push(total);
      total += d;
    });
    /** Fim do passo 6 e começo da saída. */
    const FIM = total;
    total += cfg.saida;
    const E1 = inicio[2]!;
    const E0 = E1 - E;
    const [T0, T1, T2, T3] = cfg.titulo;
    const a1Onda = cfg.afasta[1]; // até aqui o globo ainda está subindo: a onda já nasce na altura do título
    // sem a sequência presa da Platform não há sobreposição
    if (document.querySelector('.platform.is-pin')) {
      section.style.setProperty('--sobre', String(1 + sobre));
      section.classList.add('is-sobre');
    }
    section.style.setProperty('--saida', String(cfg.saida));
    section.classList.add('is-pin');
    screens.setMobile(false);

    const blur = textos();
    const tMundo = createTitle3D(h2, frente, atras);
    const tPassos = partes.map((p, i) => createTitle3D(p.titulo, frente, i < 2 ? atras : null));
    titulos = [tMundo, ...tPassos];
    const camadas = createDepthLayers(ceu, { drive: 'external', amount: -14 });

    // "GAPCORE World" acompanha o mouse de leve; toque não conta
    const onMouse = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') tMundo.point((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener('pointermove', onMouse, { passive: true });

    let W = 1;
    let H = 1;
    let palco = new DOMRect();
    let tela = new DOMRect();
    const measure = () => {
      globe?.resize();
      device.style.transform = ''; // o recuo da saída não entra na medida
      const o = pin.getBoundingClientRect();
      const rel = (el: HTMLElement) => {
        const r = el.getBoundingClientRect();
        return new DOMRect(r.left - o.left, r.top - o.top, r.width, r.height);
      };
      W = o.width;
      H = o.height;
      palco = rel(device.querySelector<HTMLElement>('.device')!);
      tela = rel(box);
      screens.measure();
      titulos.forEach((x) => x.measure());
      onda?.resize();
    };

    /** Globo inteiro da abertura e o dos passos 1 e 2 (na área da moldura). */
    const rA = () => Math.min(H * 0.335, W * 0.24);
    const rP = () => Math.min(H * 0.4, palco.width * 0.42);
    const globo = (t: number): GlobeView | null => {
      if (t > E1 + 0.01) return null;
      const r0 = 1.15 * Math.max(W, H * 1.3);
      const [a0, a1] = cfg.afasta;
      const ra = rA();
      const cyA = H * 0.47;
      // passagem: a borda de cima do planeta e o raio andam juntos; o centro sai deles
      const topo = keys(t, [[0, 1.26], [0.16, 0.94], [0.5, 0.46], [a1, (cyA - ra) / H]]) * H;
      let r = r0 * Math.pow(ra / r0, ease(t, a0, a1));
      let cy = topo + r;
      let cx = W / 2;
      // passos 1 e 2: vai para a área da moldura e se aproxima da América do Sul
      const p = ease(t, abertura - 0.05, abertura + 0.4);
      const s2 = ease(t, inicio[1]!, inicio[1]! + 1.15);
      cx = mix(cx, palco.left + palco.width / 2, p);
      cy = mix(cy, palco.top + palco.height / 2 + 6, p);
      r = mix(r, rP() * (1 + 0.14 * s2), p);
      // encaixe com o globo da captura real
      const m = ease(t, E0, E0 + 0.68 * E);
      const alvo = screens.place(0, encaixe);
      cx = mix(cx, tela.left + alvo.x, m);
      cy = mix(cy, tela.top + alvo.y, m);
      r = mix(r, encaixe.r * alvo.w, m);
      const lon1 = keys(t, [[0, -230], [a1, -118], [abertura, -96], [inicio[1]!, -72]]) + drift;
      girando = t < inicio[1]! + 0.02 && t >= 0;
      // a moldura já está à vista quando o que sobra do globo fora dela some
      const fora = 1 - ease(t, E0 + 0.5 * E, E0 + 0.72 * E);
      return {
        cx,
        cy,
        r,
        lon: mixLon(lon1, encaixe.lon, s2),
        lat: mix(keys(t, [[0, 24], [a1, 6]]), encaixe.lat, s2),
        alpha: lin(t, 0, 0.05) * (1 - ease(t, E0 + 0.76 * E, E1)),
        brasil: s2,
        cidade: ease(t, inicio[1]! + 0.5, inicio[1]! + 0.9),
        borda: mix(1, 0.4, ease(t, a0 + 0.3, a1)) * (1 - ease(t, E0, E0 + 0.5 * E)),
        pontos: 1 - 0.5 * ease(t, T1 - 0.2, T1) * (1 - ease(t, T2, T3)),
        clip: t > E0 + 0.5 * E ? { x: tela.left, y: tela.top, w: tela.width, h: tela.height, fora } : null,
      };
    };

    /** Entrada e saída do título de um passo (alturas de tela a partir do começo dele). */
    const janela = (i: number) => {
      const a = inicio[i]!;
      const fim = i === 1 ? E0 - 0.02 : i < N - 1 ? inicio[i + 1]! : FIM + 0.42 * cfg.saida;
      return { a, pronto: a + (i < 2 ? 0.27 : 0.2), sai: fim - (i === 1 ? 0.08 : i < N - 1 ? 0.1 : 0.3), fim };
    };
    const renderTitulos = (t: number, g: GlobeView | null) => {
      const c = g ?? { cx: W / 2, cy: H / 2, r: rP() };
      if (t < T0 - 0.02 || t > T3 + 0.02) tMundo.hide();
      else if (t < T2) tMundo.ring({ phi: mix(205, 0, ease(t, T0, T1 - 0.1)), land: lin(t, T1 - 0.2, T1), cx: c.cx, cy: c.cy, r: c.r, alpha: lin(t, T0, T0 + 0.08) });
      else tMundo.ring({ phi: -205 * ease(t, T2, T3), land: 1 - lin(t, T2, T2 + 0.05), cx: c.cx, cy: c.cy, r: c.r, alpha: 1 - lin(t, T3 - 0.05, T3) });
      tPassos.forEach((x, i) => {
        const { a, pronto, sai, fim } = janela(i);
        if (t < a || t >= fim) return x.hide();
        if (t >= sai) return x.depth(1 - lin(t, sai, fim), -1);
        if (i < 2) x.ring({ phi: mix(210, -12, ease(t, a, pronto - 0.03)), land: lin(t, pronto - 0.13, pronto), cx: c.cx, cy: c.cy, r: c.r, alpha: lin(t, a, a + 0.05) });
        else x.depth(lin(t, a, pronto));
      });
    };

    const render = (t: number) => {
      const g = globo(t);
      vista = () => globo(t);
      drawGlobe();
      renderTitulos(t, g);
      camadas.setProgress(t / total);
      ceu.style.opacity = lin(t, 0.1, 0.6).toFixed(3);

      // abertura
      const some = lin(t, T2, T3 - 0.02);
      opacity(intro, t < T0 ? 0 : 1 - some);
      const selo2 = intro.querySelector<HTMLElement>('.badge');
      if (selo2) selo2.style.opacity = lin(t, T1 - 0.02, T1 + 0.08).toFixed(3);
      blur.eyebrow.setProgress(lin(t, T1 - 0.18, T1));
      blur.lead.setProgress(lin(t, T1 - 0.1, T1 + 0.12));

      // onda: forte em "GAPCORE World"; depois segue o globo, mais fraca, e quase some atrás das telas
      const o = cfg.onda;
      const [p1, p2] = o.passos;
      onda?.set({
        cx: g ? g.cx : palco.left + palco.width / 2,
        cy: t < a1Onda ? H * 0.47 : g ? g.cy : palco.top + palco.height / 2,
        abre: ease(t, o.abre[0], o.abre[1]),
        forca:
          ease(t, o.abre[0], o.abre[0] + 0.25) *
          keys(t, [[T2, o.abertura], [abertura + 0.3, p1], [inicio[1]! + 0.4, p2], [E1, o.telas]]) *
          (1 - lin(t, FIM, FIM + 0.5 * cfg.saida)),
      });

      // passo ativo
      let i = 0;
      while (i < N - 1 && t >= inicio[i + 1]!) i++;
      const f = clamp01((t - inicio[i]!) / cfg.passos[i]!);
      setActive(i);
      setTela(i, f);
      setSeloDe(t < E1 - 0.1 * E);
      barras.forEach((b, j) => (b.style.transform = `scaleX(${t < abertura ? 0 : j < i ? 1 : j > i ? 0 : f})`));
      const recua = lin(t, FIM, FIM + cfg.saida);
      opacity(indice, lin(t, abertura, abertura + 0.12) * (1 - lin(recua, 0, 0.12)));
      passos.forEach((li, k) => {
        const { a, sai, fim } = janela(k);
        const on = t >= a && t < fim;
        li.style.visibility = on ? 'visible' : 'hidden';
        if (!on) return;
        const fora = 1 - lin(t, sai, fim);
        const { n, texto } = partes[k]!;
        n.style.opacity = (lin(t, a, a + 0.1) * fora).toFixed(3);
        texto.style.opacity = fora.toFixed(3);
        const at = k < 2 ? 0.22 : 0.06; // nos passos do globo, o título pousa antes
        blur.passos[k]!.setProgress(lin(t, a + at, a + at + 0.2));
        n.style.transform = `translateY(${(26 * (1 - ease(t, a, a + 0.2)) - 10 * (1 - fora)).toFixed(1)}px)`;
        texto.style.transform = `translateY(${(48 * (1 - ease(t, a + at, a + at + 0.22)) + 12 * (1 - fora)).toFixed(1)}px)`;
      });

      // moldura: inteira antes de o globo se limitar a ela
      const d = ease(t, E0 + 0.12 * E, E0 + 0.46 * E);
      opacity(device, d * (1 - ease(recua, 0.3, 1)));
      // na saída a tela sobe junto com a página, presa pela borda de baixo: o rodapé vem abaixo dela, nunca por cima
      device.style.transform = recua ? `translateY(${(FIM * H - t * H).toFixed(1)}px) scale(${(1 - 0.3 * smooth(recua)).toFixed(4)})` : '';
      opacity(legenda, lin(t, 0.55, 0.75) * (1 - lin(t, E1 - 0.24 * E, E1)));
    };

    const update = (self: ScrollTrigger) => {
      const t = self.progress * total;
      const antes = self.scroll() < self.start;
      section.classList.toggle('is-oculta', antes);
      section.classList.toggle('is-cheia', t >= 0.86 * sobre);
      render(antes ? 0 : t);
    };
    trigger = ScrollTrigger.create({
      trigger: pin,
      start: 'top top',
      end: () => `+=${total * vh()}`,
      pin: true,
      invalidateOnRefresh: true,
      onUpdate: update,
      onToggle: update,
      onRefresh: (self) => {
        measure();
        update(self);
      },
    });
    destino = () => (trigger ? trigger.start + cfg.ancora * vh() : null);
    // para onde o clique leva: título parado e, com mais de uma tela, a principal
    const PARADA = [0.62, 0.52, 0.62, 0.55, 0.62, 0.72];
    navigate = (i) => {
      if (!trigger) return;
      const y = trigger.start + (inicio[i]! + PARADA[i]! * cfg.passos[i]!) * vh();
      const lenis = getLenis();
      if (lenis) lenis.scrollTo(y, { duration: 1.2 });
      else window.scrollTo({ top: y, behavior: 'smooth' });
    };
    void document.fonts?.ready.then(() => requestRefresh());
    requestRefresh();

    return () => {
      trigger?.kill();
      trigger = undefined;
      destino = () => null;
      navigate = () => {};
      window.removeEventListener('pointermove', onMouse);
      titulos.forEach((x) => x.destroy());
      titulos = [];
      [blur.eyebrow, blur.lead, ...blur.passos].forEach((b: TextBlur) => b.revert());
      camadas.destroy();
      ceu.style.opacity = '';
      section.classList.remove('is-pin', 'is-sobre', 'is-oculta', 'is-cheia');
      section.style.removeProperty('--sobre');
      section.style.removeProperty('--saida');
      limpar();
    };
  });

  /* ── Celular e tablet: fluxo normal, com o globo e as telas presos no alto ── */
  mm.add('(max-width: 1023px)', () => {
    screens.setMobile(true);
    const deitado = matchMedia('(orientation: landscape) and (max-height: 600px)');
    const blur = textos();
    const fontes = [h2, ...partes.map((p) => p.titulo)];
    titulos = fontes.map((el, i) => createTitle3D(el, i ? passos[i - 1]! : intro));
    let topos: number[] = []; // topo de cada título, na página
    let linha: number[] = []; // rolagem em que o passo vira o ativo
    let topoSecao = 0;
    let fimPassos = 0;
    let base = 0;
    let c = new DOMRect();
    let palco = new DOMRect();
    let tela = new DOMRect();

    const measure = (scroll: number) => {
      globe?.resize();
      const o = canvas.getBoundingClientRect();
      const rel = (el: HTMLElement) => {
        const r = el.getBoundingClientRect();
        return new DOMRect(r.left - o.left, r.top - o.top, r.width, r.height);
      };
      c = o;
      palco = rel(device.querySelector<HTMLElement>('.device')!);
      tela = rel(box);
      base = parseFloat(getComputedStyle(view).top) + (deitado.matches ? 0 : view.offsetHeight);
      topoSecao = section.getBoundingClientRect().top + scroll;
      topos = fontes.map((el) => el.getBoundingClientRect().top + scroll);
      linha = topos.slice(1).map((y) => y - base - (vh() - base) * 0.62);
      fimPassos = passos[N - 1]!.getBoundingClientRect().bottom + scroll - vh() * 0.75;
      screens.measure();
      titulos.forEach((x) => x.measure());
      onda?.resize();
    };

    const update = (self: ScrollTrigger) => {
      const s = self.scroll();
      const alt = vh();
      const entra = lin(s, topoSecao - alt, topoSecao - alt * 0.02);
      let i = 0;
      while (i < N - 1 && s >= linha[i + 1]!) i++;
      const f = lin(s, linha[i]!, i < N - 1 ? linha[i + 1]! : Math.max(linha[i]! + 1, fimPassos));
      setActive(i);
      setTela(i, f, ENTRADAS_MOB);
      const E1 = linha[2]!;
      const E0 = E1 - Math.min(alt * 0.34, (E1 - linha[1]!) * 0.6);
      setSeloDe(s < E1 - alt * 0.03);

      const globo = (): GlobeView | null => {
        if (s > E1 + 2) return null;
        const w = palco.width;
        const r1 = Math.min(w * 0.42, palco.height * 0.43);
        const r0 = 1.25 * Math.max(c.width, alt * 0.55);
        const s2 = ease(s, linha[1]! - alt * 0.1, E0);
        const m = ease(s, E0, mix(E0, E1, 0.66));
        const alvo = screens.place(0, encaixe);
        const cx0 = palco.left + w / 2;
        // chega como horizonte (borda no alto da faixa) e se afasta até caber
        const r = r0 * Math.pow(r1 / r0, ease(entra, 0.3, 1));
        const topo = keys(entra, [[0, palco.top + palco.height * 0.02], [0.5, palco.top + palco.height * 0.1], [1, palco.top + palco.height / 2 - r1]]);
        const lon1 = keys(s, [[topoSecao - alt, -200], [topoSecao, -96], [Math.max(topoSecao + 1, linha[1]! - alt * 0.1), -72]]) + drift;
        girando = s2 <= 0.001;
        return {
          cx: mix(cx0, tela.left + alvo.x, m),
          cy: mix(topo + r, tela.top + alvo.y, m),
          r: mix(r * (1 + 0.1 * s2), encaixe.r * alvo.w, m),
          lon: mixLon(lon1, encaixe.lon, s2),
          lat: mix(6, encaixe.lat, s2),
          alpha: 1 - ease(s, mix(E0, E1, 0.76), E1),
          brasil: s2,
          cidade: ease(s2, 0.6, 1),
          borda: mix(1, 0.4, ease(entra, 0.4, 1)) * (1 - m),
          clip: s > mix(E0, E1, 0.5) ? { x: tela.left, y: tela.top, w: tela.width, h: tela.height, fora: 1 - ease(s, mix(E0, E1, 0.5), mix(E0, E1, 0.72)) } : null,
        };
      };
      vista = globo;
      drawGlobe();
      const d = ease(s, mix(E0, E1, 0.12), mix(E0, E1, 0.46));
      onda?.set({
        cx: c.width / 2,
        cy: palco.top + palco.height / 2 + (canvas.offsetTop || 0),
        abre: ease(entra, 0.75, 1),
        forca: ease(entra, 0.75, 0.95) * (1 - 0.45 * ease(s, linha[0]!, linha[1]!)) * (1 - ease(s, E0, mix(E0, E1, 0.6))),
      });
      opacity(device, d);
      opacity(legenda, lin(entra, 0.75, 1) * (1 - lin(s, mix(E0, E1, 0.1), mix(E0, E1, 0.5))));

      // textos: cada um entra ao subir da base da tela
      const sobe = (y: number, de: number, ate: number) => lin(s, y - alt * de, y - alt * ate);
      titulos.forEach((x, k) => {
        const p = sobe(topos[k]!, 0.99, 0.76);
        x.depth(p);
        if (k) blur.passos[k - 1]!.setProgress(lin(p, 0.35, 1));
        else {
          blur.eyebrow.setProgress(lin(p, 0, 0.6));
          blur.lead.setProgress(lin(p, 0.4, 1));
        }
      });
    };
    trigger = ScrollTrigger.create({
      trigger: section,
      start: 'top bottom',
      end: 'bottom top',
      onUpdate: update,
      onToggle: update,
      onRefresh: (self) => {
        measure(self.scroll());
        update(self);
      },
    });
    void document.fonts?.ready.then(() => requestRefresh());
    requestRefresh();
    return () => {
      trigger?.kill();
      trigger = undefined;
      titulos.forEach((x) => x.destroy());
      titulos = [];
      [blur.eyebrow, blur.lead, ...blur.passos].forEach((b) => b.revert());
      limpar();
    };
  });
  cleanups.push(() => mm.revert());
  cleanups.push(pinAnchor('world', () => destino()));

  if (import.meta.env.DEV)
    (window as unknown as { __world: unknown }).__world = {
      get active() {
        return active;
      },
      get trigger() {
        return trigger;
      },
      get globe() {
        return globe;
      },
      get titulos() {
        return titulos;
      },
      get vista() {
        return vista();
      },
      screens,
      cfg: WORLD_LIGHT.desktop,
    };

  return () => cleanups.forEach((x) => x());
}

/**
 * Unbounded (só os títulos do World): baixada depois do load. `fonte-world` no <html> troca família, peso e tamanho de uma
 * vez, com a fonte já pronta (world.css). Se ela não carregar, os títulos ficam em Inter, no tamanho dela.
 */
function loadTitleFont(): () => void {
  const go = () =>
    void document.fonts
      ?.load("500 1em 'Unbounded Variable'")
      .then((f) => {
        if (!f.length) return;
        document.documentElement.classList.add('fonte-world');
        requestRefresh();
      })
      .catch(() => {});
  if (document.readyState === 'complete') go();
  else window.addEventListener('load', go, { once: true });
  return () => window.removeEventListener('load', go);
}

/** Movimento reduzido / sem pin: o globo ilustrado parado (Brasil de frente), desenhado quando a seção chega perto. */
function initStaticGlobe(section: HTMLElement, encaixe: Encaixe): () => void {
  const canvas = section.querySelector<HTMLCanvasElement>('[data-world-globe-static]');
  if (!canvas) return () => {};
  let globe: Globe | null = null;
  const draw = () => {
    if (!globe) return;
    globe.resize();
    const r = canvas.getBoundingClientRect();
    globe.draw({ cx: r.width / 2, cy: r.height / 2, r: Math.min(r.width, r.height) * 0.4, lon: encaixe.lon, lat: encaixe.lat, alpha: 1, brasil: 1, cidade: 1 });
  };
  const io = new IntersectionObserver(
    (entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      void import('./globe')
        .then(({ createGlobe }) => createGlobe(canvas, { dprMax: 2 }))
        .then((g) => {
          globe = g;
          draw();
        })
        .catch((err) => console.warn('[world] globo ilustrado indisponível', err));
    },
    { rootMargin: '100% 0px' },
  );
  io.observe(canvas);
  window.addEventListener('resize', draw);
  return () => {
    io.disconnect();
    window.removeEventListener('resize', draw);
    globe?.destroy();
  };
}

/** Tema claro/escuro das capturas do World (o produto tem os dois temas). */
function initThemeToggle(section: HTMLElement): () => void {
  const btn = section.querySelector<HTMLButtonElement>('[data-shot-theme]');
  if (!btn) return () => {};
  const swap = (from: string, to: string) => {
    section.querySelectorAll<HTMLSourceElement | HTMLImageElement>('[data-shot] source, [data-shot] img').forEach((el) => {
      if (el.srcset) el.srcset = el.srcset.split(from).join(to);
      if (el instanceof HTMLImageElement && el.src.includes(from)) el.src = el.src.split(from).join(to);
    });
  };
  const onClick = () => {
    const light = btn.getAttribute('aria-pressed') !== 'true';
    btn.setAttribute('aria-pressed', String(light));
    btn.setAttribute('aria-label', light ? 'Ver as telas no tema escuro' : 'Ver as telas no tema claro');
    const label = btn.querySelector('[data-label]');
    if (label) label.textContent = light ? 'Tema escuro' : 'Tema claro';
    if (light) swap('/world/night/', '/world/sunrise/');
    else swap('/world/sunrise/', '/world/night/');
  };
  btn.addEventListener('click', onClick);
  return () => btn.removeEventListener('click', onClick);
}
