import { Camera, Color, Mesh, PlaneGeometry, Scene, ShaderMaterial, Vector2, Vector3, WebGLRenderer } from 'three';
import { LIGHT_FIELD_FRAG, LIGHT_FIELD_VERT } from './light-field-shader';

/**
 * Cena Three.js do Campo de Luz (um WebGLRenderer por cena). Resolução interna reduzida (`scale`: 0,5 em B1,
 * 0,35 em B2), ampliada pelo CSS. O tempo só avança enquanto `start()` estiver valendo (o gl-budget decide).
 */
export interface LightFieldParams {
  intensity: number;
  speed: number;
  density: number;
  progress: number;
  tint: [number, number, number];
  base: [number, number, number];
}

export interface LightFieldScene {
  readonly canvas: HTMLCanvasElement;
  set(p: Partial<LightFieldParams>): void;
  start(): void;
  stop(): void;
  renderOnce(): void;
  dispose(): void;
}

export function createLightFieldScene(host: HTMLElement, scale: number, init: LightFieldParams, onLost: () => void): LightFieldScene | null {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'low-power' });
  } catch {
    return null;
  }
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
  host.appendChild(canvas);

  const camera = new Camera();
  camera.position.z = 1;
  const scene = new Scene();
  const geometry = new PlaneGeometry(2, 2);
  const uniforms = {
    uResolution: { value: new Vector2() },
    uTime: { value: 1 },
    uIntensity: { value: init.intensity },
    uTint: { value: new Vector3(...init.tint) },
    uProgress: { value: init.progress },
    uDensity: { value: init.density },
    uBase: { value: new Vector3(...init.base) },
  };
  const material = new ShaderMaterial({ uniforms, vertexShader: LIGHT_FIELD_VERT, fragmentShader: LIGHT_FIELD_FRAG, depthTest: false, depthWrite: false });
  scene.add(new Mesh(geometry, material));
  renderer.setClearColor(new Color('#000000'));

  const p: LightFieldParams = { ...init };
  // alvos suavizados (troca de serviço: a cor e a intensidade deslizam)
  const cur = { intensity: init.intensity, tint: [...init.tint] as [number, number, number] };

  const resize = () => {
    const w = host.clientWidth || 1;
    const h = host.clientHeight || 1;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5) * scale);
    renderer.setSize(w, h, false);
    uniforms.uResolution.value.set(canvas.width, canvas.height);
  };
  resize();
  const ro = new ResizeObserver(() => {
    resize();
    if (!raf) draw();
  });
  ro.observe(host);

  let lost = false;
  const lostH = (e: Event) => {
    e.preventDefault();
    lost = true;
    stop();
    onLost();
  };
  const restoredH = () => {
    lost = false;
    resize();
    draw();
  };
  canvas.addEventListener('webglcontextlost', lostH);
  canvas.addEventListener('webglcontextrestored', restoredH);

  const draw = () => {
    if (lost) return;
    uniforms.uIntensity.value = cur.intensity;
    uniforms.uTint.value.set(cur.tint[0], cur.tint[1], cur.tint[2]);
    uniforms.uProgress.value = p.progress;
    uniforms.uDensity.value = p.density;
    renderer.render(scene, camera);
  };

  let raf = 0;
  let last = 0;
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    // o original soma 0,05 por quadro (≈ 3/s a 60 Hz): aqui por segundo, multiplicado pela velocidade
    uniforms.uTime.value += dt * 3 * p.speed;
    const k = 1 - Math.exp(-dt * 4);
    cur.intensity += (p.intensity - cur.intensity) * k;
    for (let i = 0; i < 3; i++) cur.tint[i]! += (p.tint[i]! - cur.tint[i]!) * k;
    draw();
  };
  function start() {
    if (raf || lost) return;
    last = 0;
    raf = requestAnimationFrame(loop);
  }
  function stop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  return {
    canvas,
    set(next) {
      Object.assign(p, next);
      if (next.tint && !raf) cur.tint = [...next.tint];
      if (next.intensity !== undefined && !raf) cur.intensity = next.intensity;
      if (!raf) draw();
    },
    start,
    stop,
    renderOnce: draw,
    dispose() {
      stop();
      ro.disconnect();
      canvas.removeEventListener('webglcontextlost', lostH);
      canvas.removeEventListener('webglcontextrestored', restoredH);
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
