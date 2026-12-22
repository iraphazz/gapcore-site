import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createLightReveal } from '../light/light-reveal';
import { PLATFORM_LIGHT } from '../light/presets';
import { detectCapabilities } from '../device/capabilities';
import { initialQuality } from '../particles/quality';
import { getLenis } from '../motion/lenis';
import { pinAnchor } from '../motion/anchor';
import { requestRefresh } from '../motion/refresh';
import { blurInTimeline } from '../motion/text-blur';
import { createPlatformVideo } from './platform-video';

gsap.registerPlugin(ScrollTrigger);

/**
 * GAPCORE Platform (Ajuste 5.5.3): a tela do produto mostra vídeos reais que rodam sozinhos; a rolagem passa as
 * INFORMAÇÕES e, com elas, o vídeo do mesmo tema (platform-video.ts).
 *
 * Desktop (≥ 1024 px): um pin que começa por cima do fim de Soluções (PLATFORM_LIGHT.desktop.sobre), a mesma técnica de
 * Hero → Soluções. Três atos, em alturas de tela:
 *   1. entrada: o carrossel recua, a luz sobe por cima dele, o título aparece dentro da luz e a tela vem de baixo, mais
 *      rápida, passa na frente do título e endireita (PerspectiveStage).
 *   2. temas: a tela desliza para a direita; número, título e descrição passam à esquerda, um tema por vez.
 *   3. saída (Ajuste 5.5.4): a tela recua para o fundo e escurece enquanto o globo do World sobe por cima dela.
 * Abaixo de 1024 px: sem pin. A tela fica presa no alto (position: sticky) e os textos passam embaixo, em fluxo normal.
 * Movimento reduzido ou sem JS: lista vertical com as capturas paradas (só CSS); este arquivo não faz nada.
 */
