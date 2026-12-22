import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Flip } from 'gsap/Flip';
import { MotionPathPlugin } from 'gsap/MotionPathPlugin';
import { createLightReveal, type LightReveal } from '../light/light-reveal';
import { WORLD_LIGHT } from '../light/presets';
import { detectCapabilities } from '../device/capabilities';
import { initialQuality } from '../particles/quality';
import { motion } from '../motion/tokens';
import { getLenis } from '../motion/lenis';
import type { Globe, GlobeView } from './globe';

gsap.registerPlugin(ScrollTrigger, Flip, MotionPathPlugin);

interface Camera {
  x: number;
  y: number;
  scale: number;
}
interface Encaixe {
  x: number;
  y: number;
  r: number;
  lon: number;
  lat: number;
}
type Selo = 'ilustracao' | 'real' | 'ilustrativo';

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Longitude pelo caminho mais curto. */
const mixLon = (a: number, b: number, t: number) => a + ((((b - a + 540) % 360) - 180) * t);

/**
 * Palco do GAPCORE World. Um pin: a luz nasce em arco (horizonte de planeta) e o globo ILUSTRADO sobe de dentro dela
 * (passos 1 e 2, fora da moldura, com a legenda "Ilustração"). No fim do passo 2, o globo se encaixa na posição do
 * globo da captura real "Brasil" e a moldura com as telas reais assume (match cut). Passos 3 a 6: telas reais com
 * câmera, troca por baixo (wipe) e, no fim, o ponto do mapa voa até a coluna do Kanban (MotionPath).
 * Movimento reduzido / sem JS: lista vertical com o globo parado e as telas inteiras.
 */
