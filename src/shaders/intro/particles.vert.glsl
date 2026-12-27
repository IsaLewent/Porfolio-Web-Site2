// Circular Particles Points Renderer — Vertex Shader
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
uniform float uHold;
uniform float uHoldColorMix;
uniform float uHoldLumaBoost;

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
        // Synchronized two-tier Hover (warm pre-lock) + Hold (molten gold surge) energization
        float lockColorMix = clamp(uHover * uHoverColorMix + uHold * uHoldColorMix, 0.0, 0.95);
        finalTint = mix(finalTint, uHoverColor, lockColorMix * (1.0 - radialT * 0.3));
        float nearLensFade = smoothstep(0.12, 0.65, -mvPosition.z);
        float lockLumaBoost = uHover * uHoverLumaBoost + uHold * uHoldLumaBoost;
        float finalLuma = (baseLuma * (1.0 + orbitalSpeed * 0.18) + pointerEnergy * uPointerBoost) * (1.0 + lockLumaBoost);

        vColor = finalTint * finalLuma * nearLensFade;
    } else {
        float nearLensFade = smoothstep(0.12, 0.65, -mvPosition.z);
        vColor = vec3(baseLuma * nearLensFade);
    }

    // Responsive DPR-aware point size, safely clamped to prevent GPU overdraw during camera dive
    float depth = max(0.35, -mvPosition.z);
    gl_PointSize = clamp(2.5 * uPixelRatio * uPointScale * (1.0 / depth), 1.0, 26.0);
}
