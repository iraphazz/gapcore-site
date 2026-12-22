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

const PATTERNS = {
  listening: "uListen",
  thinking: "uThink",
  research: "uGrid",
  review: "uRows",
  analyse: "uBars",
  voice: "uVoice",
  reading: "uEyes",
  halo: "uHalo",
  speaking: "uSpeak",
  error: "uGlitch",
  asleep: "uSleep",
  streaming: "uShed",
} as const;

type PatternState = keyof typeof PATTERNS;

/**
 * How the head is held in a state: extra yaw, pitch and roll in radians
 * (positive pitch looks down, positive roll tips the crown to the viewer's
 * left), and how much of the pointer-following survives.
 */
const POSE: Partial<Record<FigureState, { yaw: number; pitch: number; roll: number; follow: number }>> = {
  // Looks down at what is being typed.
  listening: { yaw: 0, pitch: 0.16, roll: 0, follow: 0.5 },
  // Looks up and away, the way people do.
  thinking: { yaw: 0.34, pitch: -0.16, roll: 0, follow: 0.15 },
  // Faces you squarely so both ears show, head cocked a little: attentive.
  voice: { yaw: 0, pitch: 0.05, roll: 0.12, follow: 0.2 },
  // Head down a little, over the page.
  reading: { yaw: 0, pitch: 0.1, roll: 0, follow: 0.45 },
  // Chin up a touch, under the ring.
  halo: { yaw: 0, pitch: -0.06, roll: 0, follow: 0.6 },
  // Knocked a little off true.
  error: { yaw: 0, pitch: 0.04, roll: -0.1, follow: 0.3 },
  // Head dropped forward and to one side.
  asleep: { yaw: 0, pitch: 0.34, roll: 0.1, follow: 0 },
  // Turned part-way, so one stream comes toward you.
  streaming: { yaw: 0.25, pitch: -0.04, roll: 0, follow: 0.3 },
};
const REST = { yaw: 0, pitch: 0, roll: 0, follow: 1 };

/* ───────────────────────── Shader (versão enxuta) ─────────────────────────
 * Os blocos de cada estado são os do original, com o mesmo efeito visual.
 * Mudanças: cada bloco roda só quando o peso do estado é > 0; braços, "hug",
 * oclusão e boca por fala foram retirados; a luz dos estados recebe o tom
 * uTint (violeta), na proporção uTintAmount.
 */
