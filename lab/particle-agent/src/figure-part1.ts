/*!
 * GAPCORE — figura de partículas (laboratório)
 *
 * Derivado de "Particle Agent" por Ahmed Raza (@movin), licença MIT.
 * Origem: https://21st.dev/@movin/components/particle-agent (publicado em 15/12/2026)
 * Texto da licença: ver LICENSE-particle-agent.txt nesta pasta.
 *
 * Diferenças em relação ao original (ver RESULTADOS/README do laboratório):
 *  - sem React: motor TypeScript puro (createGapcoreFigure);
 *  - sem braços/mãos, "hug", oclusão e boca dirigida por fala (não usados na landing);
 *  - anéis do halo e olhos só existem se pedidos (contagem 0 = nenhum custo);
 *  - blocos de estado do shader só rodam quando o estado tem peso > 0;
 *  - simulação de molas e upload de posições param quando a figura assenta;
 *  - luz dos estados com tom violeta configurável (identidade GAPCORE);
 *  - medida do canvas em cache (scroll/resize), olhar autônomo opcional (toque);
 *  - destroy() libera buffers/programa/contexto; trata perda de contexto WebGL.
 * As formas (busto e olhos) são cópia literal do original.
 */

/* ───────────────────────────── Shapes ───────────────────────────── */

/*
 * The figure's form, as a point cloud.
 *
 * A shape is `count` points and, for each, the direction its surface faces
 * (the normal). The engine never knows what a shape *is* — it only pulls
 * particle i toward point i.
 *
 * THERE IS ONE SHAPE, ON PURPOSE. The character is always the bust. Its
 * states (listening, thinking, hearing a voice…) are light and movement
 * *within* this form, and they live in the engine's shader, not here.
 *
 * FEATURES are the exception to "the surface is all there is": small sets of
 * extra particles that sit on the bust and stay invisible until a state asks
 * for them. The eyes, at the bottom of this file, are the first.
 *
 * UNITS. One unit is one head height. +y is up, +z is toward the viewer, and
 * the figure is centred on the origin.
 *
 * NORMALS ARE THE LOOK. The renderer draws a dot bright where its normal
 * turns away from the camera (the rim) or toward the light, and nearly black
 * where it faces the viewer head-on. That is what makes the bust read as a
 * dark, glossy solid outlined in light rather than a white blob.
 */

interface Shape {
  pos: Float32Array;
  nor: Float32Array;
}

type Vec3 = [number, number, number];

