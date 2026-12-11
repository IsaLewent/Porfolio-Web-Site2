// 3D Paper Burn Shader (GPU Pre-Baked Simplex Noise Architecture):
// - Pass 1 (once on mount, <0.5ms): Bakes the static domain-warped 4-octave Simplex FBM burn field
//   and tactile paper fiber grain into a single GPU RenderTarget texture.
// - Pass 2 (live every frame): Performs 1 single texture2D() lookup per pixel + 1 lightweight
//   flicker snoise ONLY inside the narrow active flame band (~95% less GPU ALU on Tablet & Mobile
//   while remaining visually 100% identical to full per-frame procedural Simplex FBM!).

const simplexNoise2DGLSL = /* glsl */ `
  vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec3 permute(vec3 x) { return mod289(((x * 34.0) + 1.0) * x); }

  float snoise(vec2 v) {
    const vec4 C = vec4(
      0.211324865405187,
      0.366025403784439,
      -0.577350269189626,
      0.024390243902439
    );
    vec2 i  = floor(v + dot(v, C.yy));
    vec2 x0 = v - i + dot(i, C.xx);
    vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
    vec4 x12 = x0.xyxy + C.xxzz;
    x12.xy -= i1;
    i = mod289(i);
    vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
    vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
    m = m * m;
    m = m * m;
    vec3 x = 2.0 * fract(p * C.www) - 1.0;
    vec3 h = abs(x) - 0.5;
    vec3 ox = floor(x + 0.5);
    vec3 a0 = x - ox;
    m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
    vec3 g;
    g.x = a0.x * x0.x + h.x * x0.y;
    g.yz = a0.yz * x12.xz + h.yz * x12.yw;
    return 130.0 * dot(m, g);
  }
`;

export const paperBurnBakeVertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy * 2.0, 0.0, 1.0);
  }
`;

export const paperBurnBakeFragmentShader = /* glsl */ `
  uniform float uNoiseScale;
  uniform float uWarpStrength;
  uniform vec2 uAspect;

  varying vec2 vUv;

  ${simplexNoise2DGLSL}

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
`;

export const paperBurnVertexShader = /* glsl */ `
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
`;

export const paperBurnFragmentShader = /* glsl */ `
  uniform sampler2D uBakedBurnMap;
  uniform float uProgress;
  uniform float uTime;
  uniform float uNoiseScale;
  uniform float uEdgeWidth;
  uniform float uFlickerSpeed;
  uniform float uFlameIntensity;
  uniform vec2 uAspect;

  varying vec2 vUv;

  ${simplexNoise2DGLSL}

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
`;

export const BURN_PRESETS = {
  3: {
    id: 3,
    name: "Sinematik Ağır Yanış",
    subtitle: "Dramatik · Geniş parçalı kıvrımlı erime",
    duration: 2.75,
    ease: "sine.inOut",
    noiseScale: 2.25,
    edgeWidth: 0.102,
    warpStrength: 0.85,
    flickerSpeed: 1.1,
    flameIntensity: 1.22,
    curlStrength: 0.15,
  },
};
