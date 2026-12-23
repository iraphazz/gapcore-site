import { registerScene, type SceneHandle } from '../gl/gl-budget';
import { qualityTier } from '../gl/tier';

/**
 * Onda de luz atrás do globo do World (Ajuste 5.7). Partiu da variante "wave" do componente "Siri Wave" do 21st.dev.
 * Origem: referencias/21st-dev/siri-wave.txt. Autor e licença não informados no material de origem.
 *
 * O que mudou: paleta violeta no lugar do arco-íris; saída com alfa pré-multiplicado (sem caixa nem fundo preto); a onda
 * ocupa a largura toda e some nas bordas; as fases vêm prontas do JS (nada de números grandes no shader); erro de
 * compilação ou perda de contexto leva ao traço de luz em CSS (world.css), em vez de quebrar a cena.
 * Não tem rAF: world-stage.ts dá posição e força (da rolagem) e chama draw() no quadro que já existe.
 */
const VERT = `attribute vec2 aPos; void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }`;
const FRAG = `precision highp float;
uniform vec2 uRes;
uniform float uFase;   // 0 a 2 pi
uniform vec3 uVoz;     // grave, medio e agudo, 0 a 1
uniform float uAbre;   // 0 a 1: cresce do centro para os lados
uniform float uCentro; // centro da onda, -1 a 1
const float PI = 3.14159265;
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec3 faixa(int s){
  if (s == 0) return vec3(0.914, 0.863, 1.0);
  if (s == 1) return vec3(0.722, 0.502, 1.0);
  if (s == 2) return vec3(0.616, 0.306, 0.867);
  return vec3(0.482, 0.173, 0.749);
}
void main(){
  float aspect = uRes.x / uRes.y;
  vec2 q = gl_FragCoord.xy * 2.0 / uRes - 1.0;
  float xN = q.x - uCentro * 0.6;
  vec2 p = vec2(xN * aspect, q.y) / 0.62;
  float env = cos(PI * 0.5 * min(abs(0.62 * xN), 1.0));
  float A1 = 0.36 + 0.06 * uVoz.x;
  float A2 = A1 + 0.05 * uVoz.y + 0.06 * uVoz.z;
  float AB = 2.4 + 0.8 * uVoz.y;
  float I = 0.027 + 0.01 * uVoz.x;
  float yM = A1 * env * sin(p.x * 1.15 + uFase);
  vec3 col = vec3(0.0);
  for (int s = 0; s < 4; s++) {
    float ab = mix(-AB, AB, float(s) / 3.0);
    float yL = A2 * env * sin(p.x * 1.05 + uFase + ab);
    float d = p.y - yL;
    float linha = I / (sqrt(d * d + 0.0009) + 0.03);
    float fora = max(0.0, max(p.y - max(yM, yL), min(yM, yL) - p.y));
    float banda = I * 0.9 / (fora + 0.07);
    col += faixa(s) * (linha + banda) * 0.42;
  }
  float dM = p.y - yM;
  col += vec3(0.914, 0.863, 1.0) * 0.5 * I / (sqrt(dM * dM + 0.0009) + 0.03);
  col = pow(col, vec3(1.45));
  // some nas bordas de cima e de baixo, nas laterais e na frente de crescimento
  float v = 1.0 - smoothstep(0.45, 1.0, abs(q.y));
  float lado = exp(-pow(xN * 0.6, 2.0)) * (1.0 - smoothstep(0.66, 1.0, abs(q.x)));
  float frente = 1.0 - smoothstep(uAbre * 1.9 - 0.5, uAbre * 1.9 + 0.001, abs(xN));
  col *= v * lado * frente;
  col = min(col, vec3(1.0));
  float a = max(col.r, max(col.g, col.b));
  float n = (hash(gl_FragCoord.xy) - 0.5) / 255.0 * step(0.002, a);
  gl_FragColor = vec4(clamp(col + n, 0.0, 1.0), clamp(a + n, 0.0, 1.0));
}`;

export interface OndaVista {
  /** Centro, em px do elemento pai. */
  cx: number;
  cy: number;
  /** 0 a 1: opacidade. */
  forca: number;
  /** 0 a 1: quanto ela já cresceu do centro para os lados. */
  abre: number;
}
export interface Onda {
  set(v: OndaVista): void;
  /** Um quadro, com o relógio do rAF do World. */
  draw(now: number): void;
  /** Cria o contexto e compila o shader antes de a cena entrar na tela. */
  prepare(): void;
  resize(): void;
  destroy(): void;
}

