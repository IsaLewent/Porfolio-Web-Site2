// Ported directly from Yuri Artiukh / ParticlesCircle GPGPU project
// with mobile HalfFloat compatibility, NaN-safe mouse repulsion, and HiDPI point-size clamping.

const curlNoiseGLSL = /* glsl */ `
#define PI 3.1415926538

const float EPS = 0.001;
vec4 mod289(vec4 x) {
    return x - floor(x * (1.0 / 289.0)) * 289.0;
}
float mod289(float x) {
    return x - floor(x * (1.0 / 289.0)) * 289.0;
}
vec4 permute(vec4 x) {
    return mod289(((x*34.0)+1.0)*x);
}
float permute(float x) {
    return mod289(((x*34.0)+1.0)*x);
}
vec4 taylorInvSqrt(vec4 r) {
    return 1.79284291400159 - 0.85373472095314 * r;
}
float taylorInvSqrt(float r) {
    return 1.79284291400159 - 0.85373472095314 * r;
}
vec4 grad4(float j, vec4 ip) {
    const vec4 ones = vec4(1.0, 1.0, 1.0, -1.0);
    vec4 p, s;
    p.xyz = floor( fract (vec3(j) * ip.xyz) * 7.0) * ip.z - 1.0;
    p.w = 1.5 - dot(abs(p.xyz), ones.xyz);
    s = vec4(lessThan(p, vec4(0.0)));
    p.xyz = p.xyz + (s.xyz*2.0 - 1.0) * s.www;
    return p;
}
#define F4 0.309016994374947451

vec4 simplexNoiseDerivatives (vec4 v) {
    const vec4  C = vec4( 0.138196601125011, 0.276393202250021, 0.414589803375032, -0.447213595499958);
    vec4 i = floor(v + dot(v, vec4(F4)) );
    vec4 x0 = v -   i + dot(i, C.xxxx);
    vec4 i0;
    vec3 isX = step( x0.yzw, x0.xxx );
    vec3 isYZ = step( x0.zww, x0.yyz );
    i0.x = isX.x + isX.y + isX.z;
    i0.yzw = 1.0 - isX;
    i0.y += isYZ.x + isYZ.y;
    i0.zw += 1.0 - isYZ.xy;
    i0.z += isYZ.z;
    i0.w += 1.0 - isYZ.z;
    vec4 i3 = clamp( i0, 0.0, 1.0 );
    vec4 i2 = clamp( i0-1.0, 0.0, 1.0 );
    vec4 i1 = clamp( i0-2.0, 0.0, 1.0 );
    vec4 x1 = x0 - i1 + C.xxxx;
    vec4 x2 = x0 - i2 + C.yyyy;
    vec4 x3 = x0 - i3 + C.zzzz;
    vec4 x4 = x0 + C.wwww;
    i = mod289(i);
    float j0 = permute( permute( permute( permute(i.w) + i.z) + i.y) + i.x);
    vec4 j1 = permute( permute( permute( permute (
    i.w + vec4(i1.w, i2.w, i3.w, 1.0 ))
    + i.z + vec4(i1.z, i2.z, i3.z, 1.0 ))
    + i.y + vec4(i1.y, i2.y, i3.y, 1.0 ))
    + i.x + vec4(i1.x, i2.x, i3.x, 1.0 ));
    vec4 ip = vec4(1.0/294.0, 1.0/49.0, 1.0/7.0, 0.0) ;
    vec4 p0 = grad4(j0, ip);
    vec4 p1 = grad4(j1.x, ip);
    vec4 p2 = grad4(j1.y, ip);
    vec4 p3 = grad4(j1.z, ip);
    vec4 p4 = grad4(j1.w, ip);
    vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
    p0 *= norm.x;
    p1 *= norm.y;
    p2 *= norm.z;
    p3 *= norm.w;
    p4 *= taylorInvSqrt(dot(p4, p4));
    vec3 values0 = vec3(dot(p0, x0), dot(p1, x1), dot(p2, x2));
    vec2 values1 = vec2(dot(p3, x3), dot(p4, x4));
    vec3 m0 = max(0.5 - vec3(dot(x0, x0), dot(x1, x1), dot(x2, x2)), 0.0);
    vec2 m1 = max(0.5 - vec2(dot(x3, x3), dot(x4, x4)), 0.0);
    vec3 temp0 = -6.0 * m0 * m0 * values0;
    vec2 temp1 = -6.0 * m1 * m1 * values1;
    vec3 mmm0 = m0 * m0 * m0;
    vec2 mmm1 = m1 * m1 * m1;
    float dx = temp0[0] * x0.x + temp0[1] * x1.x + temp0[2] * x2.x + temp1[0] * x3.x + temp1[1] * x4.x + mmm0[0] * p0.x + mmm0[1] * p1.x + mmm0[2] * p2.x + mmm1[0] * p3.x + mmm1[1] * p4.x;
    float dy = temp0[0] * x0.y + temp0[1] * x1.y + temp0[2] * x2.y + temp1[0] * x3.y + temp1[1] * x4.y + mmm0[0] * p0.y + mmm0[1] * p1.y + mmm0[2] * p2.y + mmm1[0] * p3.y + mmm1[1] * p4.y;
    float dz = temp0[0] * x0.z + temp0[1] * x1.z + temp0[2] * x2.z + temp1[0] * x3.z + temp1[1] * x4.z + mmm0[0] * p0.z + mmm0[1] * p1.z + mmm0[2] * p2.z + mmm1[0] * p3.z + mmm1[1] * p4.z;
    return vec4(dx, dy, dz, 0.0) * 49.0;
}

vec3 curl( in vec3 p, in float noiseTime, in float persistence ) {
    vec4 xNoisePotentialDerivatives = vec4(0.0);
    vec4 yNoisePotentialDerivatives = vec4(0.0);
    for (int i = 0; i < 2; ++i) {
        float twoPowI = pow(2.0, float(i));
        float scale = 0.5 * twoPowI * pow(persistence, float(i));
        xNoisePotentialDerivatives += simplexNoiseDerivatives(vec4(p * twoPowI, noiseTime)) * scale;
        yNoisePotentialDerivatives += simplexNoiseDerivatives(vec4((p + vec3(123.4, 129845.6, -1239.1)) * twoPowI, noiseTime)) * scale;
    }
    return vec3(
        yNoisePotentialDerivatives[1] - xNoisePotentialDerivatives[1],
        yNoisePotentialDerivatives[2] - xNoisePotentialDerivatives[2],
        yNoisePotentialDerivatives[0] - xNoisePotentialDerivatives[0]
    );
}
`;

