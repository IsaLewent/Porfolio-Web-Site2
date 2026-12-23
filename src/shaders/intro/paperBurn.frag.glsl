// Intro Stage 2 — Live 3D Paper Burn Fragment Shader (Single texture2D lookup + localized gold ember band)

uniform sampler2D uBakedBurnMap;
uniform float uProgress;
uniform float uTime;
uniform float uNoiseScale;
uniform float uEdgeWidth;
uniform float uFlickerSpeed;
uniform float uFlameIntensity;
uniform vec2 uAspect;

varying vec2 vUv;

// @inject:simplexNoise2D

void main() {
  if (uProgress <= 0.001) {
    gl_FragColor = vec4(0.898, 0.898, 0.878, 1.0);
    return;
  }

  vec2 baked = texture2D(uBakedBurnMap, vUv).rg;
  float burnMap = baked.r;
  float fiber = (baked.g - 0.5) * 0.1;

  float threshold = mix(-uEdgeWidth * 1.6, 1.0 + uEdgeWidth * 1.4, uProgress);
  float roughDiff = burnMap - threshold;

  if (roughDiff < -0.048) discard;

  float charWidth = uEdgeWidth * 1.65;
  float flameWidth = uEdgeWidth;

  if (roughDiff > charWidth + 0.048) {
    vec3 paperColor = vec3(0.898, 0.898, 0.878) + vec3(fiber);
    gl_FragColor = vec4(paperColor, 1.0);
    return;
  }

  vec2 p = (vUv - 0.5) * uAspect;
  float microDetail = snoise(p * uNoiseScale * 5.2 + vec2(0.0, -uTime * uFlickerSpeed)) * 0.032;
  float n = clamp(burnMap + microDetail, 0.0, 1.0);
  float diff = n - threshold;

  if (diff < -0.012) discard;

  vec3 paperColor = vec3(0.898, 0.898, 0.878) + vec3(fiber);
  vec3 charOuter = vec3(0.224, 0.212, 0.196);
  vec3 charInner = vec3(0.075, 0.062, 0.048);

  vec3 goldAmber   = vec3(0.812, 0.639, 0.333);
  vec3 warmYellow  = vec3(0.985, 0.820, 0.320);
  vec3 hotCoreGold = vec3(1.000, 0.945, 0.620);

  float charMask = 1.0 - smoothstep(flameWidth * 0.55, charWidth, diff);
  float innerCharMask = 1.0 - smoothstep(flameWidth * 0.35, flameWidth * 1.05, diff);
  vec3 col = mix(paperColor, charOuter, charMask * 0.88);
  col = mix(col, charInner, innerCharMask * 0.92);

  float flameRim = 1.0 - smoothstep(0.0, flameWidth * 0.72, diff);
  float hotCore  = 1.0 - smoothstep(-0.006, flameWidth * 0.28, diff);
  float flicker  = 0.88 + 0.18 * sin(uTime * 11.0 + burnMap * 22.0);

  vec3 flameColor = mix(goldAmber, warmYellow, smoothstep(0.15, 0.75, flameRim));
  flameColor = mix(flameColor, hotCoreGold, hotCore);
  flameColor *= uFlameIntensity * flicker;

  float burnActive = smoothstep(0.0, 0.04, uProgress);
  col = mix(col, flameColor, flameRim * burnActive);

  float alpha = smoothstep(-0.012, 0.018, diff);
  gl_FragColor = vec4(col, alpha);
}