export function initWorldStage({ reduced }: { reduced: boolean }): (() => void) | null {
  const section = document.querySelector<HTMLElement>('#world');
  const pin = section?.querySelector<HTMLElement>('[data-world-pin]');
  if (!section || !pin) return null;
  const cleanups: (() => void)[] = [];
  cleanups.push(initThemeToggle(section));
  const encaixe = JSON.parse(section.dataset.encaixe ?? '{}') as Encaixe;

  if (reduced || !document.documentElement.classList.contains('motion')) {
    cleanups.push(initStaticGlobe(section, encaixe));
    return () => cleanups.forEach((c) => c());
  }

  const lightCanvas = pin.querySelector<HTMLCanvasElement>('[data-light-canvas]');
  const intro = pin.querySelector<HTMLElement>('[data-world-intro]');
  const stage = pin.querySelector<HTMLElement>('[data-world-stage]');
  const palco = pin.querySelector<HTMLElement>('[data-world-palco]');
  const device = pin.querySelector<HTMLElement>('[data-world-device]');
  const screen = device?.querySelector<HTMLElement>('.device__screen');
  const globeCanvas = pin.querySelector<HTMLCanvasElement>('[data-world-globe]');
  const caption = pin.querySelector<HTMLElement>('[data-world-ilustracao]');
  const nota = pin.querySelector<HTMLElement>('[data-world-nota]');
  const barSelo = pin.querySelector<HTMLElement>('[data-world-bar-selo]');
  const list = pin.querySelector<HTMLElement>('[data-world-steps]');
  const marker = pin.querySelector<HTMLElement>('[data-world-marker]');
  const steps = Array.from(pin.querySelectorAll<HTMLElement>('.world__passo'));
  const buttons = Array.from(pin.querySelectorAll<HTMLElement>('[data-step]'));
  const layers = Array.from(pin.querySelectorAll<HTMLElement>('[data-world-layer]'));
  const voo = pin.querySelector<SVGSVGElement>('[data-world-voo]');
  const ponto = pin.querySelector<SVGCircleElement>('[data-world-ponto]');
  const pontoHalo = pin.querySelector<SVGCircleElement>('[data-world-ponto-halo]');
  const rastro = pin.querySelector<SVGPathElement>('[data-world-rastro]');
  const alvo = pin.querySelector<SVGCircleElement>('[data-world-alvo]');
  if (!lightCanvas || !intro || !stage || !palco || !device || !screen || !globeCanvas || !caption || !nota || !barSelo || !list || !marker)
    return null;
  if (!steps.length || !layers.length || !voo || !ponto || !pontoHalo || !rastro || !alvo) return null;

  const notas = JSON.parse(section.dataset.notas ?? '{}') as Record<Selo, string>;
  const SELOS = JSON.parse(section.dataset.selos ?? '{}') as Record<Selo, string>;

  const choice = initialQuality(detectCapabilities());
  const dev = import.meta.env.DEV ? new URLSearchParams(location.search) : null;
  const forcedCss = !!dev && (dev.get('luz') === 'css' || dev.get('figura') === 'B3' || dev.get('figura') === 'static');
  const mode = forcedCss || choice === 'static' || choice.level === 'B3' ? 'css' : 'webgl';
  const light: LightReveal = createLightReveal(pin, lightCanvas, { ...WORLD_LIGHT.options, mode });
  cleanups.push(() => light.destroy());

  const N = steps.length;
  const weights = steps.map((s) => Number(s.dataset.peso) || 1);
  const R = WORLD_LIGHT.reveal;
  const [outA, outB] = WORLD_LIGHT.beforeOut;
  const [inA, inB] = WORLD_LIGHT.afterIn;
  let timing = computeTiming(WORLD_LIGHT.desktop.lightLength, WORLD_LIGHT.desktop.stepLength);
  function computeTiming(lightLen: number, stepLen: number) {
    const starts: number[] = [];
    let acc = lightLen;
    for (const w of weights) {
      starts.push(acc);
      acc += w * stepLen;
    }
    return { lightLen, stepLen, starts, lens: weights.map((w) => w * stepLen), total: acc };
  }
  /** O encaixe com a tela real: segunda metade do passo 2. */
  const MATCH_STEP = 1;
  const matchSpan = () => {
    const s = timing.starts[MATCH_STEP]!;
    const l = timing.lens[MATCH_STEP]!;
    return { a: s + 0.5 * l, b: s + l };
  };

  let active = -1;
  let current: Selo | null = null;
  let trigger: ScrollTrigger | undefined;
  let tl: gsap.core.Timeline | undefined;

  /* ── Passos: botões, marcador (Flip), selo e nota ─────────────────────── */
  buttons.forEach((b, i) => {
    b.setAttribute('role', 'button');
    b.tabIndex = 0;
    b.setAttribute('aria-label', `Passo ${i + 1} de ${N}: ${b.querySelector('.world__passo-titulo')?.textContent ?? ''}`);
  });
  const goTo = (i: number) => {
    if (!trigger) return;
    const t = (timing.starts[i]! + 0.6 * timing.lens[i]!) / timing.total;
    const y = trigger.start + (trigger.end - trigger.start) * t;
    const lenis = getLenis();
    if (lenis) lenis.scrollTo(y, { duration: 1.2 });
    else window.scrollTo({ top: y, behavior: 'smooth' });
  };
  const onStepClick = (e: Event) => goTo(buttons.indexOf(e.currentTarget as HTMLElement));
  const onStepKey = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    goTo(buttons.indexOf(e.currentTarget as HTMLElement));
  };
  buttons.forEach((b) => {
    b.addEventListener('click', onStepClick);
    b.addEventListener('keydown', onStepKey);
  });
  cleanups.push(() =>
    buttons.forEach((b) => {
      b.removeEventListener('click', onStepClick);
      b.removeEventListener('keydown', onStepKey);
    }),
  );

  const placeMarker = (i: number) => {
    const li = steps[i];
    if (!li) return;
    Object.assign(marker.style, { top: `${li.offsetTop}px`, left: `${li.offsetLeft}px`, width: `${li.offsetWidth}px`, height: `${li.offsetHeight}px` });
  };
  const setActive = (i: number) => {
    if (i === active) return;
    const prev = active;
    active = i;
    steps.forEach((li, k) => li.classList.toggle('is-active', k === i));
    buttons.forEach((b, k) => (k === i ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')));
    if (prev < 0) placeMarker(i);
    else {
      const state = Flip.getState(marker);
      requestAnimationFrame(() => {
        placeMarker(i);
        Flip.from(state, { duration: motion.duration.base, ease: motion.ease.out });
      });
      window.setTimeout(() => placeMarker(active), 520);
    }
  };
  const setSelo = (s: Selo) => {
    if (s === current) return;
    current = s;
    nota.textContent = notas[s];
    barSelo.textContent = SELOS[s === 'ilustracao' ? 'real' : s];
    barSelo.classList.toggle('is-ilustrativo', s === 'ilustrativo');
  };

  /* ── Globo ilustrado ───────────────────────────────────────────────── */
  let globe: Globe | null = null;
  let boxes = { canvas: new DOMRect(), palco: new DOMRect(), screen: new DOMRect() };
  const measure = () => {
    globe?.resize();
    boxes = { canvas: globeCanvas.getBoundingClientRect(), palco: palco.getBoundingClientRect(), screen: screen.getBoundingClientRect() };
  };
  let drift = 0; // giro ocioso (graus), só no passo 1
  let lastTime = 0;

  const viewAt = (t: number): GlobeView => {
    const { lightLen, starts, lens } = timing;
    const c = boxes.canvas;
    const p = boxes.palco;
    const s = boxes.screen;
    // posição base: centro da área da moldura (o palco), relativo ao canvas
    const baseX = p.left - c.left + p.width * 0.5;
    const baseY = p.top - c.top + p.height * 0.5;
    const r1 = Math.min(p.height * 0.42, p.width * 0.36);
    // nascimento: sobe de dentro do arco de luz
    const born = smooth((t - 0.3 * lightLen) / (0.7 * lightLen));
    const s2 = smooth((t - starts[1]!) / (0.5 * lens[1]!));
    const { a, b } = matchSpan();
    const m = smooth((t - a) / (b - a));
    const r2 = r1 * 1.15;
    // alvo do encaixe: o globo da captura real, dentro da tela da moldura
    const tx = s.left - c.left + encaixe.x * s.width;
    const ty = s.top - c.top + encaixe.y * s.height;
    const tr = encaixe.r * s.width;
    const lon1 = -96 + 70 * smooth((t - starts[0]!) / lens[0]!) + drift * (1 - s2);
    const lat1 = 6;
    const lonB = mixLon(lon1, encaixe.lon, s2);
    const latB = mix(lat1, encaixe.lat, s2);
    const frame = smooth((t - (a + 0.45 * (b - a))) / (0.35 * (b - a)));
    return {
      cx: m > 0 ? mix(baseX, tx, m) : baseX,
      cy: mix(baseY + (1 - born) * p.height * 0.55, ty, m),
      r: mix(mix(r1 * (0.86 + 0.14 * born), r2, s2), tr, m),
      lon: lonB,
      lat: latB,
      alpha: born * (1 - smooth((t - (a + 0.8 * (b - a))) / (0.2 * (b - a)))),
      brasil: s2,
      cidade: smooth((t - (starts[1]! + 0.3 * lens[1]!)) / (0.25 * lens[1]!)),
      clip: frame > 0 ? clipTo(s.left - c.left, s.top - c.top, s.width, s.height, (1 - frame) * Math.max(c.width, c.height)) : null,
    };
  };
  const clipTo = (x: number, y: number, w: number, h: number, pad: number) => ({ x: x - pad, y: y - pad, w: w + 2 * pad, h: h + 2 * pad, radius: 0 });
  const drawGlobe = () => {
    if (!globe || !tl) return;
    const t = tl.time();
    lastTime = t;
    if (t > matchSpan().b + 0.01) {
      globe.draw({ cx: 0, cy: 0, r: 0, lon: 0, lat: 0, alpha: 0, brasil: 0, cidade: 0 });
      return;
    }
    globe.draw(viewAt(t));
  };

  // Giro ocioso no passo 1 (rAF só com a seção na tela, a aba visível e o globo à mostra)
  let raf = 0;
  let visible = false;
  let prevNow = 0;
  const spin = (now: number) => {
    raf = 0;
    if (!visible || document.hidden || !globe || !tl) return;
    const dt = prevNow ? Math.min(0.05, (now - prevNow) / 1000) : 0;
    prevNow = now;
    if (lastTime < timing.starts[1]! + timing.lens[1]! * 0.5) {
      drift += dt * 4; // 4°/s
      drawGlobe();
    }
    raf = requestAnimationFrame(spin);
  };
  const startSpin = () => {
    if (!raf) {
      prevNow = 0;
      raf = requestAnimationFrame(spin);
    }
  };
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting && !globe) void loadGlobe();
        if (e.target === pin) {
          visible = e.isIntersecting;
          if (visible) startSpin();
        }
      }
    },
    { rootMargin: '100% 0px' },
  );
  io.observe(pin);
  const onVis = () => !document.hidden && visible && startSpin();
  document.addEventListener('visibilitychange', onVis);
  cleanups.push(() => {
    io.disconnect();
    cancelAnimationFrame(raf);
    document.removeEventListener('visibilitychange', onVis);
    globe?.destroy();
  });
  let loading = false;
  async function loadGlobe() {
    if (loading) return;
    loading = true;
    try {
      // Fase 5.5: Three.js em B1/B2 com WebGL (no gl-budget), globo 2D atual como reserva (globe-select.ts)
      const { createWorldGlobe } = await import('./globe-select');
      globe = await createWorldGlobe(globeCanvas!, { dprMax: 1.5 });
      measure();
      drawGlobe();
      if (visible) startSpin();
    } catch (err) {
      // sem o globo, a seção continua: a legenda e as telas reais seguem
      console.warn('[world] globo ilustrado indisponível', err);
    }
  }

  /** `boost`: no celular a tela é pequena, então a câmera se aproxima mais. */
  const cameraFor = (cam: Camera, boost = 1) => {
    const c = { ...cam, scale: 1 + (cam.scale - 1) * boost + (boost > 1 ? 0.15 : 0) };
    const lim = ((c.scale - 1) / 2) * 100;
    const clamp = (v: number) => Math.max(-lim, Math.min(lim, v));
    return { scale: c.scale, xPercent: clamp(-(c.x - 0.5) * c.scale * 100), yPercent: clamp(-(c.y - 0.5) * c.scale * 100) };
  };

  /* ── Linha do tempo ──────────────────────────────────────────────────── */
  const mm = gsap.matchMedia();
  mm.add({ mobile: '(max-width: 767px)', desktop: '(min-width: 768px)' }, (ctx) => {
    const mobile = !!ctx.conditions?.mobile;
    const cfg = mobile ? WORLD_LIGHT.mobile : WORLD_LIGHT.desktop;
    light.setOptions({ wavePosition: cfg.wavePosition, waveWidth: cfg.waveWidth, waveHeight: cfg.waveHeight });
    timing = computeTiming(cfg.lightLength, cfg.stepLength);
    const { lightLen, starts, lens, total } = timing;
    const blur = `blur(${motion.reveal.blur}px)`;
    const proxy = { p: 0 };

    const timeline = gsap.timeline({
      defaults: { ease: 'none' },
      onUpdate: () => {
        const t = timeline.time();
        let i = 0;
        while (i < N - 1 && t >= starts[i + 1]!) i++;
        setActive(i);
        // selo/nota: a camada visível agora (antes do encaixe, a ilustração)
        const { a, b } = matchSpan();
        if (t < a + 0.8 * (b - a)) setSelo('ilustracao');
        else {
          let sel: Selo = 'real';
          for (const l of layers) if (Number(l.dataset.start) <= t) sel = (l.dataset.selo as Selo) ?? 'real';
          setSelo(sel);
        }
        drawGlobe();
      },
      scrollTrigger: {
        trigger: pin,
        start: 'top top',
        end: () => `+=${total * window.innerHeight}`,
        pin: true,
        scrub: motion.light.scrub,
        invalidateOnRefresh: true,
        onRefresh: () => {
          measure();
          drawGlobe();
        },
      },
    });
    tl = timeline;
    trigger = timeline.scrollTrigger;

    const L = lightLen * R;
    timeline
      .to(proxy, { p: 1, duration: L, onUpdate: () => light.setProgress(proxy.p) }, 0)
      .to(intro, { autoAlpha: 0, y: -motion.reveal.distance, filter: blur, duration: (outB - outA) * L }, outA * L)
      .fromTo(stage, { autoAlpha: 0, y: motion.reveal.distance, filter: blur }, { autoAlpha: 1, y: 0, filter: 'blur(0px)', duration: (inB - inA) * L }, inA * L);

    // Encaixe: a moldura aparece em volta do globo, a ilustração sai e a captura "Brasil" assume.
    const { a, b } = matchSpan();
    const mlen = b - a;
    timeline
      .fromTo(device, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.35 * mlen }, a + 0.4 * mlen)
      .to(caption, { autoAlpha: 0, duration: 0.25 * mlen }, a + 0.3 * mlen);

    // Camadas: posição de cada uma no seu passo
    const byStep = new Map<number, HTMLElement[]>();
    layers.forEach((l) => {
      const s = Number(l.dataset.passo);
      byStep.set(s, [...(byStep.get(s) ?? []), l]);
    });
    const kanban = layers[layers.length - 1]!;
    let first = true;
    for (const [s, ls] of byStep) {
      const sub = lens[s]! / ls.length;
      ls.forEach((layer, k) => {
        const st = starts[s]! + k * sub;
        const isKanban = layer === kanban;
        const img = layer.querySelector<HTMLElement>('.world__img');
        const camRaw = layer.dataset.camera ? (JSON.parse(layer.dataset.camera) as Camera) : null;
        if (first) {
          // o encaixe: a primeira tela real surge sob o globo que se apaga
          layer.dataset.start = String(a + 0.8 * mlen);
          timeline.fromTo(layer, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2 * mlen }, a + 0.72 * mlen);
          first = false;
        } else {
          const wipeAt = isKanban ? st + 0.15 * sub : st;
          layer.dataset.start = String(wipeAt);
          timeline.fromTo(
            layer,
            { autoAlpha: 1, clipPath: 'inset(100% 0% 0% 0%)' },
            { clipPath: 'inset(0% 0% 0% 0%)', duration: (isKanban ? 0.22 : 0.18) * sub, ease: 'power2.inOut' },
            wipeAt,
          );
        }
        if (camRaw && img) {
          const cam = cameraFor(camRaw, mobile ? 1.35 : 1);
          const camAt = isKanban ? st + 0.62 * sub : st + 0.2 * sub;
          const camLen = isKanban ? 0.33 * sub : 0.62 * sub;
          timeline.fromTo(img, { scale: 1, xPercent: 0, yPercent: 0 }, { ...cam, duration: camLen, ease: 'power1.inOut', immediateRender: false }, camAt);
        }
        if (isKanban) {
          // World → CRM: o ponto sai do estabelecimento no mapa e pousa na coluna "Novo lead" (MotionPath)
          const path = { path: rastro, align: rastro, alignOrigin: [0.5, 0.5] as [number, number] };
          timeline
            .set(voo, { autoAlpha: 1 }, st)
            .fromTo([ponto, pontoHalo], { scale: 0, transformOrigin: '50% 50%' }, { scale: 1, duration: 0.08 * sub, ease: 'back.out(2)' }, st)
            .fromTo(rastro, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.45 * sub, ease: 'power1.inOut' }, st + 0.08 * sub)
            .to([ponto, pontoHalo], { motionPath: path, duration: 0.45 * sub, ease: 'power1.inOut' }, st + 0.08 * sub)
            .fromTo(alvo, { scale: 0.4, autoAlpha: 1, transformOrigin: '50% 50%' }, { scale: 3.2, autoAlpha: 0, duration: 0.14 * sub, immediateRender: false }, st + 0.52 * sub)
            .to([ponto, pontoHalo, rastro], { autoAlpha: 0, duration: 0.08 * sub }, st + 0.58 * sub);
        }
      });
    }
    timeline.set(voo, { autoAlpha: 0 }, 0).to({}, { duration: 0.0001 }, total);

    measure();
    drawGlobe();
    return () => {
      tl = undefined;
      gsap.set([intro, stage, device, caption, voo, ponto, pontoHalo, rastro, alvo, ...layers, ...layers.flatMap((l) => Array.from(l.querySelectorAll('.world__img')))], {
        clearProps: 'all',
      });
    };
  });
  cleanups.push(() => mm.revert());

  const onResize = () => active >= 0 && placeMarker(active);
  window.addEventListener('resize', onResize);
  cleanups.push(() => window.removeEventListener('resize', onResize));

  if (import.meta.env.DEV)
    (window as unknown as { __world: unknown }).__world = {
      get active() {
        return active;
      },
      get trigger() {
        return trigger;
      },
      get timing() {
        return timing;
      },
      get globe() {
        return globe;
      },
      light,
      goTo,
    };

  return () => cleanups.forEach((c) => c());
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
