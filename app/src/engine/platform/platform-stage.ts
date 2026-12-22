import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Flip } from 'gsap/Flip';
import { createLightReveal, type LightReveal } from '../light/light-reveal';
import { PLATFORM_LIGHT } from '../light/presets';
import { detectCapabilities } from '../device/capabilities';
import { initialQuality } from '../particles/quality';
import { motion } from '../motion/tokens';
import { getLenis } from '../motion/lenis';

gsap.registerPlugin(ScrollTrigger, Flip);

interface Camera {
  x: number;
  y: number;
  scale: number;
}

/**
 * Palco da GAPCORE Platform: um pin com a colina de luz de abertura (diretriz, seção 4), a moldura com as
 * capturas reais e 6 passos. Cada passo: a tela entra por cima da anterior e a "câmera" (zoom/pan) se aproxima
 * da região do recurso. O marcador do passo ativo muda de lugar com Flip. O tema claro troca as capturas.
 * Movimento reduzido: sem pin (lista vertical em CSS); só o botão de tema.
 */
export function initPlatformStage({ reduced }: { reduced: boolean }): (() => void) | null {
  const section = document.querySelector<HTMLElement>('#platform');
  const pin = section?.querySelector<HTMLElement>('[data-platform-pin]');
  if (!section || !pin) return null;
  const cleanups: (() => void)[] = [];
  cleanups.push(initThemeToggle(section));
  if (reduced || !document.documentElement.classList.contains('motion')) return () => cleanups.forEach((c) => c());

  const canvas = pin.querySelector<HTMLCanvasElement>('[data-light-canvas]');
  const intro = pin.querySelector<HTMLElement>('[data-platform-intro]');
  const stage = pin.querySelector<HTMLElement>('[data-platform-stage]');
  const layersBox = pin.querySelector<HTMLElement>('[data-platform-layers]');
  const list = pin.querySelector<HTMLElement>('[data-platform-steps]');
  const marker = pin.querySelector<HTMLElement>('[data-platform-marker]');
  const layers = Array.from(pin.querySelectorAll<HTMLElement>('[data-layer]'));
  const steps = Array.from(pin.querySelectorAll<HTMLElement>('.platform__tela'));
  const buttons = Array.from(pin.querySelectorAll<HTMLElement>('[data-step]'));
  if (!canvas || !intro || !stage || !layersBox || !list || !marker || !layers.length || layers.length !== steps.length) return null;

  const choice = initialQuality(detectCapabilities());
  const dev = import.meta.env.DEV ? new URLSearchParams(location.search) : null;
  const forcedCss = !!dev && (dev.get('luz') === 'css' || dev.get('figura') === 'B3' || dev.get('figura') === 'static');
  const mode = forcedCss || choice === 'static' || choice.level === 'B3' ? 'css' : 'webgl';
  const light: LightReveal = createLightReveal(pin, canvas, { ...PLATFORM_LIGHT.options, mode });
  cleanups.push(() => light.destroy());

  const N = layers.length;
  const R = PLATFORM_LIGHT.reveal;
  const [outA, outB] = PLATFORM_LIGHT.beforeOut;
  const [inA, inB] = PLATFORM_LIGHT.afterIn;
  const proxy = { p: 0 };
  let active = -1;
  let trigger: ScrollTrigger | undefined;
  let timing = { lightLen: 1.5, stepLen: 0.9, total: 1.5 + 0.9 * N };

  // Passos viram botões (levam a rolagem até o passo).
  buttons.forEach((b, i) => {
    b.setAttribute('role', 'button');
    b.tabIndex = 0;
    b.setAttribute('aria-label', `Passo ${i + 1} de ${N}: ${b.querySelector('.platform__tela-titulo')?.textContent ?? ''}`);
  });
  const goTo = (i: number) => {
    if (!trigger) return;
    const t = (timing.lightLen + (i + 0.6) * timing.stepLen) / timing.total;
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

  // Marcador: posicionado sobre o passo ativo; a troca é animada com Flip.
  const placeMarker = (i: number) => {
    const li = steps[i];
    if (!li) return;
    Object.assign(marker.style, {
      top: `${li.offsetTop}px`,
      left: `${li.offsetLeft}px`,
      width: `${li.offsetWidth}px`,
      height: `${li.offsetHeight}px`,
    });
  };

  const setActive = (i: number) => {
    if (i === active) return;
    const prev = active;
    active = i;
    steps.forEach((li, k) => li.classList.toggle('is-active', k === i));
    buttons.forEach((b, k) => (k === i ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')));
    layers.forEach((l, k) => l.classList.toggle('is-current', k === i));
    // o texto do passo abre com transição de altura: o Flip mede depois do layout novo
    if (prev < 0) placeMarker(i);
    else {
      const state = Flip.getState(marker);
      requestAnimationFrame(() => {
        placeMarker(i);
        Flip.from(state, { duration: motion.duration.base, ease: motion.ease.out });
      });
      // acompanha a abertura do texto (transição CSS de --d-slow)
      window.setTimeout(() => placeMarker(active), 520);
    }
    syncVideo();
  };

  // Vídeo do Kanban: fontes só quando a seção chega perto; toca quando o passo fica ativo (tema escuro).
  const videos = layers.map((l) => l.querySelector<HTMLVideoElement>('video'));
  let videoReady = false;
  const loadVideos = () => {
    if (videoReady) return;
    videoReady = true;
    videos.forEach((v) => {
      if (!v) return;
      if (v.dataset.poster) v.poster = v.dataset.poster;
      for (const [type, src] of [['video/mp4', v.dataset.srcMp4], ['video/webm', v.dataset.srcWebm]] as const) {
        if (!src) continue;
        const s = document.createElement('source');
        s.type = type;
        s.src = src;
        v.appendChild(s);
      }
      v.preload = 'auto';
      v.load();
      v.addEventListener('playing', () => v.classList.add('is-playing'));
    });
  };
  const syncVideo = () => {
    const light = layersBox.dataset.theme === 'sunrise';
    videos.forEach((v, k) => {
      if (!v) return;
      if (k === active && !light && videoReady) {
        if (v.paused) {
          v.currentTime = 0;
          void v.play().catch(() => {});
        }
      } else {
        v.pause();
        v.classList.remove('is-playing');
      }
    });
  };
  const near = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        near.disconnect();
        loadVideos();
        syncVideo();
      }
    },
    { rootMargin: '100% 0px' },
  );
  near.observe(pin);
  cleanups.push(() => near.disconnect());
  const onTheme = () => syncVideo();
  section.addEventListener('platform:theme', onTheme);
  cleanups.push(() => section.removeEventListener('platform:theme', onTheme));

  /** `boost`: no celular a tela é pequena, então a câmera se aproxima mais. */
  const cameraFor = (cam: Camera, boost = 1) => {
    const c = { ...cam, scale: 1 + (cam.scale - 1) * boost + (boost > 1 ? 0.15 : 0) };
    const lim = ((c.scale - 1) / 2) * 100;
    const clamp = (v: number) => Math.max(-lim, Math.min(lim, v));
    return { scale: c.scale, xPercent: clamp(-(c.x - 0.5) * c.scale * 100), yPercent: clamp(-(c.y - 0.5) * c.scale * 100) };
  };

  const mm = gsap.matchMedia();
  mm.add({ mobile: '(max-width: 767px)', desktop: '(min-width: 768px)' }, (ctx) => {
    const cfg = ctx.conditions?.mobile ? PLATFORM_LIGHT.mobile : PLATFORM_LIGHT.desktop;
    light.setOptions({ wavePosition: cfg.wavePosition, waveWidth: cfg.waveWidth, waveHeight: cfg.waveHeight });
    timing = { lightLen: cfg.lightLength, stepLen: cfg.stepLength, total: cfg.lightLength + cfg.stepLength * N };
    const { lightLen, stepLen, total } = timing;
    const blur = `blur(${motion.reveal.blur}px)`;
    gsap.set(layers[0]!, { autoAlpha: 1 });

    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: pin,
        start: 'top top',
        end: () => `+=${total * window.innerHeight}`,
        pin: true,
        scrub: motion.light.scrub,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          const t = self.progress * total - lightLen;
          setActive(t < 0 ? 0 : Math.min(N - 1, Math.floor(t / stepLen)));
        },
      },
    });
    trigger = tl.scrollTrigger;
    const L = lightLen * R;
    tl.to(proxy, { p: 1, duration: L, onUpdate: () => light.setProgress(proxy.p) }, 0)
      .to(intro, { autoAlpha: 0, y: -motion.reveal.distance, filter: blur, duration: (outB - outA) * L }, outA * L)
      .fromTo(stage, { autoAlpha: 0, y: motion.reveal.distance, filter: blur }, { autoAlpha: 1, y: 0, filter: 'blur(0px)', duration: (inB - inA) * L }, inA * L)
      .to({}, { duration: lightLen - L }, L);

    layers.forEach((layer, i) => {
      const start = lightLen + i * stepLen;
      const targets = Array.from(layer.querySelectorAll<HTMLElement>('.platform__img, .platform__video'));
      const cam = cameraFor(JSON.parse(layer.dataset.camera ?? '{"x":0.5,"y":0.5,"scale":1}') as Camera, ctx.conditions?.mobile ? 1.35 : 1);
      // a tela nova sobe por cima da anterior (a mesma direção da luz), sem sobrepor duas telas transparentes
      if (i > 0) {
        tl.fromTo(
          layer,
          { autoAlpha: 1, clipPath: 'inset(100% 0% 0% 0%)' },
          { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.18 * stepLen, ease: 'power2.inOut' },
          start,
        );
      }
      // câmera: da tela inteira até a região do recurso
      tl.fromTo(targets, { scale: 1, xPercent: 0, yPercent: 0 }, { ...cam, duration: 0.62 * stepLen, ease: 'power1.inOut', immediateRender: false }, start + 0.2 * stepLen);
    });
    tl.to({}, { duration: 0.0001 }, total);

    return () => {
      gsap.set([intro, stage, ...layers, ...layers.flatMap((l) => Array.from(l.querySelectorAll('.platform__img, .platform__video')))], { clearProps: 'all' });
    };
  });
  cleanups.push(() => mm.revert());

  const onResize = () => active >= 0 && placeMarker(active);
  window.addEventListener('resize', onResize);
  cleanups.push(() => window.removeEventListener('resize', onResize));

  if (import.meta.env.DEV)
    (window as unknown as { __platform: unknown }).__platform = {
      get active() {
        return active;
      },
      get trigger() {
        return trigger;
      },
      light,
      goTo,
    };

  return () => cleanups.forEach((c) => c());
}

/** Tema claro/escuro das capturas (a Platform tem os dois temas, escolhidos pelo usuário). */
function initThemeToggle(section: HTMLElement): () => void {
  const btn = section.querySelector<HTMLButtonElement>('[data-platform-theme]');
  const layersBox = section.querySelector<HTMLElement>('[data-platform-layers]');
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
    if (light) swap('/night/', '/sunrise/');
    else swap('/sunrise/', '/night/');
    if (layersBox) layersBox.dataset.theme = light ? 'sunrise' : 'night';
    section.dispatchEvent(new CustomEvent('platform:theme'));
  };
  btn.addEventListener('click', onClick);
  return () => btn.removeEventListener('click', onClick);
}
