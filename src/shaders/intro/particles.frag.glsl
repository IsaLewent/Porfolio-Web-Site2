// Circular Particles Points Renderer — Fragment Shader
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
