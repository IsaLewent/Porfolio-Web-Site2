// Intro Stage 2 — Paper Burn Pre-Bake Fragment Shader (4-octave domain-warped Simplex FBM + paper fiber)

uniform float uNoiseScale;
uniform float uWarpStrength;
uniform vec2 uAspect;

varying vec2 vUv;

// @inject:simplexNoise2D

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.52;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += a * (snoise(p) * 0.5 + 0.5);
    p = rot * p * 2.05 + vec2(17.1, 31.7);
    a *= 0.5;
  }
  return clamp(v, 0.0, 1.0);
}

void main() {
  vec2 p = (vUv - 0.5) * uAspect;

  vec2 warp = vec2(
    fbm(p * uNoiseScale * 0.75 + vec2(3.2, 1.7)),
    fbm(p * uNoiseScale * 0.75 + vec2(8.4, 5.1))
  );
  vec2 samplePos = p * uNoiseScale + (warp - 0.5) * uWarpStrength;
  float burnMap = fbm(samplePos);

  float fiber = snoise(p * 42.0) * 0.012 + snoise(p * 110.0) * 0.007;
  float encodedFiber = clamp(fiber * 10.0 + 0.5, 0.0, 1.0);

  gl_FragColor = vec4(burnMap, encodedFiber, 0.0, 1.0);
}
