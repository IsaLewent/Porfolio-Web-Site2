// Custom GLSL Center-to-Edges Portal Reveal — Vertex Shader
varying vec2 vUv;

void main() {
  vUv = uv;
  gl_Position = vec4(position.xy * 2.0, 0.999, 1.0);
}
