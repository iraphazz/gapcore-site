/*! Glass Reveal renderer — porte de zanwei/glass-icon-reveal (MIT, https://github.com/zanwei/glass-icon-reveal). Ver NOTICE.ts. */
import { BOX, type LogoData } from './sdf';
import { FRAG, VERT } from './shader';
import { endOf, frameAt, type Frame, type Settings } from './timeline';
import './NOTICE';

/**
 * Renderizador WebGL2 (uma passada) e o "motor" do canvas, portados do original. Mudanças da GAPCORE:
 *  - halo e contorno como uniforms (uHaloCol, uRimCol);
 *  - tamanho da textura por nível (512 ou 1024);
 *  - o tempo vem de fora (rolagem): sem loop, sem replay por clique; desenha só quando algo muda;
 *  - DPR máximo 1,5; `freeze()` para o gl-budget (quadro parado).
 * Mantidos: pausa por IntersectionObserver, perda/restauração de contexto, quadro parado com movimento reduzido.
 */

function createRenderer(canvas: HTMLCanvasElement, TEX: number) {
  const gl = canvas.getContext('webgl2', { antialias: false, premultipliedAlpha: false });
  if (!gl) return null;
  const compile = (type: number, src: string) => {
    const sh = gl.createShader(type)!;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) || 'shader');
    return sh;
  };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) || 'program');
  gl.useProgram(prog);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const U: Record<string, WebGLUniformLocation | null> = {};
  const count = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS) as number;
  for (let i = 0; i < count; i++) {
    const info = gl.getActiveUniform(prog, i)!;
    U[info.name] = gl.getUniformLocation(prog, info.name);
  }

  const sdfTex = gl.createTexture();
  const colTex = gl.createTexture();
  gl.uniform1i(U.uSdf ?? null, 0);
  gl.uniform1i(U.uCol ?? null, 1);
  let hasLogo = false;

  const params = (filter: number) => {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  };

  function setLogo(logo: LogoData) {
    gl!.activeTexture(gl!.TEXTURE0);
    gl!.bindTexture(gl!.TEXTURE_2D, sdfTex);
    gl!.pixelStorei(gl!.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.R16F, TEX, TEX, 0, gl!.RED, gl!.FLOAT, logo.sdf);
    params(gl!.LINEAR);

    gl!.activeTexture(gl!.TEXTURE1);
    gl!.bindTexture(gl!.TEXTURE_2D, colTex);
    gl!.pixelStorei(gl!.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA8, gl!.RGBA, gl!.UNSIGNED_BYTE, logo.canvas);
    gl!.pixelStorei(gl!.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl!.generateMipmap(gl!.TEXTURE_2D);
    params(gl!.LINEAR_MIPMAP_LINEAR);
    hasLogo = true;
  }

  function render(fr: Frame, w: number, h: number, tilePx: number, halo: [number, number, number], rim: [number, number, number]) {
    if (!hasLogo) return;
    gl!.viewport(0, 0, w, h);
    gl!.uniform2f(U.uCenter ?? null, w / 2, h / 2);
    gl!.uniform1f(U.uTile ?? null, tilePx);
    gl!.uniform1f(U.uTexSize ?? null, TEX);
    gl!.uniform1f(U.uBoxFrac ?? null, BOX);
    for (const k in fr) {
      const v = fr[k as keyof Frame];
      if (typeof v === 'number' && U[k]) gl!.uniform1f(U[k]!, v);
    }
    gl!.uniform3fv(U.uBg ?? null, fr.uBg);
    gl!.uniform3fv(U.uPlateCol ?? null, fr.uPlateCol);
    gl!.uniform3fv(U.uLogoCol ?? null, fr.uLogoCol);
    gl!.uniform2fv(U.uLogoOff ?? null, fr.uLogoOff);
    gl!.uniform3fv(U.uHaloCol ?? null, halo);
    gl!.uniform3fv(U.uRimCol ?? null, rim);
    gl!.drawArrays(gl!.TRIANGLES, 0, 3);
  }

  function dispose() {
    gl!.deleteTexture(sdfTex);
    gl!.deleteTexture(colTex);
    gl!.deleteProgram(prog);
    gl!.getExtension('WEBGL_lose_context')?.loseContext();
  }

  return { setLogo, render, dispose };
}

export interface GlassLive {
  settings: Settings;
  /** Tempo da revelação (segundos), vindo da rolagem. */
  time: number;
  halo: [number, number, number];
  rim: [number, number, number];
}

export interface GlassEngine {
  setLogo(data: LogoData): void;
  invalidate(): void;
  /** gl-budget: false = quadro parado (nada é redesenhado). */
  setAllowed(on: boolean): void;
  readonly end: number;
  dispose(): void;
}

/** Dono do canvas: um novo por montagem (contexto perdido não volta no mesmo elemento). Desenha só quando muda. */
export function startGlassEngine(wrap: HTMLElement, TEX: number, live: { current: GlassLive }): GlassEngine | null {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
  wrap.appendChild(canvas);

  let renderer: ReturnType<typeof createRenderer> = null;
  try {
    renderer = createRenderer(canvas, TEX);
  } catch (err) {
    console.error(err);
  }
  if (!renderer) {
    canvas.remove();
    return null;
  }

  let logo: LogoData | null = null;
  let dirty = true;
  let visible = false;
  let allowed = true;
  let lost = false;
  let raf = 0;

  function tick() {
    raf = 0;
    const { settings: P, time, halo, rim } = live.current;
    if (dirty && logo && renderer && !lost && allowed) {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const cw = canvas.clientWidth;
      const ch = canvas.clientHeight;
      const w = Math.max(1, Math.round(cw * dpr));
      const h = Math.max(1, Math.round(ch * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      const tile = Math.min(P.tileSize, Math.min(cw, ch) / 1.75);
      renderer.render(frameAt(Math.min(time, endOf(P)), P), w, h, tile * dpr, halo, rim);
      dirty = false;
    }
  }
  function kick() {
    if (raf || !visible || lost || !allowed) return;
    raf = requestAnimationFrame(tick);
  }

  const io = new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? false;
    if (visible) kick();
    else if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  });
  io.observe(wrap);
  const ro = new ResizeObserver(() => {
    dirty = true;
    kick();
  });
  ro.observe(wrap);

  const onLost = (e: Event) => {
    e.preventDefault();
    lost = true;
  };
  const onRestored = () => {
    lost = false;
    try {
      renderer = createRenderer(canvas, TEX);
      if (renderer && logo) renderer.setLogo(logo);
    } catch (err) {
      console.error(err);
    }
    dirty = true;
    kick();
  };
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);

  return {
    setLogo(data) {
      logo = data;
      renderer?.setLogo(data);
      dirty = true;
      kick();
    },
    invalidate() {
      dirty = true;
      kick();
    },
    setAllowed(on) {
      allowed = on;
      if (on) kick();
      else if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    },
    get end() {
      return endOf(live.current.settings);
    },
    dispose() {
      if (raf) cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      renderer?.dispose();
      canvas.remove();
    },
  };
}
