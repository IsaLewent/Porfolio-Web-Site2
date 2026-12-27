// Circular Particles GPGPU Position Simulation — FBO Fragment Shader
uniform float uTime;
uniform sampler2D uInfo;
uniform vec3 uRayOrigin;
uniform vec3 uRayDir;
uniform float uPointerActive;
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
uniform float uHold;
uniform float uHoldContract;
uniform float uHoldSpeedBoost;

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

    float speedMult = 1.0 + uHover * uHoverSpeedBoost + uHold * uHoldSpeedBoost;
    float angle = safeAngle - info.y * 0.1 * speedMult * mix(0.5, 1.0, circularForce);
    float coreRadius = mix(0.2, 0.44, clamp(info.x - 0.5, 0.0, 1.0));
    float fullTargetRadius = mix(info.x, 1.8, (sin(angle * 2.0 + uTime * 0.1) * 0.45) + 0.5);
    float totalContract = clamp(uHover * uHoverContract + uHold * uHoldContract, 0.0, 0.45);
    float targetRadius = mix(coreRadius, fullTargetRadius, bloomFactor) * (1.0 - totalContract);

    float activeBloom = step(0.01, uSpread) * (1.0 - step(0.995, clampedSpread));
    float radialLerp = mix(mix(0.2, 0.5, circularForce), 0.42, activeBloom);
    radius += (targetRadius - radius) * radialLerp;

    // Single lightweight sin() + free 3D curlForce.z for organic, non-static 3D Z-depth (zero extra noise cost)
    // Holding smoothly focuses the undulating 3D cloud into an energized portal ring aligned with the shutters
    vec3 curlForce = curl(pos.xyz * 2.5 * info.x, uTime * 0.4, 0.1);
    float zWave = sin(angle * uZFreq + uTime * uZSpeed + info.x * 6.28318);
    float depthScale = mix(0.2, 1.0, bloomFactor) * (1.0 - uHold * 0.42);
    float targetZ = zWave * uZAmplitude * depthScale;

    vec3 targetPos = vec3(cos(angle) * radius, sin(angle) * radius, targetZ);
    pos.xy += (targetPos.xy - pos.xy) * mix(0.1, 0.15, activeBloom);
    pos.z  += (targetPos.z - pos.z) * 0.09;

    pos.xy += curlForce.xy * (0.004 * mix(0.45, 1.0, bloomFactor));
    pos.z  += curlForce.z * uZCurlScale * depthScale;

    // True 3D Volumetric Camera-Ray Repulsion (accounts for full X, Y, AND Z perspective depth!):
    // Computes shortest 3D perpendicular distance from each particle to the camera's live mouse ray
    // instead of flattening interaction onto a z=0 plane.
    vec3 toParticle = pos.xyz - uRayOrigin;
    float rayProj = max(0.0, dot(toParticle, uRayDir));
    vec3 closestOnRay = uRayOrigin + uRayDir * rayProj;
    vec3 rayDelta = pos.xyz - closestOnRay;
    float rayDist = length(rayDelta);

    // Subtle volumetric cone radius so particles at every Z layer respond uniformly on screen;
    // smoothly suppresses center ray push during hover/hold so contracting vortex hugs the button cleanly
    float lockSuppress = clamp(uHover * 0.45 + uHold * 0.95, 0.0, 1.0);
    float mouseForce = uPointerActive
        * (1.0 - smoothstep(0.0, 0.42, rayDist))
        * (1.0 - lockSuppress);

    if (mouseForce > 0.0005) {
        // Perpendicular radial escape vector (naturally includes angled 3D Z from perspective ray)
        vec3 fallbackRadial = vec3(cos(info.x * 6.2831853), sin(info.x * 6.2831853), 0.0);
        vec3 radialDir = rayDist > 0.0005 ? (rayDelta / rayDist) : fallbackRadial;

        // Volumetric 3D depth dispersion along the ray:
        // Front particles bloom gently toward camera, back particles scatter deeper,
        // and even z ≈ 0 particles split organically in 3D via per-particle signature (info.y) + subtle wake
        float depthSplit = clamp(pos.z * 1.45 + (info.y - 0.75) * 2.4, -1.0, 1.0);
        vec3 push3D = normalize(radialDir - uRayDir * (depthSplit * 0.62) + uRayDir * 0.24);
        pos.xyz += push3D * mouseForce * 0.068;
    }

    // Keep Z bounded cleanly after 3D volumetric repulsion so particles never clip the camera near-plane
    pos.z = clamp(pos.z, -0.95, 0.95);

    float prevEnergy = clamp(pos.w, 0.0, 1.0);
    float nextEnergy = clamp(max(prevEnergy * uMouseGlowDecay, mouseForce * 1.15), 0.0, 1.0);

    gl_FragColor = vec4(pos.xyz, nextEnergy);
}
