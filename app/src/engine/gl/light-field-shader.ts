/**
 * Campo de Luz (Fase 5.5, 6.1; refeito no Ajuste 5.6). Partiu da técnica do componente "Shader Animation" do 21st.dev.
 * Origem: referencias/21st-dev/shader-animation.txt. Licença não informada no material de origem; autor não
 * informado. Código e cores próprios da GAPCORE; nenhum asset do original.
 *
 * O original traça fios em 1/|d|, com d = fract(t) − length(uv) + mod(uv.x + uv.y, 0.2). Isso serrilhava por três motivos:
 *   1. mod() salta de 0,2 para 0 a cada período: um corte seco em diagonal, com degraus de pixel;
 *   2. 1/|d| é infinito no centro do fio, mais fino que um pixel: linhas pontilhadas;
 *   3. o canvas tem metade da resolução, o que dobrava o tamanho dos degraus.
 * Agora a ondulação é contínua (senos), cada anel tem perfil gaussiano largo, muito maior que um pixel, e nasce e some por
 * transparência (sem o salto do fract). Com luz assim macia, a meia resolução não aparece; um ruído de 1/255 evita faixas.
 */

export const LIGHT_FIELD_VERT = /* glsl */ `
void main() {
  gl_Position = vec4(position, 1.0);
}
`;

export const LIGHT_FIELD_FRAG = /* glsl */ `
precision highp float;
uniform vec2 uResolution;
uniform float uTime;      // já multiplicado pela velocidade (uSpeed) no JS; só avança quando visível
uniform float uIntensity; // 0–1
uniform vec3 uTint;       // violeta da seção (tokens)
uniform float uProgress;  // 0–1: a luz sobe com a rolagem
uniform float uDensity;   // ~1: espaçamento dos anéis
uniform vec3 uBase;       // cor de fundo da seção (ex.: o preto violáceo em que a luz do Hero termina)

float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

void main(void) {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uResolution.xy) / uResolution.y; // y de -1 a 1
  float aspect = uResolution.x / uResolution.y;
  // os anéis saem de um ponto abaixo da tela: são arcos de luz que sobem
  vec2 q = vec2(uv.x / max(1.0, aspect * 0.8), uv.y + mix(2.3, 1.45, uProgress)) * uDensity;
  float ang = atan(q.x, max(q.y, 0.001));
  float t = uTime * 0.02;
  float d = length(q) + 0.022 * sin(ang * 3.0 + t * 5.0) + 0.012 * sin(ang * 7.0 - t * 8.0);

  float luz = 0.0;
  float nucleo = 0.0;
  for (int i = 0; i < 4; i++) {
    float f = fract(t + float(i) * 0.25);      // vida do anel
    float env = sin(f * 3.14159265);           // nasce e some sem salto
    env *= env;
    float r = 0.35 + f * 1.9;
    float x = d - r;
    float w = x > 0.0 ? 0.07 : 0.34;           // borda de cima definida, cauda longa para baixo
    luz += env * exp(-x * x / (w * w));
    nucleo += env * exp(-x * x / 0.0022);
  }

  vec3 claro = vec3(0.91, 0.86, 1.0);
  vec3 col = uTint * luz * 0.62 + mix(uTint, claro, 0.55) * nucleo * 0.3;
  col += uTint * 0.5 * exp(-dot(q, q) * 0.9);  // a fonte da luz, embaixo
  // as laterais e o alto voltam ao fundo
  float vig = (1.0 - smoothstep(0.55, 1.15, abs(uv.x) / aspect)) * (1.0 - smoothstep(0.1, 1.15, uv.y) * 0.7);
  float abre = smoothstep(0.0, 0.6, uProgress);

  vec3 c = uBase + col * uIntensity * vig * abre;
  gl_FragColor = vec4(c + (hash(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
}
`;
