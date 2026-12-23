// 3D Paper Burn Shader (GPU Pre-Baked Simplex Noise Architecture):
// - Pass 1 (once on mount, <0.5ms): Bakes the static domain-warped 4-octave Simplex FBM burn field
//   and tactile paper fiber grain into a single GPU RenderTarget texture.
// - Pass 2 (live every frame): Performs 1 single texture2D() lookup per pixel + 1 lightweight
//   flicker snoise ONLY inside the narrow active flame band (~95% less GPU ALU on Tablet & Mobile).

import simplexNoise2D from "../../../shaders/common/simplexNoise2D.glsl?raw";
import paperBurnBakeVertRaw from "../../../shaders/intro/paperBurnBake.vert.glsl?raw";
import paperBurnBakeFragRaw from "../../../shaders/intro/paperBurnBake.frag.glsl?raw";
import paperBurnVertRaw from "../../../shaders/intro/paperBurn.vert.glsl?raw";
import paperBurnFragRaw from "../../../shaders/intro/paperBurn.frag.glsl?raw";

export const paperBurnBakeVertexShader = paperBurnBakeVertRaw;

export const paperBurnBakeFragmentShader = paperBurnBakeFragRaw.replace(
  "// @inject:simplexNoise2D",
  () => simplexNoise2D,
);

export const paperBurnVertexShader = paperBurnVertRaw;

export const paperBurnFragmentShader = paperBurnFragRaw.replace(
  "// @inject:simplexNoise2D",
  () => simplexNoise2D,
);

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