export function initPlatformStage({ reduced }: { reduced: boolean }): (() => void) | null {
  const section = document.querySelector<HTMLElement>('#platform');
  const q = <T extends HTMLElement = HTMLElement>(s: string) => section?.querySelector<T>(s) ?? null;
  const pin = q('[data-platform-pin]');
  if (!section || !pin || reduced || !document.documentElement.classList.contains('motion')) return null;
  const canvas = pin.querySelector<HTMLCanvasElement>('[data-light-canvas]');
  const luzBox = q('[data-platform-luz]');
  const halo = q('[data-platform-halo]');
  const horizonte = q('[data-platform-horizonte]');
  const intro = q('[data-platform-intro]');
  const view = q('[data-platform-view]');
  const box = q('[data-platform-layers]');
  const indice = q('[data-platform-indice]');
  const anuncio = q('[data-platform-anuncio]');
  const temas = Array.from(pin.querySelectorAll<HTMLElement>('[data-tema]'));
  const buttons = Array.from(pin.querySelectorAll<HTMLButtonElement>('[data-ir-tema]'));
  const barras = Array.from(pin.querySelectorAll<HTMLElement>('[data-tema-barra]'));
  const N = temas.length;
  if (!canvas || !luzBox || !halo || !horizonte || !intro || !view || !box || !indice || !N || buttons.length !== N) return null;

  const cleanups: (() => void)[] = [];
  const caps = detectCapabilities();
  const choice = initialQuality(caps);
  const dev = import.meta.env.DEV ? new URLSearchParams(location.search) : null;
  const forcedCss = !!dev && (dev.get('luz') === 'css' || dev.get('figura') === 'B3' || dev.get('figura') === 'static');
  const light = createLightReveal(luzBox, canvas, { ...PLATFORM_LIGHT.options, mode: forcedCss || choice === 'static' || choice.level === 'B3' ? 'css' : 'webgl' });
  cleanups.push(() => light.destroy());

  /* ── Vídeos, tema de cor e carregamento por proximidade ────────────── */
  const video = createPlatformVideo(box, q<HTMLButtonElement>('[data-platform-play]'), { still: caps.saveData || dev?.get('dados') === 'economia' });
  cleanups.push(() => video.destroy());
  cleanups.push(initThemeToggle(section, (t) => video.setTone(t)));
  const near = new IntersectionObserver(
    (entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      near.disconnect();
      video.prepare();
    },
    { rootMargin: '75% 0px' },
  );
  near.observe(pin);
  cleanups.push(() => near.disconnect());

  /* ── Tema ativo: texto, vídeo e índice sempre pelo mesmo número ─────── */
  let active = -1;
  let anuncioTimer = 0;
  const setActive = (i: number) => {
    if (i === active) return;
    const first = active < 0;
    active = i;
    video.setActive(i);
    temas.forEach((t, k) => t.classList.toggle('is-active', k === i));
    buttons.forEach((b, k) => b.setAttribute('aria-current', String(k === i)));
    if (first || !anuncio) return;
    // só o tema em que a rolagem parou é anunciado
    window.clearTimeout(anuncioTimer);
    anuncioTimer = window.setTimeout(() => (anuncio.textContent = `${i + 1} de ${N}: ${temas[i]!.dataset.titulo}`), 350);
  };
  cleanups.push(() => window.clearTimeout(anuncioTimer));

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

  const vh = () => window.innerHeight;
  // setters, e não onUpdate: num refresh no meio da página o GSAP suprime os callbacks
  let lightP = 0;
  const luz = {
    get p() {
      return lightP;
    },
    set p(v: number) {
      lightP = v;
      light.setProgress(v);
    },
  };
  let trigger: ScrollTrigger | undefined;
  let destino: () => number | null = () => null;
  const heading = (s: string) => intro.querySelector<HTMLElement>(s);
  const partes = (li: HTMLElement) => ({
    n: li.querySelector<HTMLElement>('[data-tema-n]'),
    titulo: li.querySelector<HTMLElement>('[data-tema-titulo]'),
    texto: li.querySelector<HTMLElement>('[data-tema-texto]'),
  });
  const limpar = () => {
    gsap.set([halo, horizonte, intro, view, indice, ...temas, ...temas.flatMap((t) => Object.values(partes(t)).filter((x) => x !== null))], { clearProps: 'all' });
    luzBox.style.removeProperty('--sobe');
    barras.forEach((b) => (b.style.transform = ''));
  };

  const mm = gsap.matchMedia();

  /* ── Desktop: a sequência presa ─────────────────────────────────────── */
  mm.add('(min-width: 1024px)', () => {
    const cfg = PLATFORM_LIGHT.desktop;
    const { sobre, entrada: A1, passo: S, saida: A3 } = cfg;
    const fim = A1 + N * S;
    const total = fim + A3;
    light.setOptions({ wavePosition: cfg.wavePosition, waveWidth: cfg.waveWidth, waveHeight: cfg.waveHeight });
    video.setVariant('desk');
    // sem a sequência presa de Soluções não há sobreposição
    if (document.querySelector('.solucoes.is-pin')) {
      section.style.setProperty('--sobre', String(1 + sobre));
      section.classList.add('is-sobre');
    }
    section.classList.add('is-pin');

    /**
     * Estados que dependem só da rolagem:
     *  - is-oculta: antes do pin a seção ainda sobe pelo fluxo, por trás da cena; não aparece nem recebe cliques.
     *  - is-cheia: a luz já cobriu o carrossel. O fundo fica opaco e a seção recebe cliques.
     */
    const update = (self: ScrollTrigger) => {
      const t = self.progress * total;
      const antes = self.scroll() < self.start;
      section.classList.toggle('is-oculta', antes);
      section.classList.toggle('is-cheia', t >= sobre - 0.05);
      const u = Math.max(0, t - A1) / S;
      const i = Math.min(N - 1, Math.floor(u));
      setActive(i);
      video.setOnStage(!antes && t > 0.5 && t < total - 0.15); // na saída, para quando a tela já escureceu
      const local = Math.min(1, u - i);
      barras.forEach((b, j) => (b.style.transform = `scaleX(${t < A1 ? 0 : j < i ? 1 : j > i ? 0 : local})`));
    };

    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: pin,
        start: 'top top',
        end: () => `+=${total * vh()}`,
        pin: true,
        scrub: true,
        invalidateOnRefresh: true,
        onUpdate: update,
        onRefresh: update,
        onToggle: update,
      },
    });
    trigger = tl.scrollTrigger;
    destino = () => (trigger ? trigger.start + cfg.ancora * vh() : null);

    /* Ato 1: quatro planos. A máscara da luz (--sobe) sobe à frente da colina: acima dela ainda se vê o carrossel. */
    const [tA, tB] = cfg.titulo;
    const [lA, lB] = cfg.lead;
    const [vA, vB, vC] = cfg.tela;
    tl.to(luz, { p: 1, duration: cfg.luz }, 0)
      .fromTo(luzBox, { '--sobe': '-40%' }, { '--sobe': '100%', duration: sobre - 0.12 }, 0)
      .fromTo(halo, { opacity: 0 }, { opacity: 1, duration: 0.6 }, tA)
      .fromTo(horizonte, { opacity: 0 }, { opacity: 1, duration: 0.3 }, vA)
      .fromTo(horizonte, { y: () => vh() * 0.5 }, { y: () => vh() * -0.1, duration: A1 - vA }, vA)
      .fromTo(intro, { y: () => vh() * 0.05 }, { y: () => vh() * -0.16, duration: A1 - tA }, tA)
      .fromTo(view, { y: () => vh() }, { y: () => vh() * 0.62, duration: vB - vA, ease: 'sine.out' }, vA)
      .to(view, { y: () => vh() * 0.52, duration: vC - vB }, vB)
      .to(view, { y: 0, duration: A1 - vC, ease: 'sine.inOut' }, vC)
      .to(intro, { autoAlpha: 0, duration: 0.14 }, A1 - 0.2); // já coberto pela tela
    const offs = [
      blurInTimeline(tl, heading('.section-heading__eyebrow'), tA, tB - tA),
      blurInTimeline(tl, heading('.section-heading__title'), tA, tB - tA),
      blurInTimeline(tl, heading('.section-heading__lead'), lA, lB - lA),
    ];

    /* Ato 2: a tela abre espaço para o texto e fica com uma deriva quase imperceptível, sem zoom. */
    // da posição central até a mesma margem do índice, do outro lado
    const lado = () => (pin.clientWidth - view.offsetWidth) / 2 - indice.offsetLeft;
    tl.fromTo(view, { x: 0 }, { x: lado, duration: 0.24, ease: 'sine.inOut' }, A1)
      .to(view, { y: () => vh() * -0.012, duration: fim - A1 - 0.24 }, A1 + 0.24)
      .fromTo(indice, { opacity: 0 }, { opacity: 1, duration: 0.12 }, A1 + 0.16);
    temas.forEach((li, i) => {
      const seg = A1 + i * S;
      const at = i ? 0.02 : 0.14; // o primeiro espera a tela sair do centro
      const p = partes(li);
      const rise = (el: HTMLElement | null, d: number, y: number) => {
        if (el) tl.fromTo(el, { y }, { y: 0, duration: 0.2 }, seg + at + d).to(el, { y: -y * 0.35, duration: S - at - d - 0.2 }, seg + at + d + 0.2);
      };
      if (p.n) tl.fromTo(p.n, { opacity: 0 }, { opacity: 1, duration: 0.1 }, seg + at);
      rise(p.n, 0, 26);
      rise(p.titulo, 0, 44);
      rise(p.texto, 0.06, 68);
      offs.push(blurInTimeline(tl, p.titulo, seg + at, 0.15), blurInTimeline(tl, p.texto, seg + at + 0.06, 0.2));
      // o último sai junto com a tela, no ato 3
      const sai = i < N - 1 ? S - 0.13 : S + 0.04;
      tl.fromTo(li, { autoAlpha: 1, y: 0 }, { autoAlpha: 0, y: -52, duration: 0.12, immediateRender: false }, seg + sai);
    });

    /* Ato 3: a câmera se afasta. A tela recua e escurece aos poucos; o globo do World sobe por cima. */
    tl.to(view, { scale: 0.62, x: () => lado() * 0.35, y: () => vh() * -0.05, duration: A3, ease: 'sine.inOut' }, fim)
      .to(view, { opacity: 0.55, duration: A3 * 0.4 }, fim)
      .to(view, { opacity: 0, duration: A3 * 0.45 }, fim + A3 * 0.4)
      .to([halo, horizonte], { opacity: 0, duration: A3 * 0.8 }, fim)
      .to(indice, { opacity: 0, duration: 0.12 }, fim)
      .to({}, { duration: 0.0001 }, total);

    navigate = (i) => {
      if (!trigger) return;
      const y = trigger.start + (A1 + (i + 0.55) * S) * vh();
      const lenis = getLenis();
      if (lenis) lenis.scrollTo(y, { duration: 1.1 });
      else window.scrollTo({ top: y, behavior: 'smooth' });
    };
    requestRefresh();

    return () => {
      trigger = undefined;
      destino = () => null;
      navigate = () => {};
      tl.scrollTrigger?.kill();
      tl.kill();
      offs.forEach((f) => f());
      section.classList.remove('is-pin', 'is-sobre', 'is-oculta', 'is-cheia');
      section.style.removeProperty('--sobre');
      limpar();
    };
  });

  /* ── Celular e tablet: fluxo normal, com a tela presa no alto ────────── */
  mm.add('(max-width: 1023px)', () => {
    const cfg = PLATFORM_LIGHT.mobile;
    light.setOptions({ wavePosition: cfg.wavePosition, waveWidth: cfg.waveWidth, waveHeight: cfg.waveHeight });
    video.setVariant('mob');
    video.setOnStage(true);
    const tl = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: section, start: 'top 92%', end: 'top 12%', scrub: true } });
    tl.to(luz, { p: 1, duration: 1 }, 0);
    const offs = [
      blurInTimeline(tl, heading('.section-heading__eyebrow'), 0.42, 0.25),
      blurInTimeline(tl, heading('.section-heading__title'), 0.45, 0.28),
      blurInTimeline(tl, heading('.section-heading__lead'), 0.55, 0.35),
    ];
    const tls = temas.map((li) => {
      const p = partes(li);
      const t = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: p.titulo ?? li, start: 'top 98%', end: 'top 80%', scrub: true } });
      offs.push(blurInTimeline(t, p.titulo, 0, 0.7), blurInTimeline(t, p.texto, 0.25, 0.75));
      return t;
    });
    // o tema ativo é o último cujo título passou do meio da faixa de leitura (entre a tela presa e a base)
    let tops: number[] = [];
    let base = 0;
    let presa = Infinity;
    const lado = matchMedia('(orientation: landscape) and (max-height: 600px)');
    const escolher = (self: ScrollTrigger) => {
      const linha = self.scroll() + base + (vh() - base) * 0.62;
      let i = 0;
      tops.forEach((y, k) => y <= linha && (i = k));
      setActive(i);
      section.classList.toggle('is-presa', self.scroll() >= presa);
    };
    const st = ScrollTrigger.create({
      trigger: pin,
      start: 'top bottom',
      end: 'bottom top',
      onRefresh: (self) => {
        base = parseFloat(getComputedStyle(view).top) + (lado.matches ? 0 : view.offsetHeight);
        presa = view.parentElement!.getBoundingClientRect().top + self.scroll() - parseFloat(getComputedStyle(view).top);
        tops = temas.map((li) => (partes(li).titulo ?? li).getBoundingClientRect().top + self.scroll());
        escolher(self);
      },
      onUpdate: escolher,
    });
    requestRefresh();
    return () => {
      [tl, ...tls].forEach((t) => {
        t.scrollTrigger?.kill();
        t.kill();
      });
      st.kill();
      section.classList.remove('is-presa');
      offs.forEach((f) => f());
      limpar();
    };
  });
  cleanups.push(() => mm.revert());
  cleanups.push(pinAnchor('platform', () => destino()));

  if (dev)
    (window as unknown as { __platform: unknown }).__platform = {
      get active() {
        return active;
      },
      get trigger() {
        return trigger;
      },
      video,
      cfg: PLATFORM_LIGHT.desktop,
    };

  return () => cleanups.forEach((c) => c());
}

/** Tema claro/escuro das telas (a Platform tem os dois, escolhidos pelo usuário). */
function initThemeToggle(section: HTMLElement, onChange: (t: 'night' | 'sunrise') => void): () => void {
  const btn = section.querySelector<HTMLButtonElement>('[data-platform-theme]');
  if (!btn) return () => {};
  const onClick = () => {
    const light = btn.getAttribute('aria-pressed') !== 'true';
    btn.setAttribute('aria-pressed', String(light));
    btn.setAttribute('aria-label', light ? 'Ver as telas no tema escuro' : 'Ver as telas no tema claro');
    const label = btn.querySelector('[data-label]');
    if (label) label.textContent = light ? 'Tema escuro' : 'Tema claro';
    onChange(light ? 'sunrise' : 'night');
  };
  btn.addEventListener('click', onClick);
  return () => btn.removeEventListener('click', onClick);
}
