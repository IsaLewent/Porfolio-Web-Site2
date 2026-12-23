import * as THREE from "three";
import { useEffect, useRef } from "react";
import gsap from "gsap";
import { WORKS_DISTORTION_LOCKED } from "./worksDistortionPresets";

const GENIE_VERTEX_SHADER = /* glsl */ `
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
`;

const GENIE_FRAGMENT_SHADER = /* glsl */ `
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
`;

/**
 * Kilitlenen Works Masaüstü WebGL Hover Önizleme Bileşeni (Örnek 3 — Sinematik İvmeli Süpürge):
 * - Yalnızca masaüstünde (isDesktopHoverMode) mount edilir; mobil/tablette 0 WebGL yükü.
 * - Gizliyken ve animasyon oturunca rAF döngüsünü tamamen durdurur (%0 GPU / %0 CPU).
 * - İlk giriş (süpürge çekişi) tamamlanmadan başka proje satırına geçilirse animasyonu bozmaz;
 *   mevcut girişi pürüzsüzce progress=1.0'a tamamlayıp ardından yeni projeye yönlü sıvı geçişi başlatır
 *   (görsel asla distortion halinde takılı kalmaz!).
 */
const WorksDistortionPreview = ({
  projects,
  activeIndex,
  velocityRef = null,
  sweepOriginRef = null,
  apiRef = null,
  cardWidth = 540,
  cardHeight = 304,
  className = "",
}) => {
  const canvasRef = useRef(null);
  const engineRef = useRef(null);
  const activeIndexRef = useRef(activeIndex);
  const renderedIndexRef = useRef(0);

  const overscanX = 1.56;
  const overscanY = 1.46;
  const canvasWidth = Math.round(cardWidth * overscanX);
  const canvasHeight = Math.round(cardHeight * overscanY);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
      stencil: false,
      depth: true,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(canvasWidth, canvasHeight, false);
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    const aspect = canvasWidth / Math.max(1, canvasHeight);
    const camera = new THREE.PerspectiveCamera(36, aspect, 0.1, 20);
    camera.position.set(0, 0, 2.95);

    const visH = 2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(18));
    const planeH = visH / overscanY;
    const planeW = planeH * (cardWidth / Math.max(1, cardHeight));

    const geometry = new THREE.PlaneGeometry(planeW, planeH, 64, 64);

    const fallbackTex = new THREE.DataTexture(
      new Uint8Array([14, 14, 14, 255]),
      1,
      1,
    );
    fallbackTex.needsUpdate = true;

    const p = WORKS_DISTORTION_LOCKED;
    const material = new THREE.ShaderMaterial({
      vertexShader: GENIE_VERTEX_SHADER,
      fragmentShader: GENIE_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTexPrev: { value: fallbackTex },
        uTexCurr: { value: fallbackTex },
        uSwitchProgress: { value: 1.0 },
        uSwitchDir: { value: 1.0 },
        uSwitchWarp: { value: p.switchWarp },
        uProgress: { value: 0.0 },
        uGenieStrength: { value: 1.0 },
        uTime: { value: 0.0 },
        uElastic: { value: new THREE.Vector2(0, 0) },
        uElasticStrength: { value: p.elasticStrength },
        uElasticBillow: { value: p.elasticBillow },
        uSweepOrigin: { value: 0.0 },
        uSweepReach: { value: p.sweepReach },
        uNeckWidth: { value: p.neckWidth },
        uChromaAmount: { value: p.chromaAmount },
        uGoldRim: { value: p.goldRim },
        uPlaneSize: { value: new THREE.Vector2(planeW, planeH) },
        uAspect: {
          value: new THREE.Vector2(cardWidth / Math.max(1, cardHeight), 1.0),
        },
      },
    });

    const mesh = new THREE.Mesh(geometry, material);
    scene.add(mesh);

    const textures = new Array(projects.length).fill(null);
    const loader = new THREE.TextureLoader();
    let isDisposed = false;

    projects.forEach((proj, idx) => {
      if (!proj?.image) return;
      loader.load(proj.image, (tex) => {
        if (isDisposed) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.NoColorSpace;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.generateMipmaps = false;
        tex.needsUpdate = true;
        textures[idx] = tex;
        if (
          activeIndexRef.current === idx ||
          (activeIndexRef.current === null && idx === 0)
        ) {
          material.uniforms.uTexCurr.value = tex;
          if (material.uniforms.uTexPrev.value === fallbackTex) {
            material.uniforms.uTexPrev.value = tex;
          }
          wake();
        }
      });
    });

    let rafId = null;
    let lastTime = performance.now();
    let idleFrames = 0;

    const spring = { x: 0, y: 0, vx: 0, vy: 0 };
    const state = { progress: 0, switchProgress: 1 };

    const startRowSwitch = (targetIdx) => {
      const eng = engineRef.current;
      if (!eng || isDisposed || targetIdx === null) return;
      const oldIdx = renderedIndexRef.current;
      if (oldIdx === targetIdx) {
        eng.state.progress = 1;
        eng.state.switchProgress = 1;
        eng.wake();
        return;
      }

      const u = eng.material.uniforms;
      const oldTex =
        eng.textures[oldIdx] || u.uTexCurr.value || eng.fallbackTex;
      const nextTex = eng.textures[targetIdx] || eng.fallbackTex;
      const dir = targetIdx > oldIdx ? 1.0 : -1.0;

      u.uTexPrev.value = oldTex;
      u.uTexCurr.value = nextTex;
      u.uSwitchDir.value = dir;
      eng.state.progress = 1;
      eng.state.switchProgress = 0;
      renderedIndexRef.current = targetIdx;

      eng.spring.vy += dir * 2.2;

      eng.switchTween?.kill();
      eng.switchTween = gsap.to(eng.state, {
        switchProgress: 1,
        duration: WORKS_DISTORTION_LOCKED.switchDuration,
        ease: WORKS_DISTORTION_LOCKED.switchEase,
        onUpdate: () => eng.wake(),
        onComplete: () => {
          eng.state.switchProgress = 1;
          eng.wake();
        },
      });
      eng.wake();
    };

    const renderFrame = (now) => {
      if (isDisposed) return;
      const dt = Math.min((now - lastTime) / 1000, 0.04);
      lastTime = now;

      const eng = engineRef.current;
      // Fail-safe guard: if hovered & no progress tween is active, guarantee clean progress=1 (never stuck distorted!)
      if (
        eng &&
        activeIndexRef.current !== null &&
        !eng.progressTween?.isActive() &&
        state.progress < 0.999
      ) {
        state.progress = 1;
      }

      const u = material.uniforms;
      u.uTime.value += dt;
      u.uProgress.value = state.progress;
      u.uSwitchProgress.value = state.switchProgress;

      let targetX = 0;
      let targetY = 0;
      if (velocityRef && velocityRef.current) {
        targetX = Math.max(-1.2, Math.min(1.2, velocityRef.current.x || 0));
        targetY = Math.max(-1.2, Math.min(1.2, velocityRef.current.y || 0));
        const velDecay = Math.exp(-13 * dt);
        velocityRef.current.x *= velDecay;
        velocityRef.current.y *= velDecay;
      }

      const k = WORKS_DISTORTION_LOCKED.elasticStiffness;
      const c = WORKS_DISTORTION_LOCKED.elasticDamping;
      const ax = (targetX - spring.x) * k - spring.vx * c;
      const ay = (targetY - spring.y) * k - spring.vy * c;
      spring.vx += ax * dt;
      spring.vy += ay * dt;
      spring.x = Math.max(-1.35, Math.min(1.35, spring.x + spring.vx * dt));
      spring.y = Math.max(-1.35, Math.min(1.35, spring.y + spring.vy * dt));

      u.uElastic.value.set(spring.x, spring.y);

      renderer.render(scene, camera);

      const springActive =
        Math.abs(spring.x) > 0.002 ||
        Math.abs(spring.y) > 0.002 ||
        Math.abs(spring.vx) > 0.006 ||
        Math.abs(spring.vy) > 0.006 ||
        Math.abs(targetX) > 0.002 ||
        Math.abs(targetY) > 0.002;

      const isAnimating =
        (state.progress > 0.002 && Math.abs(1 - state.progress) > 0.002) ||
        state.switchProgress < 0.998 ||
        springActive;

      if (isAnimating) {
        idleFrames = 0;
        rafId = requestAnimationFrame(renderFrame);
      } else {
        idleFrames += 1;
        if (idleFrames < 3) {
          rafId = requestAnimationFrame(renderFrame);
        } else {
          rafId = null;
        }
      }
    };

    const wake = () => {
      if (isDisposed) return;
      idleFrames = 0;
      if (rafId === null) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    engineRef.current = {
      renderer,
      material,
      textures,
      fallbackTex,
      state,
      spring,
      wake,
      startRowSwitch,
      isEntering: false,
      pendingIndex: null,
      progressTween: null,
      switchTween: null,
    };

    if (apiRef) {
      apiRef.current = { wake };
    }

    renderer.render(scene, camera);

    return () => {
      isDisposed = true;
      if (rafId !== null) cancelAnimationFrame(rafId);
      if (apiRef) apiRef.current = null;
      const eng = engineRef.current;
      if (eng) {
        eng.progressTween?.kill();
        eng.switchTween?.kill();
      }
      engineRef.current = null;
      textures.forEach((t) => t?.dispose());
      fallbackTex.dispose();
      geometry.dispose();
      material.dispose();
      renderer.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projects, cardWidth, cardHeight]);

  // Handle hover enter (broom sweep), mid-entry queued switch, settled switch, and leave
  useEffect(() => {
    const prevActive = activeIndexRef.current;
    activeIndexRef.current = activeIndex;

    const eng = engineRef.current;
    if (!eng) return;

    const preset = WORKS_DISTORTION_LOCKED;
    const u = eng.material.uniforms;

    if (activeIndex === null) {
      eng.isEntering = false;
      eng.pendingIndex = null;
      eng.progressTween?.kill();
      eng.switchTween?.kill();
      if (sweepOriginRef) {
        u.uSweepOrigin.value = sweepOriginRef.current;
      }
      eng.progressTween = gsap.to(eng.state, {
        progress: 0,
        duration: preset.leaveDuration,
        ease: preset.leaveEase,
        onUpdate: () => eng.wake(),
        onComplete: () => {
          eng.state.progress = 0;
          eng.wake();
        },
      });
      eng.wake();
      return;
    }

    const nextTex = eng.textures[activeIndex] || eng.fallbackTex;
    const wasHidden = prevActive === null || eng.state.progress < 0.08;

    if (wasHidden) {
      // Fresh broom-sweep entry from opposite bottom corner (or bottom-center)
      eng.pendingIndex = null;
      eng.isEntering = true;
      eng.switchTween?.kill();
      u.uTexPrev.value = nextTex;
      u.uTexCurr.value = nextTex;
      u.uSweepOrigin.value = sweepOriginRef ? sweepOriginRef.current : 0;
      eng.state.switchProgress = 1;
      renderedIndexRef.current = activeIndex;

      eng.progressTween?.kill();
      eng.progressTween = gsap.to(eng.state, {
        progress: 1,
        duration: preset.enterDuration,
        ease: preset.enterEase,
        onUpdate: () => eng.wake(),
        onComplete: () => {
          eng.isEntering = false;
          eng.state.progress = 1;
          const queued = eng.pendingIndex;
          eng.pendingIndex = null;
          if (
            queued !== null &&
            activeIndexRef.current !== null &&
            queued !== renderedIndexRef.current
          ) {
            eng.startRowSwitch(queued);
          } else {
            eng.wake();
          }
        },
      });
      eng.wake();
      return;
    }

    // If user moved onto another row BEFORE the initial enter distortion finished:
    // NEVER interrupt mid-distortion! Queue the target row, briskly complete the active
    // broom-sweep to progress === 1.0, and then smoothly morph into the new project!
    if (eng.isEntering && eng.progressTween?.isActive() && eng.state.progress < 0.985) {
      eng.pendingIndex = activeIndex;
      eng.progressTween.timeScale(1.65);
      eng.wake();
      return;
    }

    // If user re-entered mid-leave (progress between 0.08 and 0.99 while NOT entering):
    // Cleanly finish opening to 1.0 first, then morph to target row if different!
    if (eng.state.progress < 0.985) {
      eng.isEntering = true;
      eng.pendingIndex =
        activeIndex !== renderedIndexRef.current ? activeIndex : null;
      eng.progressTween?.kill();
      eng.progressTween = gsap.to(eng.state, {
        progress: 1,
        duration: Math.max(0.22, preset.enterDuration * (1 - eng.state.progress)),
        ease: "power3.out",
        onUpdate: () => eng.wake(),
        onComplete: () => {
          eng.isEntering = false;
          eng.state.progress = 1;
          const queued = eng.pendingIndex;
          eng.pendingIndex = null;
          if (
            queued !== null &&
            activeIndexRef.current !== null &&
            queued !== renderedIndexRef.current
          ) {
            eng.startRowSwitch(queued);
          } else {
            eng.wake();
          }
        },
      });
      eng.wake();
      return;
    }

    // Settled state (progress === 1.0): run directional liquid silk morph immediately!
    eng.pendingIndex = null;
    eng.startRowSwitch(activeIndex);
  }, [activeIndex, sweepOriginRef]);

  return (
    <canvas
      ref={canvasRef}
      width={canvasWidth}
      height={canvasHeight}
      aria-hidden="true"
      className={`block pointer-events-none select-none ${className}`}
      style={{
        width: `${canvasWidth}px`,
        height: `${canvasHeight}px`,
      }}
    />
  );
};

export default WorksDistortionPreview;
