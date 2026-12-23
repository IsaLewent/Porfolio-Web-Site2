// Works Hover Preview — 2-Phase Apple macOS Genie Vertex Shader + Row Switch + 2D Elastic Physics

uniform float uProgress;
uniform float uGenieStrength;
uniform float uSwitchProgress;
uniform float uSwitchDir;
uniform float uSwitchWarp;
uniform float uTime;
uniform vec2 uElastic;
uniform float uElasticStrength;
uniform float uElasticBillow;
uniform float uSweepOrigin;
uniform float uSweepReach;
uniform float uNeckWidth;
uniform vec2 uPlaneSize;

varying vec2 vUv;
varying float vCurveEnergy;
varying float vSideEdge;

void main() {
  const float PI = 3.14159265359;

  vUv = uv;
  vec3 pos = position;

  // Existing uniform range: uProgress = 0.0 (collapsed at anchor) -> 1.0 (open flat card).
  // Map to Apple Genie minimize progress g: 0.0 (normal flat card) -> 1.0 (sucked into bottom anchor).
  float p = clamp(uProgress, 0.0, 1.0);
  float g = (1.0 - p) * clamp(uGenieStrength, 0.0, 1.0);
  float midPhase = sin(p * PI);

  float sw = clamp(uSwitchProgress, 0.0, 1.0);
  float switchWave = sin(sw * PI);
  float centerArch = sin(uv.x * PI);
  float vertArch = sin(uv.y * PI);

  // 1. TWO-PHASE APPLE macOS GENIE VERTICAL MOTION (Strictly flat horizontal rows — zero bowing!):
  //    - Phase 1 (g: 0.0 -> 0.50): bottom edge pulls down to anchor while top edge stays near the top.
  //    - Phase 2 (g: 0.25 -> 1.0): top edge descends with delay, flowing down through the funnel.
  float anchorY = -0.18;
  float bottomProgress = smoothstep(0.0, 0.50, g);
  float topProgress    = smoothstep(0.25, 1.0, g);

  float bottomEdgeY = mix(0.0, anchorY, bottomProgress);
  float topEdgeY    = mix(1.0, anchorY, topProgress);
  float currentY    = mix(bottomEdgeY, topEdgeY, uv.y);

  // 2. STATIONARY COSINE S-CURVE FUNNEL (Evaluated on deformed currentY, NOT uv.y!):
  //    Zero-slope tangents at both top (1.0) and bottom (0.0) with smooth inflection point at 0.5.
  float funnelY     = clamp((currentY - anchorY) / (1.0 - anchorY), 0.0, 1.0);
  float funnelCurve = 0.5 - 0.5 * cos(PI * funnelY);
  float pinchAmount = smoothstep(0.0, 0.55, g);
  float genieWidth  = mix(1.0, mix(uNeckWidth, 1.0, funnelCurve), pinchAmount);

  // Project-to-project subtle waist ripple (preserved when switching rows at p = 1.0)
  float switchPinch = 1.0 - switchWave * uSwitchWarp * 0.26 * vertArch;
  float widthScale  = max(0.04, genieWidth * switchPinch);

  // 3. HORIZONTAL COMPRESSION TOWARD ANCHOR X (Exact macOS asymmetric/symmetric S-curve):
  //    uSweepOrigin shifts anchorX to bottom-left / bottom-center / bottom-right seamlessly.
  float targetX = uSweepOrigin * uSweepReach * uPlaneSize.x * 0.62;
  pos.x = mix(targetX, pos.x, max(0.04, genieWidth)) * max(0.04, switchPinch);
  float baseY = (currentY - 0.5) * uPlaneSize.y;

  // 4. Project-to-project directional liquid flow bend (A -> B, preserved)
  float flowBendY = -uSwitchDir * switchWave * uSwitchWarp * 0.14 * uPlaneSize.y * centerArch;
  float flowShearX = sin((uv.y - sw) * 6.28318) * switchWave * uSwitchWarp * 0.045 * uPlaneSize.x;
  baseY += flowBendY;
  pos.x += flowShearX;

  // 5. Continuous 2D Elastic Jelly / Silk Mouse Inertia (active when open, scales cleanly with p)
  vec2 el = uElastic * uElasticStrength * (p * p);
  float yFromCenter = uv.y * 2.0 - 1.0;
  float xFromCenter = uv.x * 2.0 - 1.0;

  float bowX   = -el.x * (1.0 - yFromCenter * yFromCenter) * uPlaneSize.x * 0.14;
  float bowY   = -el.y * (1.0 - xFromCenter * xFromCenter) * uPlaneSize.y * 0.16;
  float shearX = -el.x * (uv.y - 0.5) * uPlaneSize.x * 0.10;
  float shearY = -el.y * (uv.x - 0.5) * uPlaneSize.y * 0.08;
  pos.x += bowX + shearX;
  baseY += bowY + shearY;

  // Keep macOS Genie rows flat & level in Z; reserve subtle Z billow for elastic mouse & row switch
  float elMag = length(el);
  float billowZ = centerArch * vertArch * (elMag * uElasticBillow + switchWave * uSwitchWarp * 0.16);

  pos.y = baseY;
  pos.z += billowZ;

  vCurveEnergy = clamp(
    (1.0 - min(widthScale, 1.0)) * 1.15 + max(midPhase, switchWave * 0.65) * 0.45 + elMag * 0.7,
    0.0,
    1.0
  );
  vSideEdge = abs(uv.x - 0.5) * 2.0;

  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
