// Works Hover Preview — Rounded SDF + Directional Liquid Silk Swap + Subtle Chromatic Gold Rim

uniform sampler2D uTexPrev;
uniform sampler2D uTexCurr;
uniform float uSwitchProgress;
uniform float uSwitchDir;
uniform float uSwitchWarp;
uniform float uProgress;
uniform float uTime;
uniform vec2 uElastic;
uniform float uChromaAmount;
uniform float uGoldRim;
uniform vec2 uAspect;

varying vec2 vUv;
varying float vCurveEnergy;
varying float vSideEdge;

float sdRoundedBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}

vec3 sampleCover(sampler2D tex, vec2 uv) {
  return texture2D(tex, clamp(uv, 0.002, 0.998)).rgb;
}

void main() {
  float p = clamp(uProgress, 0.0, 1.0);
  if (p <= 0.002) discard;

  vec2 boxP = (vUv - 0.5) * uAspect;
  vec2 halfBox = uAspect * 0.5;
  float cornerR = 0.044 * min(uAspect.x, uAspect.y);
  float dist = sdRoundedBox(boxP, halfBox - vec2(0.004), cornerR);
  float edgeMask = 1.0 - smoothstep(-0.004, 0.004, dist);
  if (edgeMask <= 0.002) discard;

  // Directional liquid silk morph between Project A (uTexPrev) -> Project B (uTexCurr)
  float sw = clamp(uSwitchProgress, 0.0, 1.0);
  float switchWave = sin(sw * 3.14159265);

  float axisY = uSwitchDir > 0.0 ? (1.0 - vUv.y) : vUv.y;
  float silkRipple = sin(vUv.x * 7.0 + uTime * 5.0) * 0.065 * switchWave
                   + sin(vUv.x * 3.14159265) * 0.08 * switchWave;
  float front = mix(-0.22, 1.22, sw);
  float liquidMask = smoothstep(front - 0.24, front + 0.12, axisY + silkRipple);
  float mixFactor = sw >= 0.999 ? 1.0 : (1.0 - liquidMask);

  float shiftAmp = uSwitchWarp * 0.22;
  vec2 prevUv = vUv + vec2(0.0, -uSwitchDir * sw * shiftAmp);
  vec2 currUv = vUv + vec2(0.0, uSwitchDir * (1.0 - sw) * shiftAmp);

  float elMag = length(uElastic);
  float activeSplit = (sin(p * 3.14159265) + switchWave * 0.8 + elMag * 0.45)
                    * uChromaAmount * (0.4 + 0.6 * vSideEdge);
  vec2 chromaOff = vec2(activeSplit, activeSplit * 0.35);

  vec3 prevCol;
  vec3 currCol;
  if (activeSplit > 0.00025) {
    prevCol = vec3(
      sampleCover(uTexPrev, prevUv + chromaOff).r,
      sampleCover(uTexPrev, prevUv).g,
      sampleCover(uTexPrev, prevUv - chromaOff).b
    );
    currCol = vec3(
      sampleCover(uTexCurr, currUv + chromaOff).r,
      sampleCover(uTexCurr, currUv).g,
      sampleCover(uTexCurr, currUv - chromaOff).b
    );
  } else {
    prevCol = sampleCover(uTexPrev, prevUv);
    currCol = sampleCover(uTexCurr, currUv);
  }

  vec3 color = mix(prevCol, currCol, mixFactor);

  vec3 siteGold = vec3(0.812, 0.639, 0.333);
  float seamBand = smoothstep(0.18, 0.0, abs((axisY + silkRipple) - front)) * switchWave;
  color += siteGold * seamBand * uGoldRim * 0.32;

  float borderLine = smoothstep(-0.014, -0.003, dist) * edgeMask;
  float curveGlow = clamp((sin(p * 3.14159265) + switchWave * 0.6 + elMag * 0.5) * uGoldRim, 0.0, 1.0);
  vec3 borderTint = mix(vec3(0.08, 0.08, 0.08), siteGold, clamp(curveGlow * 1.4, 0.0, 1.0));
  color = mix(color, borderTint, borderLine * (0.28 + curveGlow * 0.58));

  float sheen = pow(clamp(vCurveEnergy, 0.0, 1.0), 2.0) * sin(p * 3.14159265) * uGoldRim * 0.18;
  color += siteGold * sheen * (0.4 + 0.6 * vSideEdge);

  float fadeIn = smoothstep(0.0, 0.18, p);
  gl_FragColor = vec4(color, edgeMask * fadeIn);
}