/** `vigia`: no celular, abaixo de 50 FPS a onda dá lugar ao traço em CSS. */
export function createOnda(host: HTMLElement, vigia: () => boolean): Onda {
  const tier = qualityTier();
  let canvas: HTMLCanvasElement | null = null;
  let gl: WebGLRenderingContext | null = null;
  let u: Record<'uRes' | 'uFase' | 'uVoz' | 'uAbre' | 'uCentro', WebGLUniformLocation | null> | null = null;
  let scene: SceneHandle | null = null;
  let allowed = false;
  let desistiu = false;
  let W = 1;
  let vista: OndaVista = { cx: 0, cy: 0, forca: 0, abre: 0 };
  let tempo = 0;
  let antes = 0;
  let soma = 0;
  let n = 0;

  /** Sem a onda viva, o traço em CSS (::before de .world__onda) fica no lugar. */
  const viva = () => host.classList.toggle('is-gl', !!u && allowed && !desistiu);

  const programa = (): boolean => {
    if (!gl) return false;
    const sh = (tipo: number, src: string) => {
      const s = gl!.createShader(tipo);
      if (!s) return null;
      gl!.shaderSource(s, src);
      gl!.compileShader(s);
      return s;
    };
    const vs = sh(gl.VERTEX_SHADER, VERT);
    const fs = sh(gl.FRAGMENT_SHADER, FRAG);
    const p = gl.createProgram();
    if (!vs || !fs || !p) return false;
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      if (!gl.isContextLost()) console.warn('[world] onda indisponível', gl.getShaderInfoLog(fs) || gl.getProgramInfoLog(p));
      return false;
    }
    gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(p, 'aPos');
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    const loc = (nome: string) => gl!.getUniformLocation(p, nome);
    u = { uRes: loc('uRes'), uFase: loc('uFase'), uVoz: loc('uVoz'), uAbre: loc('uAbre'), uCentro: loc('uCentro') };
    return true;
  };

  const resize = () => {
    W = host.clientWidth || 1;
    if (!canvas || !gl) return;
    const k = Math.min(window.devicePixelRatio || 1, 1.5) * (tier === 'B2' || vigia() ? 0.5 : 0.65);
    canvas.width = Math.max(1, Math.round(W * k));
    canvas.height = Math.max(1, Math.round(host.clientHeight * k));
    gl.viewport(0, 0, canvas.width, canvas.height);
  };

  const pintar = () => {
    if (!gl || !u || !canvas) return;
    const t = tempo;
    gl.uniform2f(u.uRes, canvas.width, canvas.height);
    gl.uniform1f(u.uFase, (t * 1.5) % (Math.PI * 2));
    gl.uniform3f(
      u.uVoz,
      0.45 + 0.45 * Math.sin(t * 0.8) * Math.sin(t * 0.37 + 1),
      0.4 + 0.4 * Math.sin(t * 1.3 + 2) * Math.sin(t * 0.53),
      0.3 + 0.3 * Math.sin(t * 1.9 + 4) * Math.sin(t * 0.71 + 2),
    );
    gl.uniform1f(u.uAbre, vista.abre);
    gl.uniform1f(u.uCentro, (vista.cx / W) * 2 - 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const onLost = (e: Event) => {
    e.preventDefault();
    u = null;
    viva();
  };
  const onRestored = () => {
    if (programa()) resize();
    viva();
  };

  return {
    prepare() {
      if (canvas || (tier !== 'B1' && tier !== 'B2')) return;
      const c = document.createElement('canvas');
      gl = c.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
      if (!gl || !programa()) {
        gl = null;
        return;
      }
      canvas = c;
      c.addEventListener('webglcontextlost', onLost);
      c.addEventListener('webglcontextrestored', onRestored);
      host.append(c);
      resize();
      pintar(); // o primeiro desenho termina a compilação na GPU, longe da cena
      scene = registerScene({
        id: 'world-onda',
        el: host,
        priority: 15, // menor que a do globo (20): se faltar vaga, quem cede é a onda
        preemptible: true,
        integration: 'nova',
        start: () => {
          allowed = true;
          viva();
        },
        stop: () => {
          allowed = false;
          viva();
        },
      });
    },
    set(v) {
      vista = v;
      host.style.visibility = v.forca > 0.004 ? 'visible' : 'hidden';
      host.style.opacity = v.forca.toFixed(3);
      host.style.transform = `translateY(${v.cy.toFixed(1)}px) translateY(-50%)`;
      host.style.setProperty('--abre', v.abre.toFixed(3));
      host.style.setProperty('--cx', `${v.cx.toFixed(1)}px`);
    },
    draw(now) {
      const dt = antes ? (now - antes) / 1000 : 0;
      antes = now;
      if (!u || !allowed || desistiu || vista.forca <= 0.004) {
        soma = n = 0;
        return;
      }
      tempo += Math.min(0.05, dt);
      pintar();
      if (!vigia() || dt > 0.25) return;
      soma += dt;
      if (++n < 90) return;
      if (soma / n > 1 / 50) {
        desistiu = true;
        viva();
      }
      soma = n = 0;
    },
    resize,
    destroy() {
      scene?.unregister();
      canvas?.removeEventListener('webglcontextlost', onLost);
      canvas?.removeEventListener('webglcontextrestored', onRestored);
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
      canvas?.remove();
      host.classList.remove('is-gl');
      host.removeAttribute('style');
    },
  };
}
