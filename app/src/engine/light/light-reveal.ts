/*!
 * Light reveal (GAPCORE) — derivado de "Scroll Gradient Reveal" por Cycloto (https://cycloto.com), licença MIT.
 * Copyright (c) 2026 Cycloto. Texto da licença: /licenses/LICENSE-scroll-gradient-reveal.txt
 * Origem: https://21st.dev/@cycloto/components/scroll-gradient-reveal (publicado em 12/12/2026)
 *
 * Porte sem React. Mantido o fragment shader original (ramp, sino, grow, rise, banda, grão); acrescentado só
 * `uArc` (curvatura da borda: 0 = colina original, > 0 = horizonte em arco). O módulo não lê a rolagem:
 * o progresso vem do ScrollTrigger (setProgress). Desenha só quando o progresso muda e só perto da tela.
 */

export interface LightRevealOptions {
  /** Cor antes da revelação. */
  beforeColor: string;
  /** A borda colorida da colina, do claro ao escuro (até 6 cores). */
  gradient: string[];
  /** Cor depois da revelação (dentro da colina). */
  afterColor: string;
  /** Altura da colina (0 = plana, 1,5 = muito alta). */
  waveHeight: number;
  /** Largura da colina (0,05 = ponta estreita, 1 = domo largo). */
  waveWidth: number;
  /** Posição da colina: 0 = esquerda, 0,5 = meio, 1 = direita. */
  wavePosition: number;
  /** Largura da borda colorida (0,05–1). */
  softness: number;
  /** Grão de filme contra o banding (0–20). */
  grain: number;
  /** Curvatura da borda (0 = colina; > 0 = arco de horizonte). */
  arc: number;
  /** Teto de densidade de pixels (o original usa 1,5). */
  dprMax: number;
  /** 'webgl' (padrão) ou 'css' (fallback sem GPU: estático, B3 ou sem WebGL). */
  mode: 'webgl' | 'css';
}

export interface LightReveal {
  /** Progresso da revelação, 0 a 1 (já sem a pausa final: o ScrollTrigger cuida dela). */
  setProgress(p: number): void;
  setOptions(o: Partial<LightRevealOptions>): void;
  readonly mode: 'webgl' | 'css';
  destroy(): void;
}

const MAX_COLORS = 8; // before + up to 6 gradient colours + after

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