const VERT = `
attribute vec3 aPos;
attribute vec3 aNor;
attribute vec3 aSeed;
attribute float aKind;  // 0: superfície. 1: olho. 2: anel do halo.

uniform vec2 uCenter;
uniform vec2 uScale;
uniform float uSize;
uniform float uTime;
uniform vec2 uBody;
uniform vec2 uHead;
uniform float uRoll;
uniform vec3 uPointer;
uniform vec2 uRipple;

uniform float uListen;
uniform float uThink;
uniform float uGrid;
uniform float uRows;
uniform float uBars;
uniform float uVoice;
uniform float uEyes;
uniform float uHalo;
uniform float uHaloStyle;
uniform float uSpeak;
uniform float uGlitch;
uniform float uSleep;
uniform float uShed;
uniform float uLevel;
uniform float uDensity;
uniform vec3 uTint;
uniform float uTintAmount;

varying float vAlpha;
varying vec3 vColor;

const float CAMERA = 5.0;
const float CHIN = ${BUST_LIFT.toFixed(3)};
const vec2 EYE = vec2(${EYE.x.toFixed(3)}, ${EYE.y.toFixed(3)});
const vec2 EYE_HALF = vec2(${EYE.halfWidth.toFixed(3)}, ${EYE.halfHeight.toFixed(3)});

float hash(float n) {
  return fract(sin(n * 12.9898) * 43758.5453);
}

vec3 turn(vec3 v, vec2 by) {
  float cy = cos(by.x);
  float sy = sin(by.x);
  float cp = cos(by.y);
  float sp = sin(by.y);
  vec3 a = vec3(cy * v.x + sy * v.z, v.y, -sy * v.x + cy * v.z);
  return vec3(a.x, cp * a.y - sp * a.z, sp * a.y + cp * a.z);
}

void main() {
  vec3 n0 = normalize(aNor + 0.0001);

  float surface = 1.0 - step(0.5, aKind);
  float isEye = step(0.5, aKind) * (1.0 - step(1.5, aKind));
  float isRing = step(1.5, aKind);

  float hy = aPos.y - CHIN;
  float head = smoothstep(0.08, 0.26, hy);
  float front = smoothstep(0.0, 0.6, n0.z);
  float around = atan(aPos.x, aPos.z);

  float glow = 0.0;
  float lift = 0.0;
  vec3 home = aPos;

  // LISTENING
  glow += uListen * head * front * 0.16;

  // RIPPLE
  if (uRipple.y > 0.001) {
    float reach = distance(aPos, vec3(0.0, CHIN + 0.5, 0.35));
    float ring = exp(-pow((reach - uRipple.x * 1.7) * 8.0, 2.0)) * exp(-uRipple.x * 2.2) * uRipple.y;
    glow += ring * 0.8;
    lift += ring * 0.05;
  }

  // THINKING
  if (uThink > 0.001) {
    float band = floor(hy * 10.0);
    float speed = (hash(band) - 0.5) * 5.0;
    float streak = pow(0.5 + 0.5 * sin(around * 2.0 + uTime * speed + hash(band + 7.0) * 6.283), 5.0);
    float climb = pow(0.5 + 0.5 * sin(aPos.y * 7.0 - uTime * 4.5), 10.0);
    glow += uThink * mix(climb * 0.55, streak * 1.1, head);
    lift += uThink * head * streak * 0.035 * (0.5 + aSeed.z);
  }

  // RESEARCH
  if (uGrid > 0.001) {
    float lat = smoothstep(0.9, 1.0, abs(sin(hy * 22.0)));
    float lon = smoothstep(0.9, 1.0, abs(sin(around * 4.0 + uTime * 0.5)));
    glow += uGrid * max(lat, lon) * mix(0.35, 1.0, head) * 0.9;
  }

  // REVIEW
  if (uRows > 0.001) {
    float row = floor(aPos.y * 14.0);
    float inked = step(fract(aPos.y * 14.0), 0.3) * step(0.12, hash(row + 3.0));
    float belowChin = CHIN - aPos.y;
    float pageHalf = max(
      0.4 * smoothstep(0.1, -0.05, belowChin),
      clamp(0.16 + (belowChin - 0.1) * 1.9, 0.2, 1.0)
    );
    float across = mix(aPos.x / (pageHalf * 1.8), around / 3.7, head) + 0.5;
    float text = inked * step(0.0, across) * step(across, 0.7 + 0.3 * hash(row));
    float page = mix(front, smoothstep(-0.45, 0.0, n0.z), head);
    float pass = min(fract(uTime * 0.28) / 0.6, 1.0);
    float beamY = 1.15 - pass * 2.4;
    float beam = exp(-pow((aPos.y - beamY) * 14.0, 2.0));
    float ink = mix(0.62, 0.34, head);
    glow += uRows * page * (text * smoothstep(beamY, beamY + 0.05, aPos.y) * ink + beam * 0.5);
  }

  // ANALYSE
  if (uBars > 0.001) {
    float cell = aPos.x * 8.0 + 0.5;
    float level = -1.0 + (0.45 + 0.55 * (0.5 + 0.5 * sin(uTime * 1.6 + hash(floor(cell)) * 6.283))) * 2.0;
    float inColumn = step(0.18, fract(cell));
    float cap = exp(-pow((aPos.y - level) * 18.0, 2.0));
    glow += uBars * front * inColumn * (step(aPos.y, level) * 0.4 + cap * 0.9);
  }

  // VOICE
  if (uVoice > 0.001) {
    float heard = distance(vec3(abs(aPos.x), aPos.yz), vec3(0.34, CHIN + 0.5, 0.0));
    float spread = pow(0.5 + 0.5 * sin(heard * 26.0 - uTime * 6.0), 4.0) * exp(-heard * 0.9);
    float entry = exp(-heard * heard * 40.0);
    glow += uVoice * (spread * (1.1 + uLevel * 1.5) + entry * (0.4 + uLevel * 0.9));
    lift += uVoice * spread * uLevel * 0.08;
  }

  // READING (olhos)
  float open = 0.0;
  float core = 0.0;
  if (uEyes > 0.001) {
    float blinkAt = fract(uTime * 0.23);
    float shut = smoothstep(0.0, 0.03, blinkAt) * (1.0 - smoothstep(0.03, 0.09, blinkAt));
    open = uEyes * (1.0 - 0.93 * shut);
    float stop = floor(fract(uTime * 0.42) * 5.0) / 4.0;
    float gaze = (stop - 0.5) * 0.05 * uEyes;
    if (isEye > 0.5) {
      home.y = EYE.y + (home.y - EYE.y) * open;
      home.x += gaze;
    }
    float eyeSide = sign(aPos.x - gaze + 0.0001);
    vec2 fromEye = vec2(abs(aPos.x - gaze) - EYE.x, aPos.y - EYE.y);
    vec2 eyeSq = EYE_HALF * EYE_HALF;
    float halo = exp(-(fromEye.x * fromEye.x / (3.2 * eyeSq.x) + fromEye.y * fromEye.y / (10.0 * eyeSq.y)));
    float drawn = open * exp(-(fromEye.x * fromEye.x / (2.0 * eyeSq.x) + fromEye.y * fromEye.y / (4.4 * eyeSq.y))) * front * head * surface;
    float lineX = clamp(fromEye.x, -EYE_HALF.x * 0.8, EYE_HALF.x * 0.8);
    float outer = smoothstep(EYE.x - 1.7 * EYE_HALF.x, EYE.x - 0.9 * EYE_HALF.x, abs(aPos.x - gaze));
    float bridge = exp(-(aPos.x * aPos.x / (0.5 * EYE.x * EYE.x) + fromEye.y * fromEye.y / (14.0 * eyeSq.y)));
    home.x += eyeSide * (lineX - fromEye.x) * drawn * 0.55 * outer;
    home.y -= fromEye.y * drawn * 0.55 * outer;
    glow += drawn * 0.7 + open * (halo * 0.45 + bridge * 0.22) * front * head * surface;
    lift -= open * halo * outer * front * head * 0.03;
    vec2 inEye = vec2(abs(aPos.x) - EYE.x, aPos.y - EYE.y) / EYE_HALF;
    core = exp(-(inEye.x * inEye.x * 1.1 + inEye.y * inEye.y * 2.6));
  }

  // SPEAKING (só a forma de onda autônoma do original)
  if (uSpeak > 0.001) {
    float babble = abs(sin(uTime * 7.0) * sin(uTime * 2.3 + 1.0)) * (0.6 + 0.4 * sin(uTime * 13.0));
    float lips = max(0.0, 1.0 - abs(aPos.x / 0.21));
    float wave = (0.01 + 0.075 * babble * abs(sin(aPos.x * 46.0 + uTime * 9.0))) * lips;
    float mouthY = abs(aPos.y - (CHIN + 0.3));
    glow += uSpeak * step(mouthY, wave) * front * surface * 1.3;
  }

  // ERROR
  if (uGlitch > 0.001) {
    float slice = floor(aPos.y * 16.0);
    float beat = floor(uTime * 7.0);
    float slip = (hash(slice + beat * 1.7) - 0.5) * step(0.72, hash(slice * 3.1 + beat));
    home.x += uGlitch * slip * 0.22 * surface;
    glow += uGlitch * abs(slip) * 0.9;
  }

  // ASLEEP
  home *= 1.0 + uSleep * 0.012 * sin(uTime * 1.2);

  // STREAMING
  float fade = 1.0;
  if (uShed > 0.001) {
    float leaving = uShed * step(aSeed.x, 0.32) * head * surface * smoothstep(0.1, 0.3, abs(aPos.x));
    float trip = fract(uTime * 0.25 + aSeed.y);
    home += leaving * 0.9 * vec3(
      sign(aPos.x) * trip * (0.5 + aSeed.z),
      trip * trip * 0.35 + (aSeed.z - 0.5) * trip * 0.3,
      (aSeed.x - 0.16) * trip
    );
    glow += leaving * (1.0 - trip) * 0.6;
    fade = 1.0 - leaving * trip;
  }

  // HALO
  float trail = 0.0;
  float isDisc = 0.0;
  if (uHalo > 0.001) {
    isDisc = step(0.5, uHaloStyle) * step(uHaloStyle, 1.5);
    float isComet = step(1.5, uHaloStyle) * step(uHaloStyle, 2.5);
    float isCrown = step(2.5, uHaloStyle);
    float ringTip = 0.22 - 0.02 * isDisc - 0.14 * isCrown;
    float ringSwing = uTime * (0.45 - 0.15 * isDisc - 0.2 * isComet - 0.15 * isCrown);
    vec3 ringAxis = vec3(sin(ringTip) * cos(ringSwing), cos(ringTip), sin(ringTip) * sin(ringSwing));
    vec3 ringU = normalize(cross(vec3(0.0, 1.0, 0.0), ringAxis));
    vec3 ringV = cross(ringAxis, ringU);
    vec3 ringC = vec3(0.0, CHIN + 1.17 + 0.04 * isDisc + 0.03 * isCrown + 0.015 * sin(uTime * 0.9), 0.0);
    float ringR = uHalo * (0.42 + 0.08 * isDisc - 0.15 * isCrown);
    float ringHalf = 0.016 + 0.08 * isDisc - 0.004 * isCrown;
    float cometSpeed = 0.32;

    vec3 fromRing = aPos - ringC;
    float off = dot(fromRing, ringAxis);
    vec3 inPlane = fromRing - off * ringAxis;
    float gap = max(abs(length(inPlane) - ringR) - ringHalf, 0.0);
    float shine = exp(-(gap * gap + off * off) / 0.03);
    float castTail = pow(fract(atan(dot(inPlane, ringV), dot(inPlane, ringU)) / 6.283 - uTime * cometSpeed), 2.5);
    glow += uHalo * surface * shine * mix(0.45, 1.3 * castTail, isComet);

    if (isRing > 0.5) {
      float angle = aSeed.x * 6.283;
      float acrossR = aSeed.y * 2.0 - 1.0;
      float run = fract(aSeed.x - uTime * cometSpeed);
      float tail = pow(run, 2.5);
      float width = ringHalf * mix(1.0, (0.25 + 1.5 * tail) * sqrt(smoothstep(1.0, 0.965, run)), isComet);
      float radius = ringR + uHalo * acrossR * width;
      home = ringC
        + radius * (cos(angle) * ringU + sin(angle) * ringV)
        + ringAxis * (aSeed.z - 0.5) * 0.008;
      float body = 1.0 - acrossR * acrossR;
      float bandR = body * (0.7 + 0.2 * sin(angle - uTime * 1.1));
      float groove = smoothstep(-0.2, 0.3, sin(acrossR * 11.0 + 1.0));
      float disc = (0.05 + 0.17 * groove) * (1.0 - 0.45 * aSeed.y) * smoothstep(1.0, 0.8, abs(acrossR));
      float comet = body * (0.04 + 1.5 * tail);
      float crown = body * (0.8 + 0.15 * sin(uTime * 1.6));
      trail = uHalo * mix(mix(mix(bandR, disc, isDisc), comet, isComet), crown, isCrown);
      vec2 inHead = vec2(home.x / 0.48, (home.y - CHIN - 0.52) / 0.56);
      float hidden = smoothstep(0.02, -0.06, home.z) * smoothstep(1.0, 0.86, dot(inHead, inHead));
      trail *= (1.0 - hidden) * mix(0.55, 1.0, smoothstep(-0.3, 0.2, home.z));
    }
  }

  vec3 drift = vec3(
    sin(uTime * (0.5 + aSeed.x) + aSeed.y * 6.283),
    cos(uTime * (0.4 + aSeed.y) + aSeed.z * 6.283),
    sin(uTime * (0.45 + aSeed.z) + aSeed.x * 6.283)
  );
  vec3 p = home + (drift * 0.007 + n0 * lift) * surface;

  float bend = smoothstep(-0.05, 0.3, hy);
  vec3 pivot = vec3(0.0, CHIN + 0.02, 0.0);
  p = turn(p - pivot, uHead * bend);
  vec3 n = turn(n0, uHead * bend);
  float cr = cos(uRoll * bend);
  float sr = sin(uRoll * bend);
  p = vec3(cr * p.x - sr * p.y, sr * p.x + cr * p.y, p.z) + pivot;
  n = vec3(cr * n.x - sr * n.y, sr * n.x + cr * n.y, n.z);
  p = turn(p, uBody);
  n = turn(n, uBody);

  float persp = CAMERA / (CAMERA - p.z);
  vec2 screen = p.xy * persp;

  vec2 away = screen - uPointer.xy;
  float near = exp(-dot(away, away) * 14.0) * uPointer.z;
  screen += normalize(away + 0.0001) * near * 0.09;

  gl_Position = vec4(uCenter + screen * uScale, 0.0, 1.0);

  vec3 toCamera = normalize(vec3(-p.xy, CAMERA - p.z));
  float facing = dot(n, toCamera);
  float rim = pow(1.0 - clamp(abs(facing), 0.0, 1.0), 2.4);
  float key = max(dot(n, normalize(vec3(-0.5, 0.8, 0.55))), 0.0);
  float bounce = max(dot(n, normalize(vec3(0.0, -0.85, 0.5))), 0.0);
  float light = 0.07 + 0.45 * key * key + 1.1 * rim + 0.7 * pow(bounce, 3.0);
  light *= 1.0 - 0.3 * max(max(uGrid, uRows), max(uBars, max(uThink, max(uVoice, uEyes))));
  float base = light;
  light += glow + near * 0.45;
  light = mix(light, 0.8 * open * core, isEye);
  light *= mix(1.0, 0.3 + 0.14 * sin(uTime * 1.2), uSleep);
  light *= fade;
  light *= mix(0.1, 1.0, smoothstep(-0.2, 0.15, facing));
  float hem = smoothstep(-1.0, -0.3, aPos.y);
  hem = mix(hem, smoothstep(-0.92, -0.62, aPos.y), uRows);
  light *= hem;
  light *= 0.85 + 0.15 * sin(uTime * 1.3 + aSeed.x * 40.0);
  light = mix(light, trail, isRing);
  light *= uDensity;

  // COR. A forma (borda, luz-chave) fica branca; a luz que os estados
  // acrescentam puxa para o tom de identidade. Olhos e anéis seguem a mesma
  // regra pela parte da luz que é "de estado".
  float stateShare = clamp(glow / max(base + glow, 0.0001), 0.0, 1.0);
  stateShare = max(stateShare, max(isEye * open, isRing * step(0.001, uHalo)));
  vColor = mix(vec3(1.0), uTint, stateShare * uTintAmount);

  gl_PointSize = max(1.0, uSize * (0.8 + 0.7 * light) * persp * (0.75 + 0.5 * aSeed.y) * (1.0 + isRing * (1.0 + 3.0 * isDisc)));
  vAlpha = clamp(light, 0.0, 1.0);
}
`;

