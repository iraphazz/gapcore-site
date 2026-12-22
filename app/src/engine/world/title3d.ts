/**
 * Título em 3D (Ajuste 5.5.4): HTML + CSS 3D, letra por letra, sem WebGL. O texto real continua no lugar dele, no
 * fluxo e lido por leitores de tela (só fica transparente); as letras são cópias aria-hidden, postas exatamente sobre
 * cada letra do original quando o título para. A quebra de linha e o kerning são os do navegador.
 *
 * Espessura: `FACES` cópias empilhadas em Z, todas em violeta escuro, e a frente branca.
 * Anel (com `back`): as letras giram num cilindro em volta do globo. Há duas camadas, uma atrás e outra na frente do
 * canvas; cada letra só aparece numa delas, e a troca acontece quando ela está de perfil, fora do disco.
 */
const FACES = 6;
const DEPTH = 0.17; // espessura, em em
/** Inclinação de repouso (graus): mostra a espessura por baixo sem deixar de ficar de frente. */
const REST_TILT = 13;
/** A mesma perspectiva de .t3d no desktop (world.css). */
const PERSPECTIVE = 2200;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export interface RingPose {
  /** Ângulo do centro do título (graus): 0 = de frente, 180 = atrás do globo. */
  phi: number;
  /** 0 = no anel; 1 = no lugar de leitura. */
  land: number;
  cx: number;
  cy: number;
  /** Raio do globo na tela: as letras passam por fora da borda dele. */
  r: number;
  alpha: number;
}

export interface Title3D {
  measure(): void;
  /** Em volta do globo. */
  ring(p: RingPose): void;
  /** Da profundidade: 0 = longe e de lado, 1 = de frente. `side` escolhe o lado do giro (1 entrada, -1 saída). */
  depth(k: number, side?: 1 | -1): void;
  hide(): void;
  /** As letras estão paradas no lugar de leitura. */
  readonly rest: boolean;
  destroy(): void;
}

interface Letter {
  /** Centro da letra, relativo ao hospedeiro, e distância ao centro do título na linha. */
  x: number;
  y: number;
  s: number;
  dy: number;
  els: HTMLElement[];
}

