/**
 * Vídeos da Platform (Ajuste 5.5.3): gravações reais do produto que rodam sozinhas, em repetição. A rolagem só escolhe o
 * TEMA; nunca o tempo nem o enquadramento do vídeo.
 *
 *  - Um vídeo por vez. Os outros ficam pausados, e o que volta recomeça do início.
 *  - Rede: nada antes de prepare() (a seção chegando perto). Aí vêm os 6 posters (primeiro quadro de cada vídeo) e o
 *    vídeo do tema ativo; quando ele pode tocar, o do tema seguinte. Só o tema de cor e o tamanho em uso.
 *  - Troca: a camada nova aparece com o poster, já decodificado, e o vídeo entra por cima quando tem um quadro pronto. O
 *    poster é igual ao primeiro quadro, então não há salto e nunca há quadro preto.
 *  - `still` (economia de dados): só os posters.
 */
export type Tom = 'night' | 'sunrise';
export type Variante = 'desk' | 'mob';

export interface PlatformVideo {
  readonly active: number;
  prepare(): void;
  setActive(i: number): void;
  /** A moldura está em cena (a seção decide); fora da tela o próprio módulo já pausa. */
  setOnStage(on: boolean): void;
  setTone(t: Tom): void;
  setVariant(v: Variante): void;
  destroy(): void;
}

interface Item {
  id: string;
  layer: HTMLElement;
  img: HTMLImageElement;
  video: HTMLVideoElement | null;
}

const BASE = '/media/platform/videos';
/** Rolando depressa, os temas de passagem mostram só o poster: o vídeo só é pedido se o tema ficar. */
const SETTLE_MS = 140;