const FRAG = `
precision mediump float;
varying float vAlpha;
varying vec3 vColor;

void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.25, d) * vAlpha;
  gl_FragColor = vec4(vColor * a, a);
}
`;

/* ───────────────────────────── Motor ───────────────────────────── */

export type GapcoreFigureState = FigureState;

export interface GapcoreFigureOptions {
  /** Desenha só quadros assentados, sem loop (prefers-reduced-motion). */
  reduced?: boolean;
  /** Partículas da superfície do busto. O original usa 70000 (30000 abaixo de 640px). */
  surface?: number;
  /** Partículas dos olhos (estado "reading"). 0 = sem olhos. Original: 2400. */
  eyes?: number;
  /** Partículas do anel do halo. 0 = sem halo. Original: 18000. */
  rings?: number;
  /** Teto da densidade de pixels. Original: 2. */
  dprMax?: number;
  /** Tom da luz dos estados, RGB 0..1. */
  tint?: [number, number, number];
  /** 0 = tudo branco (como o original), 1 = luz dos estados no tom. */
  tintAmount?: number;
  /** Para a simulação quando a figura assenta. Padrão true. */
  settle?: boolean;
  /** Olhar lento e autônomo quando não há cursor (toque). Padrão false. */
  autoGaze?: boolean;
  /** Chamado se o contexto WebGL for perdido (a página pode recriar a figura). */
  onContextLost?: () => void;
}

