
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
