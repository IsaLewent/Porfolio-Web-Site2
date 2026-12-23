// Intro Stage 2 — Live 3D Paper Burn Vertex Shader (Subtle Z-curl along active flame ridge)

uniform float uProgress;
uniform float uTime;
uniform float uNoiseScale;
uniform float uCurlStrength;

varying vec2 vUv;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float vNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i + vec2(0.0, 0.0)), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

void main() {
  vUv = uv;
  vec3 pos = position;

  if (uProgress > 0.001 && uProgress < 0.999) {
    float n = vNoise(uv * uNoiseScale + vec2(uTime * 0.12, -uTime * 0.08));
    float activeBand = exp(-pow((n - uProgress) * 5.0, 2.0));
    float lift = activeBand * uCurlStrength * smoothstep(0.0, 0.12, uProgress) * (1.0 - smoothstep(0.88, 1.0, uProgress));
    pos.z += lift;
  }

  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
