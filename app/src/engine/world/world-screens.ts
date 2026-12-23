import { gsap } from 'gsap';

/**
 * Telas reais do World (passos 3 a 6). Quem manda é `show(k)`: a tela, o selo e o ponto do voo saem sempre do mesmo
 * número. A troca e o zoom rodam por tempo, uma vez, ao entrar na tela; a rolagem só escolhe qual é.
 * Celular: enquadramento fixo por tela (`mob`), sem zoom.
 */
export interface Camera {
  /** Centro do foco na captura (0–1) e aproximação (1 = a captura cobre a moldura). */
  x: number;
  y: number;
  scale: number;
}
interface Ponto {
  x: number;
  y: number;
}
export interface Screens {
  /** Baixa e decodifica as capturas antes de a cena chegar, uma por vez: a troca de tela não trava a rolagem. */
  prepare(): void;
  /** Mostra a tela k. `flow` = false: troca direta, sem animação (tela ainda coberta pelo globo). */
  show(k: number, flow?: boolean): void;
  setMobile(on: boolean): void;
  measure(): void;
  /** Onde um ponto da captura k (0–1) aparece no enquadramento de abertura, em px da tela da moldura, e a largura da imagem. */
  place(k: number, p: Ponto): { x: number; y: number; w: number };
  readonly current: number;
  destroy(): void;
}
const RATIO = 1440 / 900;
const FULL: Camera = { x: 0.5, y: 0.5, scale: 1 };

