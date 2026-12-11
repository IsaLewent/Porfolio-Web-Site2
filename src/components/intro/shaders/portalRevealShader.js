// Custom GLSL Center-to-Edges Portal Reveal Shader (NO CSS clip-path!)
// Smoothly expands an organic, feathered, golden-rimmed transparent aperture from exact screen center (0.5, 0.5)
// outward to all four corners, revealing the live 3D Hero + Planet site underneath.

export const portalRevealVertexShader = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy * 2.0, 0.999, 1.0);
  }
`;

export const portalRevealFragmentShader = /* glsl */ `
  uniform float uProgress;
  uniform float uTime;
  uniform float uFeather;
  uniform float uNoiseDistort;
  uniform float uNoiseScale;
  uniform float uRimIntensity;
  uniform float uRimWidth;
  uniform vec2 uAspect;

  varying vec2 vUv;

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

  float fbm2(vec2 p) {
    float v = 0.0;
    v += 0.65 * snoise(p);
    v += 0.35 * snoise(p * 2.15 + vec2(4.2, -3.7));
    return v;
  }

  void main() {
    if (uProgress <= 0.001) {
      gl_FragColor = vec4(0.02, 0.02, 0.02, 1.0);
      return;
    }
    if (uProgress >= 0.999) discard;

    vec2 centered = (vUv - 0.5) * uAspect;
    float dist = length(centered);
    float maxRadius = length(0.5 * uAspect);

    float n = fbm2(centered * uNoiseScale + vec2(uTime * 0.35, -uTime * 0.25));
    float distortedDist = dist + n * uNoiseDistort * smoothstep(0.0, 0.18, uProgress) * (1.0 - smoothstep(0.85, 1.0, uProgress));

    float radius = mix(-uFeather * 1.35, maxRadius + uFeather * 1.4 + uNoiseDistort, uProgress);
    float mask = smoothstep(radius - uFeather, radius + uFeather * 0.45, distortedDist);

    if (mask < 0.002 && uProgress > 0.02) discard;

    vec3 backdropColor = vec3(0.02, 0.02, 0.02);
    vec3 siteGold      = vec3(0.812, 0.639, 0.333);
    vec3 warmCream     = vec3(0.960, 0.920, 0.760);

    float rimBand = exp(-pow((distortedDist - radius) / max(0.015, uRimWidth), 2.0));
    float activePortal = smoothstep(0.0, 0.08, uProgress) * (1.0 - smoothstep(0.88, 1.0, uProgress));
    vec3 rimColor = mix(siteGold, warmCream, smoothstep(0.35, 0.95, rimBand));

    vec3 finalColor = mix(backdropColor, rimColor * uRimIntensity, rimBand * activePortal * 0.82);
    float finalAlpha = clamp(mask + rimBand * activePortal * 0.28 * (1.0 - mask), 0.0, 1.0);

    gl_FragColor = vec4(finalColor, finalAlpha);
  }
`;

export const PORTAL_PRESETS = {
  1: {
    id: 1,
    name: "Altın Işık Halesi",
    subtitle: "İpeksi geniş geçiş · Lüks & ultra-smooth altın hale",
    diveDuration: 1.2,
    diveEase: "power3.in",
    diveTargetZ: -0.35,
    diveEndFov: 102,
    portalTriggerAt: 0.68,
    portalDuration: 1.15,
    portalEase: "expo.out",
    heroWakeAt: 0.26,
    feather: 0.24,
    noiseDistort: 0.02,
    noiseScale: 3.2,
    rimWidth: 0.085,
    rimIntensity: 1.18,
  },
};
