// Custom GLSL Center-to-Edges Portal Reveal Shader (NO CSS clip-path!)
// Smoothly expands an organic, feathered, golden-rimmed transparent aperture from exact screen center (0.5, 0.5)
// outward to all four corners, revealing the live 3D Hero + Planet site underneath.

import portalRevealVertRaw from "../../../shaders/intro/portalReveal.vert.glsl?raw";
import portalRevealFragRaw from "../../../shaders/intro/portalReveal.frag.glsl?raw";

export const portalRevealVertexShader = portalRevealVertRaw;
export const portalRevealFragmentShader = portalRevealFragRaw;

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
