import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Group,
  LineSegments,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Points,
  Scene,
  ShaderMaterial,
  WebGLRenderer,
} from 'three';
import { dotSize, loadGlobeData, type Globe, type GlobeView } from './globe';

/**
 * Globo ILUSTRADO em Three.js (Fase 5.5, World): os MESMOS dados de globe.ts (globo.json: Natural Earth + IBGE),
 * a mesma projeção ortográfica e a mesma interface Globe (draw/resize/destroy), para o encaixe com a captura real
 * continuar idêntico. Esfera de pontos brancos, atmosfera violeta, Brasil em destaque, ponto de Florianópolis.
 * Câmera ortográfica em px CSS (y para cima): o objeto (cx, −cy) e o raio r batem com o canvas 2D.
 * Rotação: Euler XYZ (lat, −lon, 0) = Ry(−lon) e depois Rx(lat), a mesma conta de globe.ts.
 */

const RAD = Math.PI / 180;
const FLORIPA = { lon: -48.55, lat: -27.6 };

const POINTS_VERT = /* glsl */ `
attribute float aBr;
uniform float uR;
uniform float uSize;
uniform float uBrasil;
uniform float uDpr;
varying float vFace;
varying float vBr;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vec4 cp = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  float cosc = (wp.z - cp.z) / uR;
  vFace = cosc;
  vBr = aBr * step(0.001, uBrasil);
  gl_Position = projectionMatrix * viewMatrix * wp;
  gl_PointSize = uSize * (0.6 + 0.4 * max(cosc, 0.0)) * (vBr > 0.5 ? 1.0 + 0.25 * uBrasil : 1.0) * uDpr;
  if (cosc < 0.02) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;
const POINTS_FRAG = /* glsl */ `
uniform float uSize;
uniform float uDpr;
uniform float uAlpha;
uniform float uBrasil;
varying float vFace;
varying float vBr;
void main() {
  float a = 0.18 + 0.72 * clamp(vFace, 0.0, 1.0);
  // pontos grandes (globo enorme) são redondos; os pequenos continuam quadrados, mais nítidos
  if (uSize * uDpr > 3.5) a *= 1.0 - smoothstep(0.4, 0.5, length(gl_PointCoord - 0.5));
  vec3 c = vBr > 0.5 ? vec3((255.0 - 71.0 * uBrasil) / 255.0, (255.0 - 127.0 * uBrasil) / 255.0, 1.0) : vec3(1.0);
  gl_FragColor = vec4(c, a * (vBr > 0.5 ? 1.0 : 0.85) * uAlpha);
}`;

const LINES_VERT = /* glsl */ `
uniform float uR;
varying float vFace;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vec4 cp = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  vFace = (wp.z - cp.z) / uR;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const LINES_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
varying float vFace;
void main() {
  if (vFace < 0.0) discard;
  gl_FragColor = vec4(uColor, uOpacity * smoothstep(0.0, 0.06, vFace));
}`;

// Halo violeta + disco escuro + contorno, num quadrado de 2,8 r (as mesmas paradas de cor de globe.ts).
const DISK_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const DISK_FRAG = /* glsl */ `
uniform float uAlpha;
uniform float uBorda;
uniform float uPx;
varying vec2 vUv;
void main() {
  float d = length(vUv);
  vec4 col = vec4(0.0);
  // atmosfera: 0,92 r → 1,24 r
  float t = clamp((d - 0.92) / (1.24 - 0.92), 0.0, 1.0);
  vec4 h0 = vec4(184.0, 128.0, 255.0, 0.32 * 255.0) / 255.0;
  vec4 h1 = vec4(123.0, 44.0, 191.0, 0.14 * 255.0) / 255.0;
  vec4 h2 = vec4(42.0, 14.0, 74.0, 0.0);
  vec4 halo = t < 0.35 ? mix(h0, h1, t / 0.35) : mix(h1, h2, (t - 0.35) / 0.65);
  halo.a *= 1.0 + 0.9 * uBorda * smoothstep(-0.6, 0.9, vUv.y);
  if (d >= 0.92) col = halo;
  // disco: gradiente de #120a20 (luz no alto à esquerda) a #050309
  float inside = 1.0 - smoothstep(1.0 - uPx, 1.0, d);
  float g = clamp((length(vUv - vec2(-0.35, 0.4)) - 0.1) / 0.9, 0.0, 1.0);
  vec3 disk = mix(vec3(18.0, 10.0, 32.0) / 255.0, vec3(5.0, 3.0, 9.0) / 255.0, g);
  // borda de luz: por dentro do limbo, mais forte no alto (o horizonte da passagem)
  float limbo = pow(clamp((d - 0.8) / 0.2, 0.0, 1.0), 2.5) * smoothstep(-0.5, 0.9, vUv.y);
  disk += vec3(184.0, 128.0, 255.0) / 255.0 * limbo * 0.6 * uBorda;
  col = mix(col, vec4(disk, 1.0), inside);
  // contorno 1 px
  float rim = 1.0 - smoothstep(0.0, uPx * (1.2 + uBorda), abs(d - 1.0));
  col = mix(col, vec4(233.0 / 255.0, 220.0 / 255.0, 1.0, 1.0), rim * (0.28 + 0.6 * uBorda * smoothstep(-0.5, 0.9, vUv.y)));
  gl_FragColor = vec4(col.rgb, col.a * uAlpha);
}`;

const GLOW_FRAG = /* glsl */ `
uniform float uAlpha;
varying vec2 vUv;
void main() {
  float d = length(vUv);
  vec4 c0 = vec4(233.0 / 255.0, 220.0 / 255.0, 1.0, 1.0);
  vec4 c1 = vec4(184.0 / 255.0, 128.0 / 255.0, 1.0, 0.7);
  vec4 c2 = vec4(123.0 / 255.0, 44.0 / 255.0, 191.0 / 255.0, 0.0);
  vec4 c = d < 0.3 ? mix(c0, c1, d / 0.3) : mix(c1, c2, clamp((d - 0.3) / 0.7, 0.0, 1.0));
  gl_FragColor = vec4(c.rgb, c.a * uAlpha);
}`;

function unit(lonDeg: number, latDeg: number, out: Float32Array, o: number): void {
  const lo = lonDeg * RAD;
  const la = latDeg * RAD;
  out[o] = Math.cos(la) * Math.sin(lo);
  out[o + 1] = Math.sin(la);
  out[o + 2] = Math.cos(la) * Math.cos(lo);
}

function segments(lines: number[][]): BufferGeometry {
  const n = lines.reduce((a, l) => a + Math.max(0, l.length / 2 - 1), 0);
  const pos = new Float32Array(n * 6);
  let k = 0;
  for (const l of lines) {
    for (let j = 0; j + 3 < l.length; j += 2) {
      unit(l[j]! / 100, l[j + 1]! / 100, pos, k);
      unit(l[j + 2]! / 100, l[j + 3]! / 100, pos, k + 3);
      k += 6;
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  return g;
}

export async function createGlobeThree(canvas: HTMLCanvasElement, opts: { dprMax?: number; scale?: number; onLost?: () => void } = {}): Promise<Globe> {
  const data = await loadGlobeData();
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, premultipliedAlpha: false, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);

  const scene = new Scene();
  const camera = new OrthographicCamera(0, 1, 0, -1, -1e5, 1e5);
  const globe = new Group();
  scene.add(globe);

  // Pontos de terra (mesmo teste "dentro do Brasil" de globe.ts)
  const nd = data.dots.length / 2;
  const pos = new Float32Array(nd * 3);
  const br = new Float32Array(nd);
  const rings = data.brasil.map((r) => {
    const pts: [number, number][] = [];
    for (let j = 0; j < r.length; j += 2) pts.push([r[j]! / 100, r[j + 1]! / 100]);
    return pts;
  });
  for (let i = 0; i < nd; i++) {
    const lo = data.dots[i * 2]! / 100;
    const la = data.dots[i * 2 + 1]! / 100;
    unit(lo, la, pos, i * 3);
    if (lo < -75 || lo > -28 || la < -35 || la > 6) continue;
    let c = false;
    for (const ring of rings)
      for (let a = 0, b = ring.length - 1; a < ring.length; b = a++) {
        const [xa, ya] = ring[a]!;
        const [xb, yb] = ring[b]!;
        if (ya > la !== yb > la && lo < ((xb - xa) * (la - ya)) / (yb - ya) + xa) c = !c;
      }
    br[i] = c ? 1 : 0;
  }
  const pg = new BufferGeometry();
  pg.setAttribute('position', new BufferAttribute(pos, 3));
  pg.setAttribute('aBr', new BufferAttribute(br, 1));
  const pu = { uR: { value: 1 }, uSize: { value: 1 }, uBrasil: { value: 0 }, uDpr: { value: 1 }, uAlpha: { value: 1 } };
  const pm = new ShaderMaterial({ uniforms: pu, vertexShader: POINTS_VERT, fragmentShader: POINTS_FRAG, transparent: true, depthTest: false, depthWrite: false });
  const points = new Points(pg, pm);
  points.renderOrder = 2;
  globe.add(points);

  const lineMat = (color: [number, number, number], opacity: number) =>
    new ShaderMaterial({
      uniforms: { uR: { value: 1 }, uColor: { value: color }, uOpacity: { value: opacity } },
      vertexShader: LINES_VERT,
      fragmentShader: LINES_FRAG,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
  const coast = new LineSegments(segments(data.coast), lineMat([1, 1, 1], 0.22));
  const ufs = new LineSegments(segments(data.ufs.map((u) => u.l)), lineMat([184 / 255, 128 / 255, 1], 0.55));
  const brasil = new LineSegments(segments(data.brasil), lineMat([233 / 255, 220 / 255, 1], 0.85));
  coast.renderOrder = 3;
  ufs.renderOrder = 4;
  brasil.renderOrder = 5;
  globe.add(coast, ufs, brasil);

  // Halo e disco (não giram: ficam no plano da tela)
  const du = { uAlpha: { value: 1 }, uBorda: { value: 0 }, uPx: { value: 0.01 } };
  const disk = new Mesh(new PlaneGeometry(2.8, 2.8), new ShaderMaterial({ uniforms: du, vertexShader: DISK_VERT, fragmentShader: DISK_FRAG, transparent: true, depthTest: false, depthWrite: false }));
  disk.renderOrder = 1;
  scene.add(disk);
  const gu = { uAlpha: { value: 0 } };
  const glow = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ uniforms: gu, vertexShader: DISK_VERT, fragmentShader: GLOW_FRAG, transparent: true, blending: AdditiveBlending, depthTest: false, depthWrite: false }));
  glow.renderOrder = 6;
  scene.add(glow);

  let w = 1;
  let h = 1;
  let dpr = 1;
  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, opts.dprMax ?? 1.5) * (opts.scale ?? 1);
    const rect = canvas.getBoundingClientRect();
    w = Math.max(1, rect.width);
    h = Math.max(1, rect.height);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.left = 0;
    camera.right = w;
    camera.top = 0;
    camera.bottom = -h;
    camera.updateProjectionMatrix();
  };
  resize();

  let lost = false;
  const onLost = (e: Event) => {
    e.preventDefault();
    lost = true;
    opts.onLost?.();
  };
  canvas.addEventListener('webglcontextlost', onLost);

  const draw = (v: GlobeView) => {
    if (lost) return;
    if (v.alpha <= 0.001 || v.r <= 1) {
      renderer.setScissorTest(false);
      renderer.clear();
      return;
    }
    const { cx, cy, r } = v;
    globe.position.set(cx, -cy, 0);
    globe.scale.setScalar(r);
    globe.rotation.set(v.lat * RAD, -v.lon * RAD, 0, 'XYZ');
    disk.position.set(cx, -cy, -1);
    disk.scale.setScalar(r);
    du.uPx.value = 1 / r;
    du.uBorda.value = v.borda ?? 0;

    pu.uR.value = r;
    pu.uSize.value = dotSize(r);
    pu.uBrasil.value = v.brasil;
    pu.uDpr.value = dpr;
    for (const m of [coast, ufs, brasil]) (m.material as ShaderMaterial).uniforms.uR!.value = r;
    ufs.visible = brasil.visible = v.brasil > 0.01;

    // Florianópolis: só na face visível
    const la = FLORIPA.lat * RAD;
    const dl = (FLORIPA.lon - v.lon) * RAD;
    const sl0 = Math.sin(v.lat * RAD);
    const cl0 = Math.cos(v.lat * RAD);
    const cosc = sl0 * Math.sin(la) + cl0 * Math.cos(la) * Math.cos(dl);
    glow.visible = v.cidade > 0.01 && cosc > 0;
    if (glow.visible) {
      glow.position.set(cx + r * Math.cos(la) * Math.sin(dl), -(cy - r * (cl0 * Math.sin(la) - sl0 * Math.cos(la) * Math.cos(dl))), 2);
      glow.scale.setScalar(18);
    }

    const paint = (alpha: number) => {
      const p = alpha * (v.pontos ?? 1);
      du.uAlpha.value = alpha;
      pu.uAlpha.value = p;
      gu.uAlpha.value = v.cidade * alpha;
      (coast.material as ShaderMaterial).uniforms.uOpacity!.value = 0.22 * p;
      (ufs.material as ShaderMaterial).uniforms.uOpacity!.value = 0.55 * v.brasil * p;
      (brasil.material as ShaderMaterial).uniforms.uOpacity!.value = 0.85 * v.brasil * p;
      renderer.render(scene, camera); // limpa a área do scissor antes de desenhar
    };
    // no encaixe, a mesma cena duas vezes: fora da moldura (sumindo) e dentro dela
    renderer.setScissorTest(false);
    const c = v.clip;
    if (!c) return paint(v.alpha);
    if (c.fora > 0.001) paint(v.alpha * c.fora);
    else renderer.clear();
    renderer.setScissorTest(true);
    renderer.setScissor(c.x, h - c.y - c.h, c.w, c.h); // origem embaixo
    paint(v.alpha);
  };

  return {
    draw,
    resize,
    destroy: () => {
      canvas.removeEventListener('webglcontextlost', onLost);
      scene.traverse((o) => {
        const m = o as Mesh;
        m.geometry?.dispose();
        (m.material as ShaderMaterial | undefined)?.dispose?.();
      });
      renderer.dispose();
      renderer.forceContextLoss();
    },
    ready: true,
  };
}