export const particlesFboFragmentShader = /* glsl */ `
uniform float uTime;
uniform sampler2D uInfo;
uniform vec3 uMouse;
uniform float uSpread;
uniform float uSpreadLag;
uniform float uZAmplitude;
uniform float uZCurlScale;
uniform float uZFreq;
uniform float uZSpeed;
uniform float uMouseGlowDecay;
uniform float uHover;
uniform float uHoverContract;
uniform float uHoverSpeedBoost;

${curlNoiseGLSL}

void main() {
    vec2 uv = gl_FragCoord.xy / resolution.xy;

    vec4 pos = texture2D(texturePosition, uv);
    vec4 info = texture2D(uInfo, uv);

    float radius = length(pos.xy);
    // Safe polar angle guard: prevents atan(0, 0) collapse if a particle is pushed near origin
    float safeAngle = radius > 0.0005 ? atan(pos.y, pos.x) : (info.x * 6.2831853);
    float circularForce = 1.0 - smoothstep(0.5, 1.4, abs(pos.x - radius));

    // Strictly clamped [0..1] per-particle spiral bloom (fixes radius overshoot on staggered lag!)
    float lagOffset = (info.y - 0.5) * uSpreadLag;
    float denom = max(0.25, 1.0 - uSpreadLag);
    float clampedSpread = clamp((uSpread - lagOffset) / denom, 0.0, 1.0);
    float bloomFactor = clampedSpread * clampedSpread * (3.0 - 2.0 * clampedSpread);

    float speedMult = 1.0 + uHover * uHoverSpeedBoost;
    float angle = safeAngle - info.y * 0.1 * speedMult * mix(0.5, 1.0, circularForce);
    float coreRadius = mix(0.2, 0.44, clamp(info.x - 0.5, 0.0, 1.0));
    float fullTargetRadius = mix(info.x, 1.8, (sin(angle * 2.0 + uTime * 0.1) * 0.45) + 0.5);
    float targetRadius = mix(coreRadius, fullTargetRadius, bloomFactor) * (1.0 - uHover * uHoverContract);

    float activeBloom = step(0.01, uSpread) * (1.0 - step(0.995, clampedSpread));
    float radialLerp = mix(mix(0.2, 0.5, circularForce), 0.42, activeBloom);
    radius += (targetRadius - radius) * radialLerp;

    // Single lightweight sin() + free 3D curlForce.z for organic, non-static 3D Z-depth (zero extra noise cost)
    vec3 curlForce = curl(pos.xyz * 2.5 * info.x, uTime * 0.4, 0.1);
    float zWave = sin(angle * uZFreq + uTime * uZSpeed + info.x * 6.28318);
    float depthScale = mix(0.2, 1.0, bloomFactor);
    float targetZ = zWave * uZAmplitude * depthScale;

    vec3 targetPos = vec3(cos(angle) * radius, sin(angle) * radius, targetZ);
    pos.xy += (targetPos.xy - pos.xy) * mix(0.1, 0.15, activeBloom);
    pos.z  += (targetPos.z - pos.z) * 0.09;

    // Safe Mouse/Touch Repulsion + FREE decaying golden energy trail stored in pos.w!
    // Soften center repulsion slightly while hovering ENTER so magnetic contraction stays silky smooth
    vec3 mouseDelta = pos.xyz - uMouse.xyz;
    float mouseDist = length(mouseDelta.xy);
    float mouseForce = (1.0 - smoothstep(0.0, 0.4, mouseDist)) * (1.0 - uHover * 0.5);
    vec3 pushDirection = mouseDist > 0.0001 ? normalize(mouseDelta) + 0.001 : vec3(0.0);

    pos.xy += curlForce.xy * (0.004 * mix(0.45, 1.0, bloomFactor));
    pos.z  += curlForce.z * uZCurlScale * depthScale;
    pos.z   = clamp(pos.z, -0.75, 0.75);
    pos.xyz += pushDirection * mouseForce * 0.06;

    float prevEnergy = clamp(pos.w, 0.0, 1.0);
    float nextEnergy = clamp(max(prevEnergy * uMouseGlowDecay, mouseForce * 1.15), 0.0, 1.0);

    gl_FragColor = vec4(pos.xyz, nextEnergy);
}
`;

