// Circular Particles GPGPU Shaders (mobile HalfFloat compatibility,
// NaN-safe mouse repulsion, and HiDPI point-size clamping).

import curlNoise4D from "../../../shaders/common/curlNoise4D.glsl?raw";
import particlesFboFragRaw from "../../../shaders/intro/particlesFbo.frag.glsl?raw";
import particlesVertRaw from "../../../shaders/intro/particles.vert.glsl?raw";
import particlesFragRaw from "../../../shaders/intro/particles.frag.glsl?raw";

export const particlesFboFragmentShader = particlesFboFragRaw.replace(
  "// @inject:curlNoise4D",
  () => curlNoise4D,
);

export const particlesVertexShader = particlesVertRaw;
export const particlesFragmentShader = particlesFragRaw;
