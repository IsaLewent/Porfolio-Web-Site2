import * as THREE from "three";
import { useEffect, useRef } from "react";
import gsap from "gsap";
import { WORKS_DISTORTION_LOCKED } from "./worksDistortionPresets";
import genieVertexShader from "../shaders/works/genie.vert.glsl?raw";
import genieFragmentShader from "../shaders/works/genie.frag.glsl?raw";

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
      vertexShader: genieVertexShader,
      fragmentShader: genieFragmentShader,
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
