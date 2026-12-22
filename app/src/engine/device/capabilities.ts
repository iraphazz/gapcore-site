/** Leitura única do aparelho, usada para escolher o nível inicial da figura (engine/particles/quality.ts). */

export interface Capabilities {
  webgl: boolean;
  /** Nome do renderizador WebGL ('' se desconhecido). */
  gpu: string;
  /** Renderização por software (SwiftShader, llvmpipe, Microsoft Basic Render). */
  software: boolean;
  /** GPU dedicada reconhecida (NVIDIA, Radeon RX, Apple M). */
  dedicated: boolean;
  deviceMemory: number | null;
  cores: number | null;
  coarse: boolean;
  saveData: boolean;
  reducedMotion: boolean;
  /** Tela de celular: toque e lado menor da tela abaixo de 768 px. */
  phone: boolean;
  /** Janela larga (>= 1024 px). */
  largeScreen: boolean;
}

const SOFTWARE = /swiftshader|llvmpipe|microsoft basic render/i;
const DEDICATED = /nvidia|radeon rx|apple m\d/i;

interface NavigatorExtras {
  deviceMemory?: number;
  connection?: { saveData?: boolean };
}

function probeGpu(): { webgl: boolean; gpu: string } {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl');
    if (!gl) return { webgl: false, gpu: '' };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return { webgl: true, gpu };
  } catch {
    return { webgl: false, gpu: '' };
  }
}

let cached: Capabilities | null = null;

export function detectCapabilities(): Capabilities {
  if (cached) return cached;
  const nav = navigator as Navigator & NavigatorExtras;
  const { webgl, gpu } = probeGpu();
  const coarse = matchMedia('(pointer: coarse)').matches;
  cached = {
    webgl,
    gpu,
    software: SOFTWARE.test(gpu),
    dedicated: DEDICATED.test(gpu),
    deviceMemory: typeof nav.deviceMemory === 'number' ? nav.deviceMemory : null,
    cores: typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : null,
    coarse,
    saveData: nav.connection?.saveData === true,
    reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
    phone: coarse && Math.min(screen.width, screen.height) < 768,
    largeScreen: window.innerWidth >= 1024,
  };
  return cached;
}