/** Seeded, so every visit draws the same figure. */
function mulberry(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** Smoothstep; works with the edges in either order. */
function smooth(a: number, b: number, x: number) {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

/** A max() that rounds the crease where two profiles meet. */
function smoothMax(a: number, b: number, k: number) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + h * h * k * 0.25;
}

function normalize(v: Vec3): Vec3 {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

function collect(count: number, each: (i: number) => [Vec3, Vec3]): Shape {
  const pos = new Float32Array(count * 3);
  const nor = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const [p, n] = each(i);
    pos.set(p, i * 3);
    nor.set(n, i * 3);
  }
  return { pos, nor };
}

/* ───────────────────────────── Bust ─────────────────────────────
 *
 * The default form: a faceless head, neck and shoulders.
 *
 * It is modelled as a stack of cross-sections. For every height y there is one
 * rounded outline, `rx` wide and `rz` deep; the head is an egg, the body is a
 * neck that flares into shoulders, and the two are merged with a smooth max
 * so the jaw runs into the neck without a crease. Shoulder sections are
 * squarer than head sections (a superellipse exponent above 2), which is the
 * difference between a torso and a lens.
 *
 * To change the character's proportions, change `section()`. Everything else
 * — sampling density and normals — follows from it. (The fade at the base
 * is the renderer's, not part of the form.)
 */

/*
 * PROPORTIONS, in head heights (the head runs from y = 0 at the chin to
 * y = 1 at the crown), set against the reference silhouette:
 *
 *   head width      0.77   widest about 40% of the way down from the crown
 *   neck width      0.32   and short: about 0.2 shows below the jaw
 *   shoulder width  2.0    reached about 0.55 below the chin
 *
 * The shoulders are a straight slope, not an S-curve: a fillet where it
 * leaves the neck, a rounded corner where it turns down into the arm. An
 * S-curve flattens at both ends and reads as a coat hanger.
 */
const BUST_TOP = 1;
const BUST_BOTTOM = -1.1;
/**
 * Lifts the figure so its middle, not its chin, sits on the origin. Exported
 * because the engine's shader needs to know where the chin ended up.
 */
const BUST_LIFT = 0.05;

const NECK = 0.16;
const SHOULDER = 1.0;
/** Height at which the shoulders start to leave the neck. */
const COLLAR = -0.1;

function section(y: number) {
  // Head: an egg, widest above its middle and narrowing to the chin.
  const t = (y - 0.5) / 0.5;
  let hx = 0;
  let hz = 0;
  if (Math.abs(t) < 1) {
    const c = Math.sqrt(1 - t * t);
    hx = 0.37 * c * (1 + 0.3 * t);
    hz = 0.42 * c * (1 + 0.2 * t);
  }

  // Body: the neck, then a straight slope out to the shoulder.
  let bx = 0;
  let bz = 0;
  if (y < 0.3) {
    // The multiplier is how fast the shoulder widens as it drops: higher
    // means a flatter, higher shoulder; lower means a steeper, drooping one.
    const slope = NECK + (COLLAR - y) * 1.9;
    bx = -smoothMax(-smoothMax(NECK, slope, 0.16), -SHOULDER, 0.3);
    bz = NECK + 0.14 * smooth(COLLAR, COLLAR - 0.5, y);
  }

  return {
    // A tight blend, so the jaw stays a distinct shape in front of the neck.
    rx: smoothMax(hx, bx, 0.03),
    rz: smoothMax(hz, bz, 0.03),
    // The head sits a little forward of the spine.
    cz: -0.03 + 0.07 * smooth(-0.1, 0.25, y),
    // 2 is an ellipse; higher squares the corners off.
    n: 2 + 0.6 * smooth(COLLAR - 0.05, COLLAR - 0.55, y),
  };
}

function bustPoint(y: number, theta: number): Vec3 {
  const { rx, rz, cz, n } = section(y);
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  const e = 2 / n;
  return [
    rx * Math.sign(c) * Math.abs(c) ** e,
    y,
    cz + rz * Math.sign(s) * Math.abs(s) ** e,
  ];
}

function buildBust(count: number): Shape {
  const rand = mulberry(7);

  // Spread points by surface area, not by height: the tops of the shoulders
  // are nearly horizontal, and sampling y evenly would leave them bare.
  const STEPS = 600;
  const dy = (BUST_TOP - BUST_BOTTOM) / STEPS;
  const cdf = new Float32Array(STEPS);
  let total = 0;
  for (let i = 0; i < STEPS; i++) {
    const a = section(BUST_TOP - i * dy);
    const b = section(BUST_TOP - (i + 1) * dy);
    const girth = a.rx + a.rz + b.rx + b.rz;
    const slope = Math.hypot(dy, (b.rx + b.rz - a.rx - a.rz) / 2);
    total += girth * slope;
    cdf[i] = total;
  }

  const EPS = 0.004;

  return collect(count, () => {
    // Pick a strip by area.
    const pick = rand() * total;
    let lo = 0;
    let hi = STEPS - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cdf[mid] < pick) lo = mid + 1;
      else hi = mid;
    }
    const y = BUST_TOP - (lo + rand()) * dy;

    // Pick an angle evenly along the outline. Even steps of theta bunch up at
    // the ends of a wide, shallow section — the shoulder tips — so reject in
    // proportion to how fast the outline is moving there.
    const { rx, rz } = section(y);
    const big = Math.max(rx, rz) || 1;
    let theta = 0;
    for (let tries = 0; tries < 12; tries++) {
      theta = rand() * Math.PI * 2;
      const speed = Math.hypot(rx * Math.sin(theta), rz * Math.cos(theta));
      if (rand() * big <= speed) break;
    }

    const p = bustPoint(y, theta);

    // Normal from two tangents, by finite difference.
    const a = bustPoint(y, theta + EPS);
    const b = bustPoint(y, theta - EPS);
    const c = bustPoint(y + EPS, theta);
    const d = bustPoint(y - EPS, theta);
    const tu: Vec3 = [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const tv: Vec3 = [c[0] - d[0], c[1] - d[1], c[2] - d[2]];
    let n = normalize([
      tu[1] * tv[2] - tu[2] * tv[1],
      tu[2] * tv[0] - tu[0] * tv[2],
      tu[0] * tv[1] - tu[1] * tv[0],
    ]);
    // Point it outward (and, on the crown and shoulder tops, upward).
    const out = p[0] * n[0] + (Math.max(0, y - 0.5) + 0.05) * n[1] + (p[2] - section(y).cz) * n[2];
    if (out < 0) n = [-n[0], -n[1], -n[2]];

    p[1] += BUST_LIFT;
    return [p, n];
  });
}

