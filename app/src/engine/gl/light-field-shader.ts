/**
 * Campo de Luz (Fase 5.5, 6.1): reimplementação da técnica do componente "Shader Animation" do 21st.dev.
 * Origem: referencias/21st-dev/shader-animation.txt. Licença não informada no material de origem; autor não
 * informado. Código e cores próprios da GAPCORE; nenhum asset do original.
 *
 * Técnica preservada: quad em tela cheia; anéis de linha em fract(t) − length(uv) + mod(uv.x + uv.y, 0.2);
 * o laço 3×5 com um deslocamento por canal. Mudança: o original soma R, G e B separados (arco-íris); aqui os
 * três canais viram intensidade (núcleo) + diferença entre canais (halo), pintados em preto → violeta → branco.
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
uniform float uProgress;  // 0–1: abre e fecha o campo com a rolagem
uniform float uDensity;   // ~1: espaçamento dos anéis
uniform vec3 uBase;       // cor de fundo da seção (ex.: o preto violáceo em que a luz do Hero termina)

// O original usa fract(t)·5: os anéis passam ~60% do ciclo além da borda (tela vazia). Num fundo de ambiente
// o alcance fica em 2,2 (raio visível), para sempre haver anéis na tela.
#define REACH 2.2

void main(void) {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uResolution.xy) / min(uResolution.x, uResolution.y);
  vec2 q = uv * uDensity;
  float t = uTime * 0.05;
  float lineWidth = 0.002;

  vec3 c = vec3(0.0);
  for (int j = 0; j < 3; j++) {
    for (int i = 0; i < 5; i++) {
      c[j] += lineWidth * float(i * i) / abs(fract(t - 0.01 * float(j) + float(i) * 0.01) * REACH - length(q) + mod(q.x + q.y, 0.2));
    }
  }

  // núcleo (média dos canais) e halo (o deslocamento entre canais, só como franja violeta)
  float core = clamp((c.r + c.g + c.b) / 3.0, 0.0, 4.0);
  float halo = clamp(abs(c.r - c.b), 0.0, 2.0);
  // ganho: o original soma os canais crus (cada um já é ~1 sobre o fio); a média precisa de ~3×
  // ganho moderado: fios nítidos, o espaço entre eles volta ao preto
  float line = core * core;
  vec3 col = uTint * clamp(line * 2.2, 0.0, 1.0);
  col += vec3(1.0) * smoothstep(0.7, 2.2, core) * 0.5;           // só o centro dos fios chega ao branco
  col += mix(uTint, vec3(0.86, 0.78, 1.0), 0.35) * clamp(halo * halo * 2.0, 0.0, 1.0) * 0.35;

  // abertura pela rolagem: um disco de luz que cresce a partir do centro
  float r = length(uv);
  float R = mix(-0.4, 2.6, uProgress);
  float open = 1.0 - smoothstep(R - 0.7, R, r);
  // vinheta: as bordas voltam ao preto (o texto por cima fica legível)
  float vig = 1.0 - smoothstep(0.55, 1.7, r) * 0.65;

  gl_FragColor = vec4(uBase + col * uIntensity * open * vig, 1.0);
}
`;