export const particlesVertexShader = /* glsl */ `
uniform sampler2D texturePosition;
uniform float uTime;
uniform float uPixelRatio;
uniform float uPointScale;
uniform float uMinBrightness;
uniform float uColorEnabled;
uniform vec3 uInnerColor;
uniform vec3 uOuterColor;
uniform vec3 uSpeedColor;
uniform vec3 uPointerColor;
uniform float uInnerRadius;
uniform float uOuterRadius;
uniform float uSpeedMix;
uniform float uPointerBoost;
uniform float uHover;
uniform vec3 uHoverColor;
uniform float uHoverColorMix;
uniform float uHoverLumaBoost;

attribute vec2 referenceUVs;

varying vec3 vColor;

void main() {
    vec4 gpgpuPosition = texture2D(texturePosition, referenceUVs);

    float angle = atan(gpgpuPosition.y, gpgpuPosition.x);
    float r = length(gpgpuPosition.xy);

    vec4 mvPosition = modelViewMatrix * vec4(gpgpuPosition.xyz, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float baseLuma = max(uMinBrightness, sin(angle + uTime * 1.0) * 0.45 + 0.1);

    if (uColorEnabled > 0.5) {
        // Radius gradient: inner radius -> site gold (#cfa355), outer radius -> luminous white
        float radialT = smoothstep(uInnerRadius, uOuterRadius, r);
        vec3 baseTint = mix(uInnerColor, uOuterColor, radialT);

        // Live orbital speed factor (matches FBO circularForce without extra texture lookups)
        float orbitalSpeed = 1.0 - smoothstep(0.5, 1.4, abs(gpgpuPosition.x - r));
        baseTint = mix(baseTint, uSpeedColor, orbitalSpeed * uSpeedMix);

        // Persistent decaying golden trail on mouse/touch interaction (from FBO pos.w)
        float pointerEnergy = clamp(gpgpuPosition.w, 0.0, 1.0);
        vec3 finalTint = mix(baseTint, uPointerColor, smoothstep(0.02, 0.65, pointerEnergy));
        // ENTER hover magnetic gold warm-shift & subtle luminous energization
        finalTint = mix(finalTint, uHoverColor, uHover * uHoverColorMix * (1.0 - radialT * 0.35));
        float nearLensFade = smoothstep(0.12, 0.65, -mvPosition.z);
        float finalLuma = (baseLuma * (1.0 + orbitalSpeed * 0.18) + pointerEnergy * uPointerBoost) * (1.0 + uHover * uHoverLumaBoost);

        vColor = finalTint * finalLuma * nearLensFade;
    } else {
        float nearLensFade = smoothstep(0.12, 0.65, -mvPosition.z);
        vColor = vec3(baseLuma * nearLensFade);
    }

    // Responsive DPR-aware point size, safely clamped to prevent GPU overdraw during camera dive
    float depth = max(0.35, -mvPosition.z);
    gl_PointSize = clamp(2.5 * uPixelRatio * uPointScale * (1.0 / depth), 1.0, 26.0);
}
`;

export const particlesFragmentShader = /* glsl */ `
uniform float uOpacity;
varying vec3 vColor;

void main() {
    vec2 uv = gl_PointCoord.xy;
    float dist = distance(uv, vec2(0.5));

    float alpha = (1.0 - step(0.5, dist)) * uOpacity;
    if (alpha < 0.01) discard;

    gl_FragColor = vec4(vColor, alpha);

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
}
`;