export interface GapcoreFigureStats {
  count: number;
  settled: boolean;
  /** Média dos últimos quadros, em ms: molas + upload (CPU) e envio do desenho. */
  stepMs: number;
  drawMs: number;
  frames: number;
}

export interface GapcoreFigure {
  setState(state: FigureState): void;
  ripple(strength: number): void;
  setHaloStyle(index: number): void;
  pulse(): void;
  refresh(): void;
  setFrame(width: number, height: number, cx: number, cy: number, unit: number): void;
  setPointer(x: number, y: number, on: boolean): void;
  setTint(amount: number, rgb?: [number, number, number]): void;
  setLevel(level: number): void;
  stats(): GapcoreFigureStats;
  destroy(): void;
}

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.error("[gapcore-figure] shader:", gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/** Violeta de identidade, clareado para ler sobre preto (#9d4edd → mais luminoso). */
export const GAPCORE_VIOLET: [number, number, number] = [0.72, 0.5, 1.0];

/** Devolve null onde não há WebGL; a página segue sem a figura. */
export function createGapcoreFigure(canvas: HTMLCanvasElement, opts: GapcoreFigureOptions = {}): GapcoreFigure | null {
  const reduced = opts.reduced ?? false;
  const settleOn = opts.settle ?? true;
  const dprMax = opts.dprMax ?? 2;
  let tint = opts.tint ?? GAPCORE_VIOLET;
  let tintAmount = opts.tintAmount ?? 1;

  const gl = canvas.getContext("webgl", { alpha: true, antialias: false, premultipliedAlpha: true });
  if (!gl) return null;

  const vert = compile(gl, gl.VERTEX_SHADER, VERT);
  const frag = compile(gl, gl.FRAGMENT_SHADER, FRAG);
  const program = gl.createProgram();
  if (!vert || !frag || !program) return null;
  gl.attachShader(program, vert);
  gl.attachShader(program, frag);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error("[gapcore-figure] link:", gl.getProgramInfoLog(program));
    return null;
  }
  gl.useProgram(program);

  const surface = Math.max(1000, Math.round(opts.surface ?? (window.innerWidth < 640 ? 30000 : 70000)));
  const eyes = Math.max(0, Math.round(opts.eyes ?? 0));
  const rings = Math.max(0, Math.round(opts.rings ?? 0));
  const count = surface + eyes + rings;

  const bust = buildBust(surface);
  const target = { pos: new Float32Array(count * 3), nor: new Float32Array(count * 3) };
  target.pos.set(bust.pos);
  target.nor.set(bust.nor);
  if (eyes) {
    const eyeShape = buildEyes(eyes);
    target.pos.set(eyeShape.pos, surface * 3);
    target.nor.set(eyeShape.nor, surface * 3);
  }
  for (let i = surface + eyes; i < count; i++) {
    target.pos[i * 3 + 1] = BUST_LIFT + 0.86;
    target.nor[i * 3 + 1] = 1;
  }
  const kind = new Float32Array(count);
  kind.fill(1, surface, surface + eyes);
  kind.fill(2, surface + eyes, count);

  const pos = new Float32Array(count * 3);
  const vel = new Float32Array(count * 3);
  const stiff = new Float32Array(count);
  const seed = new Float32Array(count * 3);
  // Sementes fixas: a mesma figura a cada visita (o original sorteia a cada vez).
  const rand = mulberry(2026);
  for (let i = 0; i < count; i++) {
    stiff[i] = 14 + rand() * 26;
    for (let k = 0; k < 3; k++) seed[i * 3 + k] = rand();
  }

  let settled = false;
  if (reduced) {
    pos.set(target.pos);
    settled = true;
  } else {
    for (let i = 0; i < count * 3; i++) pos[i] = (rand() - 0.5) * 6;
  }

  const buffers: WebGLBuffer[] = [];
  const attribute = (name: string, data: Float32Array, usage: number, size = 3) => {
    const buffer = gl.createBuffer()!;
    buffers.push(buffer);
    const location = gl.getAttribLocation(program, name);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, usage);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, 0, 0);
    return buffer;
  };
  const posBuffer = attribute("aPos", pos, gl.DYNAMIC_DRAW);
  attribute("aNor", target.nor, gl.STATIC_DRAW);
  attribute("aSeed", seed, gl.STATIC_DRAW);
  attribute("aKind", kind, gl.STATIC_DRAW, 1);

  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const u = {
    center: uniform("uCenter"), scale: uniform("uScale"), size: uniform("uSize"), time: uniform("uTime"),
    body: uniform("uBody"), head: uniform("uHead"), roll: uniform("uRoll"), pointer: uniform("uPointer"),
    ripple: uniform("uRipple"), level: uniform("uLevel"), haloStyle: uniform("uHaloStyle"),
    density: uniform("uDensity"), tint: uniform("uTint"), tintAmount: uniform("uTintAmount"),
  };
  const patternNames = Object.keys(PATTERNS) as (keyof typeof PATTERNS)[];
  const patternUniforms = patternNames.map((name) => uniform(PATTERNS[name]));
  const weights = patternNames.map(() => 0);

  gl.disable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);

  let state: FigureState = "idle";
  let frame = { width: 0, height: 0, cx: 0, cy: 0, unit: 100 };
  let dpr = 1;
  let time = 0;
  let headYaw = 0, headPitch = 0, headRoll = 0, follow = 1;
  let lookX = 0, lookY = 0, pointerX = 0, pointerY = 0, presence = 0;
  let rippleAge = 100, rippleStrength = 0, loud = 0, levelIn = 0;
  const pointer = { x: 0, y: 0, on: false };

  // Medida do canvas em cache: só muda com rolagem e redimensionamento.
  let rect = canvas.getBoundingClientRect();
  const remeasure = () => { rect = canvas.getBoundingClientRect(); };
  window.addEventListener("scroll", remeasure, { passive: true, capture: true });
  window.addEventListener("resize", remeasure, { passive: true });

  // Medições (para o laboratório).
  let stepAcc = 0, drawAcc = 0, frames = 0, lastStep = 0, lastDraw = 0;
  let quietFrames = 0;

  // measure: só a cada 8 quadros mede a maior velocidade (o teste custa caro).
  let springFrame = 0;
  const springs = (dt: number) => {
    const measure = (++springFrame & 7) === 0;
    const damp = Math.exp(-dt * 7);
    const tp = target.pos;
    let maxV = 0;
    for (let i = 0; i < count; i++) {
      const k = stiff[i] * dt;
      for (let j = i * 3, end = j + 3; j < end; j++) {
        const v = (vel[j] + (tp[j] - pos[j]) * k) * damp;
        vel[j] = v;
        pos[j] += v * dt;
      }
      if (measure) {
        const a = Math.abs(vel[i * 3]) + Math.abs(vel[i * 3 + 1]) + Math.abs(vel[i * 3 + 2]);
        if (a > maxV) maxV = a;
      }
    }
    return measure ? maxV : Infinity;
  };

  const step = (dt: number) => {
    if (!settled) {
      const maxV = springs(dt);
      // ASSENTADA: ninguém se move mais que um fio. Encaixa no alvo, envia uma
      // última vez e para de simular até o próximo pulse().
      if (settleOn && maxV < 0.003) {
        if (++quietFrames > 2) {
          pos.set(target.pos);
          vel.fill(0);
          settled = true;
          gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, pos);
        }
      } else if (maxV !== Infinity) quietFrames = 0;
    }

    const ease = Math.min(1, dt * 2.6);
    patternNames.forEach((name, i) => {
      const w = weights[i] + ((state === name ? 1 : 0) - weights[i]) * ease;
      weights[i] = w < 0.0005 ? 0 : w;
    });
    const pose = POSE[state] ?? REST;
    headYaw += (pose.yaw - headYaw) * ease;
    headPitch += (pose.pitch - headPitch) * ease;
    headRoll += (pose.roll - headRoll) * ease;
    follow += (pose.follow - follow) * ease;

    const heard = state === "voice" ? clamp(levelIn, 0, 1) : 0;
    loud += (heard - loud) * Math.min(1, dt * (heard > loud ? 20 : 6));

    const on = pointer.on && state === "idle";
    const ux = (pointer.x - rect.left - frame.cx) / frame.unit;
    const uy = -(pointer.y - rect.top - frame.cy) / frame.unit;
    presence += ((on ? 1 : 0) - presence) * Math.min(1, dt * 5);
    if (on) {
      const quick = Math.min(1, dt * 12);
      pointerX += (ux - pointerX) * quick;
      pointerY += (uy - pointerY) * quick;
    }
    const lazy = Math.min(1, dt * 3);
    let gx = on ? clamp(ux / 3.5, -1, 1) : 0;
    let gy = on ? clamp(-uy / 3, -1, 1) : 0;
    if (!on && opts.autoGaze) {
      gx = 0.35 * Math.sin(time * 0.23) + 0.1 * Math.sin(time * 0.61);
      gy = 0.12 * Math.sin(time * 0.17 + 1.3);
    }
    lookX += (gx - lookX) * lazy;
    lookY += (gy - lookY) * lazy;
    rippleAge += dt;
    if (rippleAge > 4) rippleStrength = 0;
  };

  const draw = () => {
    if (!frame.width) return;
    gl.clear(gl.COLOR_BUFFER_BIT);
    const { width, height, cx, cy, unit } = frame;
    gl.uniform2f(u.center, (cx / width) * 2 - 1, 1 - (cy / height) * 2);
    gl.uniform2f(u.scale, (unit * 2) / width, (unit * 2) / height);
    gl.uniform1f(u.size, Math.max(1, unit * 0.0052) * dpr);
    gl.uniform1f(u.density, clamp((unit / 150) ** 0.9, 0.16, 1));
    gl.uniform3f(u.tint, tint[0], tint[1], tint[2]);
    gl.uniform1f(u.tintAmount, tintAmount);
    gl.uniform1f(u.time, time);
    gl.uniform2f(u.head, headYaw + lookX * 0.5 * follow, headPitch + lookY * 0.24 * follow);
    gl.uniform2f(u.body, lookX * 0.12 * follow + Math.sin(time * 0.4) * 0.05, lookY * 0.05 * follow + Math.sin(time * 0.31) * 0.02);
    gl.uniform1f(u.roll, headRoll);
    gl.uniform1f(u.level, loud);
    gl.uniform3f(u.pointer, pointerX, pointerY, presence);
    gl.uniform2f(u.ripple, rippleAge, rippleStrength);
    patternUniforms.forEach((location, i) => gl.uniform1f(location, weights[i]));
    if (!settled) {
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, pos);
    }
    gl.drawArrays(gl.POINTS, 0, count);
  };

  let raf = 0;
  let last = 0;
  let lost = false;
  const tick = (now: number) => {
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    time += dt;
    const t0 = performance.now();
    step(dt);
    const t1 = performance.now();
    draw();
    const t2 = performance.now();
    lastStep = t1 - t0;
    lastDraw = t2 - t1;
    stepAcc = stepAcc * 0.95 + lastStep * 0.05;
    drawAcc = drawAcc * 0.95 + lastDraw * 0.05;
    frames++;
    raf = requestAnimationFrame(tick);
  };
  const start = () => {
    if (raf || reduced || lost) return;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  };
  const stop = () => {
    cancelAnimationFrame(raf);
    raf = 0;
  };
  const watcher = new IntersectionObserver(([entry]) => (entry.isIntersecting ? start() : stop()));
  watcher.observe(canvas);

  const onLost = (event: Event) => {
    event.preventDefault();
    lost = true;
    stop();
    opts.onContextLost?.();
  };
  canvas.addEventListener("webglcontextlost", onLost);

  return {
    setState(next) {
      state = next;
      if (!reduced) return;
      patternNames.forEach((name, i) => (weights[i] = next === name ? 1 : 0));
      const pose = POSE[next] ?? REST;
      headYaw = pose.yaw; headPitch = pose.pitch; headRoll = pose.roll;
      draw();
    },
    setHaloStyle(index) {
      gl.uniform1f(u.haloStyle, index);
      if (reduced) draw();
    },
    ripple(strength) {
      if (reduced) return;
      rippleAge = 0;
      rippleStrength = strength;
    },
    pulse() {
      if (reduced) return;
      const tn = target.nor;
      for (let i = 0; i < count; i++) {
        const kick = 0.5 + Math.random() * 1.1;
        for (let j = i * 3, end = j + 3; j < end; j++) vel[j] += tn[j] * kick;
      }
      settled = false;
      quietFrames = 0;
    },
    refresh() { draw(); },
    setFrame(width, height, cx, cy, unit) {
      dpr = Math.min(window.devicePixelRatio || 1, dprMax);
      const w = Math.max(1, Math.round(width * dpr));
      const h = Math.max(1, Math.round(height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
      frame = { width, height, cx, cy, unit };
      remeasure();
      if (reduced) draw();
    },
    setPointer(x, y, on) {
      pointer.x = x; pointer.y = y; pointer.on = on;
    },
    setTint(amount, rgb) {
      tintAmount = clamp(amount, 0, 1);
      if (rgb) tint = rgb;
      if (reduced) draw();
    },
    setLevel(level) { levelIn = level; },
    stats() {
      return { count, settled, stepMs: stepAcc, drawMs: drawAcc, frames };
    },
    destroy() {
      stop();
      watcher.disconnect();
      window.removeEventListener("scroll", remeasure, { capture: true });
      window.removeEventListener("resize", remeasure);
      canvas.removeEventListener("webglcontextlost", onLost);
      for (const b of buffers) gl.deleteBuffer(b);
      gl.deleteProgram(program);
      gl.deleteShader(vert);
      gl.deleteShader(frag);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
