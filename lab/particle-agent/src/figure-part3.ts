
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
