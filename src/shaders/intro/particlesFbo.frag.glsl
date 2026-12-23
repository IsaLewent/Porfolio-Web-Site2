// Circular Particles GPGPU Position Simulation — FBO Fragment Shader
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

// @inject:curlNoise4D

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