export function createScreens(box: HTMLElement, voo: { de: Ponto; ate: Ponto; curva: Ponto[]; mob: Camera }): Screens | null {
  const layers = Array.from(box.querySelectorAll<HTMLElement>('[data-world-layer]'));
  const svg = box.querySelector<SVGSVGElement>('[data-world-voo]');
  const rastro = box.querySelector<SVGPathElement>('[data-world-rastro]');
  const ponto = box.querySelector<SVGCircleElement>('[data-world-ponto]');
  const halo = box.querySelector<SVGCircleElement>('[data-world-ponto-halo]');
  const alvo = box.querySelector<SVGCircleElement>('[data-world-alvo]');
  if (!layers.length || !svg || !rastro || !ponto || !halo || !alvo) return null;
  const imgs = layers.map((l) => l.querySelector<HTMLElement>('.world__img')!);
  const read = (l: HTMLElement, k: 'camera' | 'mob') => (l.dataset[k] ? (JSON.parse(l.dataset[k]!) as Camera) : null);
  const cams = layers.map((l) => ({ desk: read(l, 'camera'), mob: read(l, 'mob') ?? FULL }));
  const LAST = layers.length - 1;
  let mobile = false;
  let current = -1;
  let w = 1;
  let h = 1;
  let tl: gsap.core.Timeline | null = null;

  /** Posição da captura (cobrindo a moldura) para um foco: nunca mostra além da borda da imagem. */
  const frame = (c: Camera) => {
    const iw = Math.max(w, h * RATIO) * c.scale;
    const ih = iw / RATIO;
    return { x: Math.min(0, Math.max(w - iw, w / 2 - c.x * iw)), y: Math.min(0, Math.max(h - ih, h / 2 - c.y * ih)), w: iw };
  };
  const base = () => Math.max(w, h * RATIO);
  const pose = (c: Camera) => {
    const f = frame(c);
    return { x: f.x, y: f.y, scale: f.w / base() };
  };
  const opening = (k: number) => (mobile ? cams[k]!.mob : FULL);
  const final = (k: number) => (mobile ? cams[k]!.mob : (cams[k]!.desk ?? FULL));
  const place = (k: number, p: Ponto) => {
    const f = frame(opening(k));
    return { x: f.x + p.x * f.w, y: f.y + (p.y * f.w) / RATIO, w: f.w };
  };

  const hideVoo = () => gsap.set(svg, { autoAlpha: 0 });
  const settle = (k: number) => {
    layers.forEach((l, i) => gsap.set(l, { autoAlpha: i === k ? 1 : 0, zIndex: i === k ? 1 : 0, clipPath: 'none' }));
    hideVoo();
  };

  /** O ponto sai do estabelecimento no mapa, no enquadramento em que o mapa está, e pousa no card de exemplo do Kanban. */
  const fly = (t: gsap.core.Timeline, de: { x: number; y: number; scale: number }) => {
    const a = { x: de.x + voo.de.x * base() * de.scale, y: de.y + (voo.de.y * base() * de.scale) / RATIO };
    const b = place(LAST, voo.ate);
    const [c1, c2] = voo.curva.map((c) => ({ x: a.x + (b.x - a.x) * c.x, y: a.y - h * c.y }));
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    rastro.setAttribute('d', `M${a.x} ${a.y} C${c1!.x} ${c1!.y} ${c2!.x} ${c2!.y} ${b.x} ${b.y}`);
    const len = rastro.getTotalLength();
    const go = {
      v: 0,
      get p() {
        return this.v;
      },
      set p(v: number) {
        this.v = v;
        const q = rastro.getPointAtLength(v * len);
        for (const c of [ponto, halo]) {
          c.setAttribute('cx', q.x.toFixed(1));
          c.setAttribute('cy', q.y.toFixed(1));
        }
        rastro.style.strokeDashoffset = String(1 - v);
      },
    };
    go.p = 0;
    alvo.setAttribute('cx', String(b.x));
    alvo.setAttribute('cy', String(b.y));
    const r = Math.max(5, w * 0.0062);
    t.set(svg, { autoAlpha: 1 }, 0)
      .set([rastro, ponto, halo], { opacity: 1 }, 0)
      .set(alvo, { opacity: 0 }, 0)
      .fromTo(ponto, { attr: { r: 0 } }, { attr: { r }, duration: 0.3, ease: 'back.out(2)' }, 0)
      .fromTo(halo, { attr: { r: 0 } }, { attr: { r: r * 2.4 }, duration: 0.3 }, 0)
      .to(go, { p: 1, duration: 1.1, ease: 'power1.inOut' }, 0.3)
      .fromTo(alvo, { attr: { r }, opacity: 1 }, { attr: { r: r * 4 }, opacity: 0, duration: 0.6, ease: 'power2.out', immediateRender: false }, 1.4)
      .to([rastro, ponto, halo], { opacity: 0, duration: 0.35 }, 1.65)
      .set(svg, { autoAlpha: 0 }, 2.1);
  };

  const show = (k: number, flow = true) => {
    if (k === current) return;
    const prev = current;
    current = k;
    tl?.kill();
    tl = null;
    hideVoo();
    if (!flow || prev < 0) {
      settle(k);
      gsap.set(imgs[k]!, pose(flow ? final(k) : opening(k)));
      return;
    }
    const kanban = k === LAST && k > prev;
    // num salto direto para o Kanban, a tela de baixo é a do estabelecimento no mapa, de onde o ponto parte
    const under = kanban ? LAST - 1 : prev;
    if (kanban && under !== prev) gsap.set(imgs[under]!, pose(final(under)));
    layers.forEach((l, i) => gsap.set(l, { autoAlpha: i === k || i === under ? 1 : 0, zIndex: i === k ? 2 : i === under ? 1 : 0, clipPath: 'none' }));
    gsap.set(imgs[k]!, pose(opening(k)));
    const t = gsap.timeline({ onComplete: () => settle(k) });
    tl = t;
    if (k > prev) {
      // celular: a tela mostrava o card do estabelecimento; ela anda até o ponto do mapa antes de o voo começar
      const anda = kanban && mobile ? 0.45 : 0;
      const at = kanban ? 0.45 + anda : 0;
      t.fromTo(layers[k]!, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.55, ease: 'power2.inOut' }, at);
      if (kanban) {
        const m = imgs[under]!;
        const de = mobile ? pose(voo.mob) : { x: Number(gsap.getProperty(m, 'x')), y: Number(gsap.getProperty(m, 'y')), scale: Number(gsap.getProperty(m, 'scaleX')) };
        if (mobile) t.to(m, { ...de, duration: anda, ease: 'power2.inOut' }, 0);
        const v = gsap.timeline();
        fly(v, de);
        t.add(v, anda);
      }
    } else t.fromTo(layers[k]!, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3, ease: 'none' }, 0);
    if (!mobile && cams[k]!.desk) t.to(imgs[k]!, { ...pose(final(k)), duration: 1.5, ease: 'power2.inOut' }, kanban ? 2.05 : 0.45);
  };

  const prepare = async () => {
    for (const m of imgs) {
      const img = m.querySelector('img');
      if (!img) continue;
      img.loading = 'eager';
      await img.decode().catch(() => {});
    }
  };

  return {
    prepare: () => void prepare(),
    show,
    place,
    setMobile(on) {
      mobile = on;
    },
    measure() {
      w = box.clientWidth || 1;
      h = box.clientHeight || 1;
      imgs.forEach((m) => gsap.set(m, { width: base(), height: base() / RATIO }));
      if (current < 0) return;
      tl?.kill();
      tl = null;
      settle(current);
      imgs.forEach((m, i) => gsap.set(m, pose(i === current ? final(i) : opening(i))));
    },
    get current() {
      return current;
    },
    destroy() {
      tl?.kill();
      gsap.set([...layers, ...imgs, svg], { clearProps: 'all' });
      current = -1;
    },
  };
}