export function createTitle3D(source: HTMLElement, front: HTMLElement, back: HTMLElement | null = null): Title3D {
  const hosts = back ? [back, front] : [front];
  const scenes = hosts.map((h, i) => {
    const scene = document.createElement('div');
    scene.className = `t3d${back && i === 0 ? ' t3d--atras' : ''}`;
    scene.setAttribute('aria-hidden', 'true');
    const plane = document.createElement('div');
    plane.className = 't3d__plano';
    scene.append(plane);
    h.append(scene);
    return { scene, plane };
  });
  source.classList.add('tem-3d');
  let letters: Letter[] = [];
  let cx0 = 0;
  let cy0 = 0;
  let key = '';
  let rest = false;

  const measure = () => {
    key = '';
    const base = front.getBoundingClientRect();
    const cs = getComputedStyle(source);
    const size = parseFloat(cs.fontSize);
    const found: { ch: string; r: DOMRect }[] = [];
    const range = document.createRange();
    for (const node of Array.from(source.childNodes)) {
      if (node.nodeType !== Node.TEXT_NODE) continue; // o selo não entra
      const text = (node as Text).data;
      for (let i = 0; i < text.length; i++) {
        if (!text[i]!.trim()) continue;
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        found.push({ ch: text[i]!, r: range.getBoundingClientRect() });
      }
    }
    if (!found.length) return;
    const l = Math.min(...found.map((f) => f.r.left));
    const r = Math.max(...found.map((f) => f.r.right));
    const t = Math.min(...found.map((f) => f.r.top));
    const b = Math.max(...found.map((f) => f.r.bottom));
    cx0 = (l + r) / 2 - base.left;
    cy0 = (t + b) / 2 - base.top;
    const step = (size * DEPTH) / FACES;
    for (const { scene, plane } of scenes) {
      plane.replaceChildren();
      Object.assign(scene.style, { fontSize: cs.fontSize, fontWeight: cs.fontWeight, letterSpacing: '0' });
    }
    letters = found.map(({ ch, r: q }) => {
      const x = q.left + q.width / 2 - base.left;
      const y = q.top + q.height / 2 - base.top;
      const els = scenes.map(({ plane }) => {
        const el = document.createElement('span');
        el.className = 't3d__l';
        // o espaçamento negativo do original encurta a caixa medida pela direita: a letra começa na mesma borda esquerda
        Object.assign(el.style, { left: `${-q.width / 2}px`, top: `${-q.height / 2}px`, width: `${q.width}px`, height: `${q.height}px` });
        for (let f = FACES; f >= 0; f--) {
          const face = document.createElement('i');
          face.textContent = ch;
          if (f) face.style.transform = `translateZ(${(-f * step).toFixed(2)}px)`;
          else face.className = 't3d__frente';
          el.append(face);
        }
        plane.append(el);
        return el;
      });
      return { x, y, s: x - cx0, dy: y - cy0, els };
    });
  };

  const same = (k: string) => {
    if (k === key) return true;
    key = k;
    return false;
  };
  const put = (l: Letter, layer: number, tf: string) =>
    l.els.forEach((el, i) => {
      const on = i === layer;
      el.style.visibility = on ? 'inherit' : 'hidden';
      if (on) el.style.transform = tf;
    });
  const scene = (alpha: number, ox: number, oy: number) => {
    scenes.forEach(({ scene: s }, i) => {
      s.style.visibility = alpha > 0.004 ? 'visible' : 'hidden';
      s.style.opacity = (back && i === 0 ? alpha * 0.6 : alpha).toFixed(3);
      s.style.perspectiveOrigin = `${ox.toFixed(1)}px ${oy.toFixed(1)}px`;
    });
  };
  const FRONT = scenes.length - 1;

  return {
    measure,
    ring({ phi, land, cx, cy, r: globo, alpha }) {
      rest = land >= 1 && alpha >= 1;
      if (same(`r${[phi, land, cx, cy, globo, alpha].map((v) => v.toFixed(3))}`)) return;
      if (alpha <= 0.004) return scene(0, cx, cy);
      scene(alpha, mix(cx, cx0, land), mix(cy, cy0, land));
      // de perfil (90°) a letra está mais longe e a perspectiva a encolhe: o raio compensa, e ela contorna o disco
      const r = (1.07 * globo * PERSPECTIVE) / Math.max(400, PERSPECTIVE - 1.07 * globo);
      for (const l of letters) {
        const a = (phi * Math.PI) / 180 + l.s / r;
        const c = Math.cos(a);
        const u = smooth(land);
        const x = mix(cx + r * Math.sin(a), l.x, u);
        const y = mix(cy + l.dy + globo * 0.24 * c, l.y, u);
        const z = mix(r * (c - 1), 0, u);
        const ry = ((a * 180) / Math.PI) * (1 - u);
        put(l, c < 0 && u < 0.5 ? 0 : FRONT, `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,${z.toFixed(2)}px) rotateY(${ry.toFixed(2)}deg) rotateX(${(REST_TILT * u).toFixed(2)}deg)`);
      }
    },
    depth(k, side = 1) {
      rest = k >= 1;
      if (same(`d${k.toFixed(4)}${side}`)) return;
      if (k <= 0.004) return scene(0, cx0, cy0);
      scene(smooth(k * 1.8), cx0, cy0);
      const n = letters.length;
      letters.forEach((l, i) => {
        const at = (side > 0 ? i : n - 1 - i) / Math.max(1, n - 1);
        const u = smooth((k - at * 0.35) / 0.65);
        put(l, FRONT, `translate3d(${l.x.toFixed(2)}px,${l.y.toFixed(2)}px,${((u - 1) * 620).toFixed(1)}px) rotateY(${((u - 1) * 82 * side).toFixed(2)}deg) rotateX(${REST_TILT}deg)`);
      });
    },
    hide() {
      rest = false;
      if (!same('off')) scene(0, 0, 0);
    },
    get rest() {
      return rest;
    },
    destroy() {
      scenes.forEach(({ scene: s }) => s.remove());
      source.classList.remove('tem-3d');
    },
  };
}