// Turn any CSS colour into [r, g, b] numbers between 0 and 1.
let colorCtx: CanvasRenderingContext2D | null = null;
function toRGB(input: string): [number, number, number] {
  let str = String(input || '#000').trim();
  if (!colorCtx) colorCtx = document.createElement('canvas').getContext('2d');
  if (colorCtx) {
    colorCtx.fillStyle = '#000';
    colorCtx.fillStyle = str;
    str = String(colorCtx.fillStyle);
  }
  if (str[0] === '#') {
    const n = parseInt(str.slice(1, 7), 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }
  const nums = str.match(/[\d.]+/g);
  if (nums && nums.length >= 3) return [+nums[0]! / 255, +nums[1]! / 255, +nums[2]! / 255];
  return [0, 0, 0];
}

// ---------- WebGL ----------

const VERT = 'attribute vec2 aPos; void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }';
const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uP;
uniform vec3 uCol[${MAX_COLORS}];
uniform float uCount;
uniform float uAmp;
uniform float uWidth;
uniform float uCenter;
uniform float uBand;
uniform float uGrain;
uniform float uArc;
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
// Walk through the colour list: 0 = before colour, 1 = after colour.
vec3 ramp(float t){
  float seg = t * (uCount - 1.0);
  vec3 c = uCol[0];
  for (int i = 1; i < ${MAX_COLORS}; i++) {
    if (float(i) < uCount) {
      float k = clamp(seg - float(i - 1), 0.0, 1.0);
      c = mix(c, uCol[i], k);
    }
  }
  return c;
}
void main(){
  vec2 uv = gl_FragCoord.xy / uRes;
  float p = clamp(uP, 0.0, 1.0);
  // The hill grows quickly at first (one scroll click shows a glow)...
  float g = clamp(p / 0.5, 0.0, 1.0);
  float grow = 1.0 - (1.0 - g) * (1.0 - g);
  // ...while the whole thing rises slowly, then faster, to cover the screen.
  float rise = p * p * (3.0 - 2.0 * p);
  rise = pow(rise, 1.35);
  // On tall (portrait) screens, widen the hill so it doesn't look like a spike.
  float aspect = uRes.x / uRes.y;
  float w = uWidth * clamp(1.6 / aspect, 1.0, 1.9);
  float a = (uv.x - uCenter) / max(w, 0.01);
  float bell = exp(-a * a);
  float edge = rise * (1.0 + uBand + 0.02) + uAmp * grow * bell;
  // GAPCORE: horizon arc (0 = the original hill)
  float dx = uv.x - uCenter;
  edge -= uArc * dx * dx;
  float t = clamp((edge - uv.y) / max(uBand, 0.001), 0.0, 1.0);
  t = t * t * (3.0 - 2.0 * t);
  vec3 col = ramp(t);
  col += (hash(gl_FragCoord.xy + fract(uP * 97.0)) - 0.5) * (uGrain / 255.0);
  gl_FragColor = vec4(col, 1.0);
}
`;

interface GLState {
  gl: WebGLRenderingContext;
  prog: WebGLProgram;
  vs: WebGLShader;
  fs: WebGLShader;
  buf: WebGLBuffer;
  u: Record<string, WebGLUniformLocation | null>;
}

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

// Frees everything the GPU holds. Safe with missing parts.
function freeGL(
  gl: WebGLRenderingContext,
  p: { prog?: WebGLProgram | null; vs?: WebGLShader | null; fs?: WebGLShader | null; buf?: WebGLBuffer | null },
) {
  if (gl.isContextLost()) return;
  gl.useProgram(null);
  if (p.prog) {
    if (p.vs) gl.detachShader(p.prog, p.vs);
    if (p.fs) gl.detachShader(p.prog, p.fs);
    gl.deleteProgram(p.prog);
  }
  if (p.vs) gl.deleteShader(p.vs);
  if (p.fs) gl.deleteShader(p.fs);
  if (p.buf) gl.deleteBuffer(p.buf);
}

function initGL(canvas: HTMLCanvasElement): GLState | null {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, premultipliedAlpha: false });
  if (!gl) return null;
  const vs = compile(gl, gl.VERTEX_SHADER, VERT);
  const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
  const prog = vs && fs ? gl.createProgram() : null;
  if (!vs || !fs || !prog) {
    freeGL(gl, { vs, fs, prog });
    return null;
  }
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    freeGL(gl, { vs, fs, prog });
    return null;
  }
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  if (!buf) {
    freeGL(gl, { vs, fs, prog });
    return null;
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  // One big triangle that covers the screen.
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const u: Record<string, WebGLUniformLocation | null> = {};
  ['uRes', 'uP', 'uCol', 'uCount', 'uAmp', 'uWidth', 'uCenter', 'uBand', 'uGrain', 'uArc'].forEach(
    (n) => (u[n] = gl.getUniformLocation(prog, n)),
  );
  return { gl, prog, vs, fs, buf, u };
}

/**
 * Cria a luz sobre `stage` (o elemento que recebe as variáveis CSS --p e --wave-x do fallback),
 * desenhando em `canvas`. O contexto WebGL só nasce quando o progresso sai de 0 com o palco perto da tela,
 * e é liberado quando o palco se afasta (margem de 1 tela).
 */
export function createLightReveal(stage: HTMLElement, canvas: HTMLCanvasElement, options: LightRevealOptions): LightReveal {
  let o: LightRevealOptions = { ...options };
  let mode: 'webgl' | 'css' = o.mode;
  let gl: GLState | null = null;
  let progress = 0;
  let drawn = -1;
  let raf = 0;
  let near = true;
  let colorsFor = '';
  let colors = new Float32Array(MAX_COLORS * 3);

  const colorList = () => [o.beforeColor, ...o.gradient.filter(Boolean).slice(0, MAX_COLORS - 2), o.afterColor];

  const toCss = (reason: string) => {
    mode = 'css';
    stage.dataset.light = 'css';
    stage.dataset.lightReason = reason;
    canvas.style.visibility = 'hidden';
  };
  if (mode === 'css') toCss('opcao');
  else stage.dataset.light = 'webgl';

  const release = () => {
    if (gl) freeGL(gl.gl, gl);
    gl?.gl.getExtension('WEBGL_lose_context')?.loseContext();
    gl = null;
  };

  const ensureGL = (): boolean => {
    if (mode !== 'webgl') return false;
    if (gl) return true;
    // Um contexto perdido de propósito não volta no mesmo canvas: troca por um novo.
    if (canvas.dataset.used) {
      const fresh = canvas.cloneNode(false) as HTMLCanvasElement;
      canvas.replaceWith(fresh);
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas = fresh;
      canvas.addEventListener('webglcontextlost', onLost);
    }
    gl = initGL(canvas);
    canvas.dataset.used = '1';
    if (!gl) toCss('sem-webgl');
    return !!gl;
  };

  const draw = () => {
    const p = progress;
    stage.style.setProperty('--p', p.toFixed(4));
    stage.style.setProperty('--wave-x', `${(o.wavePosition * 100).toFixed(1)}%`);
    // Em repouso (p = 0) nada é desenhado: o fundo continua o preto puro da seção.
    const on = p > 0;
    stage.classList.toggle('is-lit', on);
    if (mode !== 'webgl') return;
    canvas.style.visibility = on ? 'visible' : 'hidden';
    if (!on || !near || !ensureGL() || !gl) return;
    const list = colorList();
    const key = list.join('|');
    if (colorsFor !== key) {
      colors = new Float32Array(MAX_COLORS * 3);
      list.forEach((c, i) => colors.set(toRGB(c), i * 3));
      colorsFor = key;
    }
    const dpr = Math.min(window.devicePixelRatio || 1, o.dprMax);
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
    const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const { gl: c, u } = gl;
    c.viewport(0, 0, w, h);
    c.uniform2f(u.uRes!, w, h);
    c.uniform1f(u.uP!, p);
    c.uniform3fv(u.uCol!, colors);
    c.uniform1f(u.uCount!, list.length);
    c.uniform1f(u.uAmp!, o.waveHeight);
    c.uniform1f(u.uWidth!, o.waveWidth);
    c.uniform1f(u.uCenter!, o.wavePosition);
    c.uniform1f(u.uBand!, Math.max(0.02, o.softness));
    c.uniform1f(u.uGrain!, o.grain);
    c.uniform1f(u.uArc!, o.arc);
    c.drawArrays(c.TRIANGLES, 0, 3);
  };

  // Desenho sob demanda: no máximo um quadro por mudança.
  const request = () => {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      if (drawn === progress) return;
      drawn = progress;
      draw();
    });
  };

  const onLost = (e: Event) => {
    e.preventDefault();
    gl = null;
    toCss('contexto-perdido');
    drawn = -1;
    request();
  };
  canvas.addEventListener('webglcontextlost', onLost);

  const io = new IntersectionObserver(
    ([entry]) => {
      near = entry?.isIntersecting ?? false;
      if (!near) release();
      else {
        drawn = -1;
        request();
      }
    },
    { rootMargin: '100% 0px' },
  );
  io.observe(stage);

  const ro = new ResizeObserver(() => {
    drawn = -1;
    request();
  });
  ro.observe(stage);

  draw();

  return {
    setProgress(p) {
      progress = clamp01(p);
      request();
    },
    setOptions(next) {
      o = { ...o, ...next };
      drawn = -1;
      request();
    },
    get mode() {
      return mode;
    },
    destroy() {
      if (raf) cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      canvas.removeEventListener('webglcontextlost', onLost);
      release();
    },
  };
}
