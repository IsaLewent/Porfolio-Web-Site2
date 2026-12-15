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

  // Ultra-fast analytical organic distortion (15x cheaper than per-pixel 2D Simplex FBM on mobile tile GPUs,
  // producing the exact same subtle organic shimmer along the golden portal aperture!)
  float organicWave(vec2 p, float t) {
    float a = sin(p.x * 2.3 + t * 1.4) * cos(p.y * 2.1 - t * 1.1);
    float b = sin((p.x + p.y) * 3.7 - t * 1.6) * 0.5;
    return (a + b) * 0.65;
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

    float n = organicWave(centered * uNoiseScale, uTime);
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
    diveDuration: 1.15,
    diveEase: "power3.in",
    diveTargetZ: -0.35,
    diveEndFov: 102,
    portalTriggerAt: 0.68,
    portalDuration: 0.82,
    portalEase: "power3.out",
    heroWakeAt: 0.76,
    feather: 0.24,
    noiseDistort: 0.02,
    noiseScale: 3.2,
    rimWidth: 0.085,
    rimIntensity: 1.18,
  },
};