export function createPlatformVideo(box: HTMLElement, button: HTMLButtonElement | null, { still = false }: { still?: boolean } = {}): PlatformVideo {
  const items: Item[] = Array.from(box.querySelectorAll<HTMLElement>('[data-layer]')).map((layer) => ({
    id: layer.dataset.layer!,
    layer,
    img: layer.querySelector('img')!,
    video: null,
  }));
  let active = 0;
  let tone: Tom = 'night';
  let variant: Variante = 'desk';
  let prepared = false;
  let onStage = false;
  let inView = false;
  let paused = false; // escolha da pessoa: vale para todos os temas
  let blocked = false; // o navegador recusou a reprodução automática
  let timer = 0;

  const file = (it: Item, ext: string) => `${BASE}/${tone}/${it.id}-${variant}.${ext}`;
  const label = button?.querySelector<HTMLElement>('[data-label]');
  const paintButton = () => {
    if (!button) return;
    const stopped = paused || blocked;
    button.dataset.estado = stopped ? 'parado' : 'rodando';
    button.setAttribute('aria-label', stopped ? 'Reproduzir os vídeos' : 'Pausar os vídeos');
    if (label) label.textContent = stopped ? 'Reproduzir' : 'Pausar';
  };
  if (button) button.hidden = still;

  const setPosters = () =>
    items.forEach((it) => {
      const src = file(it, 'webp');
      if (it.img.getAttribute('src') !== src) it.img.src = src;
    });

  const drop = (it: Item) => {
    if (!it.video) return;
    it.video.pause();
    it.video.removeAttribute('src');
    it.video.replaceChildren();
    it.video.load(); // solta o arquivo e o decodificador
    it.video.remove();
    it.video = null;
  };

  /** Cria o <video> com as duas fontes: AV1 (WebM) e H.264 (MP4) para quem não toca AV1. */
  const ensure = (it: Item): HTMLVideoElement => {
    if (it.video) return it.video;
    const v = document.createElement('video');
    v.className = 'platform__video';
    v.muted = true;
    v.loop = true;
    v.playsInline = true;
    v.preload = 'auto';
    v.disablePictureInPicture = true;
    v.tabIndex = -1;
    v.setAttribute('aria-hidden', 'true'); // a descrição é o alt do poster
    for (const [type, ext] of [['video/webm; codecs="av01.0.08M.08"', 'webm'], ['video/mp4', 'mp4']] as const) {
      const s = document.createElement('source');
      s.type = type;
      s.src = file(it, ext);
      v.appendChild(s);
    }
    // só aparece com um quadro do começo já na tela
    v.addEventListener('playing', () => {
      const show = () => it.video === v && items[active] === it && v.classList.add('is-playing');
      if ('requestVideoFrameCallback' in v) v.requestVideoFrameCallback(show);
      else show();
    });
    it.layer.appendChild(v);
    it.video = v;
    return v;
  };

  const next = () => {
    const it = items[(active + 1) % items.length]!;
    if (active < items.length - 1 && !it.video) ensure(it);
  };

  const canRun = () => prepared && !still && onStage && inView && !document.hidden && !paused;
  const sync = () => {
    items.forEach((it, i) => i !== active && it.video && !it.video.paused && it.video.pause());
    const it = items[active]!;
    if (!canRun()) {
      it.video?.pause();
      return;
    }
    // rede lenta: o download de um tema que já passou não disputa com o atual (o seguinte continua)
    items.forEach((o, i) => i !== active && i !== active + 1 && o.video && o.video.readyState < 4 && drop(o));
    const v = ensure(it);
    if (v.readyState >= 4) next();
    else v.addEventListener('canplaythrough', () => items[active] === it && next(), { once: true });
    if (!v.paused) return;
    v.play().then(
      () => {
        blocked = false;
        paintButton();
        if (items[active] !== it || !canRun()) v.pause();
      },
      (err: DOMException) => {
        if (err.name !== 'NotAllowedError') return; // AbortError: trocou de tema antes de começar
        blocked = true;
        paintButton();
      },
    );
  };

  const later = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(sync, SETTLE_MS);
  };

  const show = (prev: number) => {
    items.forEach((it, i) => {
      it.layer.classList.toggle('is-current', i === active);
      it.layer.classList.toggle('is-prev', i === prev && i !== active);
    });
  };

  const rewind = (it: Item) => {
    if (!it.video) return;
    it.video.classList.remove('is-playing'); // o poster cobre até o quadro inicial voltar
    if (it.video.currentTime > 0) it.video.currentTime = 0;
  };

  const io = new IntersectionObserver((e) => {
    inView = e[e.length - 1]!.isIntersecting;
    sync();
  });
  io.observe(box);
  const onVis = () => sync();
  document.addEventListener('visibilitychange', onVis);
  const onButton = () => {
    if (blocked) {
      blocked = false;
      paused = false;
    } else paused = !paused;
    paintButton();
    sync();
  };
  button?.addEventListener('click', onButton);
  paintButton();
  show(-1);

  /** Outro tema de cor ou tamanho: os arquivos antigos saem e o tema ativo recomeça. */
  const reload = () => {
    if (!prepared) return;
    items.forEach(drop);
    setPosters();
    sync();
  };

  return {
    get active() {
      return active;
    },
    prepare() {
      if (prepared) return;
      prepared = true;
      setPosters();
      if (!still) ensure(items[active]!);
      sync();
    },
    setActive(i) {
      if (i === active || !items[i]) return;
      const prev = active;
      active = i;
      items[prev]!.video?.pause(); // o quadro parado fica embaixo durante a fusão
      rewind(items[i]!);
      show(prev);
      later();
    },
    setOnStage(on) {
      if (on === onStage) return;
      onStage = on;
      sync();
    },
    setTone(t) {
      if (t === tone) return;
      tone = t;
      reload();
    },
    setVariant(v) {
      if (v === variant) return;
      variant = v;
      reload();
    },
    destroy() {
      window.clearTimeout(timer);
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      button?.removeEventListener('click', onButton);
      items.forEach(drop);
    },
  };
}