/* ───────────────────────────── Eyes ─────────────────────────────
 *
 * A feature: two almond slits on the front of the head, each its own small
 * crowd of particles. The surface alone cannot draw them — an eye covers so
 * little of the bust that only a few dozen of its particles fall inside one
 * — so they get particles of their own, which the engine keeps dark until a
 * state opens the eyes.
 *
 * Positions are in the same space as the bust and lie just proud of its
 * surface, so the eyes turn and tilt with the head for free.
 */

/** Centre of the right eye (the left is its mirror) and the slit's half-size. */
const EYE = {
  x: 0.15,
  y: BUST_LIFT + 0.47,
  halfWidth: 0.066,
  halfHeight: 0.02,
};

function buildEyes(count: number): Shape {
  const rand = mulberry(83);
  return collect(count, (i) => {
    const side = i % 2 === 0 ? 1 : -1;

    // A point in an almond: full height in the middle, closing to a point at
    // each corner.
    let u = 0;
    let v = 0;
    do {
      u = rand() * 2 - 1;
      v = rand() * 2 - 1;
    } while (Math.abs(v) > (1 - u * u) ** 0.7);

    // `u` runs outward on both eyes, so the outer corners both lift.
    const x = side * (EYE.x + u * EYE.halfWidth);
    const y = EYE.y + v * EYE.halfHeight + 0.012 * u;

    // Onto the front of the head at that height.
    const { rx, rz, cz, n } = section(y - BUST_LIFT);
    const fx = Math.min(0.999, Math.abs(x) / rx);
    const depth = (1 - fx ** n) ** (1 / n);
    const z = cz + rz * depth + 0.006;

    return [[x, y, z], normalize([x / (rx * rx), 0, (rz * depth) / (rz * rz)])];
  });
}

type FigureState =
  /** At rest. */
  | "idle"
  /** The composer has focus or text in it: head dips toward it, face lifts. */
  | "listening"
  /** Working: bands of light circle the head, waves climb the body. */
  | "thinking"
  /** Searching: a slowly turning grid of latitude and longitude. */
  | "research"
  /** Reading: a beam sweeps down the front, leaving lines of text behind it. */
  | "review"
  /** Measuring: columns rise and fall through the body. */
  | "analyse"
  /** Voice mode: sound runs in through both sides of the head. */
  | "voice"
  /** Reading a document: two eyes open and flick along the lines. */
  | "reading"
  /** One ring of light circles the head. */
  | "halo"
  /** Replying aloud: a voice line moves where a mouth would be. */
  | "speaking"
  /** Something went wrong: slices of the figure slip sideways. */
  | "error"
  /** Standing by: head down, dimmed, breathing slowly. */
  | "asleep"
  /** Sending something out: particles stream off both sides of the head. */
  | "streaming";

