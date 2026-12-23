/**
 * Título em 3D (Ajuste 5.5.4): HTML + CSS 3D, letra por letra, sem WebGL. O texto real continua no lugar dele, no
 * fluxo e lido por leitores de tela (só fica transparente); as letras são cópias aria-hidden, postas exatamente sobre
 * cada letra do original quando o título para. A quebra de linha e o kerning são os do navegador.
 *
 * Espessura: `FACES` cópias empilhadas em Z, todas em violeta escuro, e a frente branca.
 * Anel (com `back`): as letras giram num cilindro em volta do globo. Há duas camadas, uma atrás e outra na frente do
 * canvas; cada letra só aparece numa delas, e a troca acontece quando ela está de perfil, fora do disco.
 *
 * Movimento contínuo (Ajuste 5.6): `live()`, chamado pelo rAF da cena, soma à pose atual uma onda lenta, um brilho e o
 * giro pelo mouse. Só com o título parado, à vista; ao sair do repouso, a soma se desfaz em ~0,2 s.
 */
const FACES = 6;
const DEPTH = 0.24; // espessura, em em
/** Pose de repouso (graus): inclinação e giro lateral, que mostram a base e a lateral esquerda das letras. */
const REST_TILT = 13;
const REST_TURN = 14;
/** Onda: período (s), parte do período que uma letra leva para ir e voltar, atraso da última letra; graus e em. */
const ONDA = { periodo: 5.2, pulso: 0.42, atraso: 0.4, giro: 9, sobe: 4, avanca: 0.13 };
/** Brilho: a cada `periodo` s, atravessa o título em `duracao` s. */
const BRILHO = { periodo: 7.5, espera: 1.4, duracao: 1.7 };
/** Giro máximo pelo mouse (graus), somando os dois eixos: < 6. */
const MOUSE = { x: 5, y: 3 };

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
  /** Um quadro do movimento contínuo (`now` em ms). */
  live(now: number): void;
  /** Posição do mouse na cena, de -1 a 1 em cada eixo. */
  point(x: number, y: number): void;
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
  /** Borda esquerda no título (px): o brilho é contínuo de uma letra para a outra. */
  left: number;
  /** 0 = primeira letra, 1 = última. */
  at: number;
  /** Pose dada pela rolagem e o que o movimento contínuo soma a ela. */
  layer: number;
  pose: [x: number, y: number, z: number, ry: number, rx: number];
  soma: [z: number, ry: number, rx: number];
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
  let size = 16;
  let width = 1;
  let perspective = 2200; // a de .t3d em world.css
  // movimento contínuo
  let amp = 0;
  let t = 0;
  let last = 0;
  let onScreen = true;
  let shining = false;
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  const io = new IntersectionObserver((e) => (onScreen = e[e.length - 1]!.isIntersecting));
  io.observe(source);

  const measure = () => {
    key = '';
    const base = front.getBoundingClientRect();
    const cs = getComputedStyle(source);
    size = parseFloat(cs.fontSize);
    perspective = parseFloat(getComputedStyle(scenes[0]!.scene).perspective) || perspective;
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
    const top = Math.min(...found.map((f) => f.r.top));
    const b = Math.max(...found.map((f) => f.r.bottom));
    cx0 = (l + r) / 2 - base.left;
    cy0 = (top + b) / 2 - base.top;
    width = r - l;
    const step = (size * DEPTH) / FACES;
    for (const { scene, plane } of scenes) {
      plane.replaceChildren();
      Object.assign(scene.style, { fontSize: cs.fontSize, fontWeight: cs.fontWeight, fontFamily: cs.fontFamily, letterSpacing: '0' });
      plane.style.transformOrigin = `${cx0}px ${cy0}px`;
    }
    letters = found.map(({ ch, r: q }, i) => {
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
      return { x, y, s: x - cx0, dy: y - cy0, els, left: q.left - l, at: i / Math.max(1, found.length - 1), layer: 0, pose: [x, y, 0, 0, 0], soma: [0, 0, 0] };
    });
  };

  const FRONT = scenes.length - 1;
  const same = (k: string) => {
    if (k === key) return true;
    key = k;
    return false;
  };
  const write = (l: Letter) => {
    const [x, y, z, ry, rx] = l.pose;
    const [dz, dry, drx] = l.soma;
    // quem avança cresce a partir do centro da perspectiva: a correção mantém a letra no mesmo ponto da tela
    const k = 1 - dz / perspective;
    const el = l.els[l.layer]!;
    el.style.transform = `translate3d(${(cx0 + (x - cx0) * k).toFixed(2)}px,${(cy0 + (y - cy0) * k).toFixed(2)}px,${(z + dz).toFixed(2)}px) rotateY(${(ry + dry).toFixed(2)}deg) rotateX(${(rx + drx).toFixed(2)}deg)`;
  };
  const put = (l: Letter, layer: number, ...pose: Letter['pose']) => {
    l.els.forEach((el, i) => (el.style.visibility = i === layer ? 'inherit' : 'hidden'));
    l.layer = layer;
    l.pose = pose;
    write(l);
  };
  /** Giro de repouso, descontada a direção do olhar: a lateral aparece igual da primeira à última letra. */
  const turn = (l: Letter) => REST_TURN - (Math.atan(l.s / perspective) * 180) / Math.PI;
  const shine = (on: boolean) => {
    if (on === shining) return;
    shining = on;
    scenes[FRONT]!.scene.classList.toggle('is-brilho', on);
  };
  const scene = (alpha: number, ox: number, oy: number) => {
    scenes.forEach(({ scene: s }, i) => {
      s.style.visibility = alpha > 0.004 ? 'visible' : 'hidden';
      s.style.opacity = (back && i === 0 ? alpha * 0.6 : alpha).toFixed(3);
      s.style.perspectiveOrigin = `${ox.toFixed(1)}px ${oy.toFixed(1)}px`;
    });
  };

  return {
    measure,
    ring({ phi, land, cx, cy, r: globo, alpha }) {
      rest = land >= 1 && alpha >= 1;
      if (same(`r${[phi, land, cx, cy, globo, alpha].map((v) => v.toFixed(3))}`)) return;
      if (alpha <= 0.004) return scene(0, cx, cy);
      scene(alpha, mix(cx, cx0, land), mix(cy, cy0, land));
      // de perfil (90°) a letra está mais longe e a perspectiva a encolhe: o raio compensa, e ela contorna o disco
      const r = (1.07 * globo * perspective) / Math.max(400, perspective - 1.07 * globo);
      for (const l of letters) {
        const a = (phi * Math.PI) / 180 + l.s / r;
        const c = Math.cos(a);
        const u = smooth(land);
        const x = mix(cx + r * Math.sin(a), l.x, u);
        const y = mix(cy + l.dy + globo * 0.24 * c, l.y, u);
        const z = mix(r * (c - 1), 0, u);
        const ry = mix((a * 180) / Math.PI, turn(l), u);
        put(l, c < 0 && u < 0.5 ? 0 : FRONT, x, y, z, ry, REST_TILT * u);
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
        put(l, FRONT, l.x, l.y, (u - 1) * 620, turn(l) * u + (u - 1) * 82 * side, REST_TILT);
      });
    },
    hide() {
      rest = false;
      if (!same('off')) scene(0, 0, 0);
    },
    point(x, y) {
      mouse.tx = x;
      mouse.ty = y;
    },
    live(now) {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      const on = rest && onScreen;
      if (!on && amp === 0) return;
      const start = amp === 0;
      amp += ((on ? 1 : 0) - amp) * (1 - Math.exp(-dt * (on ? 2.2 : 14)));
      if (!on && amp < 0.004) amp = 0;
      if (start) t = 0;
      t += dt;
      for (const l of letters) {
        const f = (((t / ONDA.periodo - l.at * ONDA.atraso) % 1) + 1) % 1;
        const w = t / ONDA.periodo > l.at * ONDA.atraso && f < ONDA.pulso ? Math.sin((f / ONDA.pulso) * Math.PI) ** 2 : 0;
        l.soma = [ONDA.avanca * size * w * amp, ONDA.giro * w * amp, -ONDA.sobe * w * amp];
        write(l);
      }
      // brilho: uma faixa de luz violeta que passa pela frente das letras
      const b = ((t - BRILHO.espera) % BRILHO.periodo) / BRILHO.duracao;
      const passa = on && t > BRILHO.espera && b < 1;
      if (passa) for (const l of letters) l.els[FRONT]!.style.setProperty('--brilho', `${(mix(-1.6 * size, width + 1.6 * size, smooth(b)) - l.left - 1.5 * size).toFixed(1)}px`);
      shine(passa);
      // mouse (só "GAPCORE World" recebe point())
      mouse.x += (mouse.tx - mouse.x) * (1 - Math.exp(-dt * 5));
      mouse.y += (mouse.ty - mouse.y) * (1 - Math.exp(-dt * 5));
      const mx = mouse.x * MOUSE.x * amp;
      const my = mouse.y * MOUSE.y * amp;
      scenes[FRONT]!.plane.style.transform = Math.abs(mx) + Math.abs(my) > 0.005 ? `rotateY(${mx.toFixed(3)}deg) rotateX(${(-my).toFixed(3)}deg)` : '';
    },
    get rest() {
      return rest;
    },
    destroy() {
      io.disconnect();
      scenes.forEach(({ scene: s }) => s.remove());
      source.classList.remove('tem-3d');
    },
  };
}
