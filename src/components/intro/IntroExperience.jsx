import * as THREE from "three";
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useProgress } from "@react-three/drei";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ScrollSmoother } from "gsap/ScrollSmoother";
import { useMediaQuery } from "react-responsive";

import { LoadingContext } from "../LoadingContext";
import { projects } from "../../constants";
import preloadProjectImages from "../../utils/preloadProjectImages";
import soundManager from "../../utils/soundManager";
import IntroLoader from "./IntroLoader";
import EnterButton from "./EnterButton";
import { PaperBurnPlane } from "./PaperBurnStage";
import ParticlesCircleScene from "./ParticlesCircleScene";
import { CameraCurveController } from "./CameraCurveStage";
import {
  CAMERA_CURVE_PRESET,
  PARTICLE_HOLD_SYNC,
  PARTICLE_STAGE1_LOCKED,
  PARTICLE_STAGE2_LOCKED,
  PARTICLE_STAGE3_LOCKED,
} from "./introPresets";
import {
  PORTAL_PRESETS,
  portalRevealFragmentShader,
  portalRevealVertexShader,
} from "./shaders/portalRevealShader";

const SCROLL_LOCK_KEYS = new Set([
  " ",
  "Spacebar",
  "ArrowUp",
  "ArrowDown",
  "PageUp",
  "PageDown",
  "Home",
  "End",
]);

/**
 * Tam ekran NDC arka plan düzlemi:
 * - Stages 1–3 boyunca fast early-out ile 0 noise ALU maliyetiyle #050505 fonu çizer
 * - ENTER sonrası özel GLSL Altın Işık Halesi portal shader'ıyla merkezden kenarlara açılır
 * - Unmount anında geometry & material GPU belleğinden temizlenir.
 */
const PortalBackdropMesh = ({ portalPresetId, portalProgressRef }) => {
  const { size } = useThree();
  const preset = PORTAL_PRESETS[portalPresetId] || PORTAL_PRESETS[1];

  const geometry = useMemo(() => new THREE.PlaneGeometry(1, 1, 1, 1), []);

  const material = useMemo(() => {
    return new THREE.ShaderMaterial({
      vertexShader: portalRevealVertexShader,
      fragmentShader: portalRevealFragmentShader,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      uniforms: {
        uProgress: { value: 0 },
        uTime: { value: 0 },
        uFeather: { value: preset.feather },
        uNoiseDistort: { value: preset.noiseDistort },
        uNoiseScale: { value: preset.noiseScale },
        uRimWidth: { value: preset.rimWidth },
        uRimIntensity: { value: preset.rimIntensity },
        uAspect: { value: new THREE.Vector2(1, 1) },
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height);
    if (aspect >= 1) {
      material.uniforms.uAspect.value.set(aspect, 1);
    } else {
      material.uniforms.uAspect.value.set(1, 1 / aspect);
    }
  }, [material, size.width, size.height]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame((_, delta) => {
    const p = portalProgressRef.current;
    material.uniforms.uProgress.value = p;
    if (p > 0.001) {
      material.uniforms.uTime.value += Math.min(delta, 0.05);
    }
  });

  return (
    <mesh
      geometry={geometry}
      material={material}
      renderOrder={-10}
      frustumCulled={false}
    />
  );
};

/**
 * ENTER tıklandığında kamerayı parçacıkların tam merkezine daldıran,
 * parçacıkları pürüzsüz söndüren ve Altın Işık Halesi GLSL portal açılımını yöneten kontrolcü.
 */
const EnterDiveController = ({
  active,
  portalPresetId,
  portalProgressRef,
  particlesOpacityRef,
  particlesFboPausedRef,
  onWakeHero,
  onPortalComplete,
}) => {
  const { camera } = useThree();
  const preset = PORTAL_PRESETS[portalPresetId] || PORTAL_PRESETS[1];

  useEffect(() => {
    if (!active) return;

    const diveState = {
      x: camera.position.x,
      y: camera.position.y,
      z: camera.position.z,
      fov: camera.fov,
    };
    const portalState = { p: 0 };
    const particleState = { opacity: 1 };
    let heroWoken = false;

    const masterTl = gsap.timeline({
      onComplete: () => {
        portalProgressRef.current = 1;
        particlesOpacityRef.current = 0;
        if (!heroWoken && onWakeHero) onWakeHero();
        if (onPortalComplete) onPortalComplete();
      },
    });

    // 1. Kamera parçacık dairesinin tam ortasına doğru ivmelenerek dalar
    masterTl.to(
      diveState,
      {
        x: 0,
        y: 0,
        z: preset.diveTargetZ,
        fov: preset.diveEndFov,
        duration: preset.diveDuration,
        ease: preset.diveEase,
        onUpdate: () => {
          camera.position.set(diveState.x, diveState.y, diveState.z);
          camera.fov = diveState.fov;
          camera.updateProjectionMatrix();
          camera.lookAt(0, 0, -2);
        },
      },
      0,
    );

    // 2. Parçacıklar lensin yanlarından geçerken yumuşakça solar
    const portalStartTime = preset.diveDuration * preset.portalTriggerAt;
    masterTl.to(
      particleState,
      {
        opacity: 0,
        duration: preset.portalDuration * 0.65,
        ease: "power2.out",
        onUpdate: () => {
          particlesOpacityRef.current = particleState.opacity;
        },
      },
      portalStartTime,
    );

    // 3. Tam merkeze ulaşırken GLSL Altın Işık Halesi merkezden kenarlara doğru açılır
    masterTl.to(
      portalState,
      {
        p: 1,
        duration: preset.portalDuration,
        ease: preset.portalEase,
        onUpdate: () => {
          portalProgressRef.current = portalState.p;
          // Freeze heavy GPGPU FBO compute as soon as the portal begins opening so GPU focuses 100% on portal + Hero wake!
          if (particlesFboPausedRef && portalState.p >= 0.05) {
            particlesFboPausedRef.current = true;
          }
          if (!heroWoken && portalState.p >= preset.heroWakeAt) {
            heroWoken = true;
            if (onWakeHero) onWakeHero();
          }
        },
      },
      portalStartTime,
    );

    return () => masterTl.kill();
  }, [
    active,
    camera,
    preset,
    portalProgressRef,
    particlesOpacityRef,
    particlesFboPausedRef,
    onWakeHero,
    onPortalComplete,
  ]);

  return null;
};

/**
 * Unmount anında WebGLRenderer kaynaklarını güvenle serbest bırakır.
 */
const WebGLDisposalGuard = () => {
  const { gl } = useThree();
  useEffect(() => {
    return () => {
      gl.renderLists?.dispose?.();
    };
  }, [gl]);
  return null;
};

/**
 * Üretim 3D Intro Deneyimi (Optimize Edilmiş Tam Akış):
 * 1. Warm Paper Orbital Loading + Rotasyonlu Dönen Rakamlar (kademeli GPU başlatma)
 * 2. GPU Ön-Pişirmeli 3D Kağıt Yanma Shader'ı (Sinematik Ağır Yanış)
 * 3. %30 Yanma Bindirmeli J-Eğrisi Kamera İnişi (Sinematik Fren) + GPGPU ParticlesCircle + ENTER
 * 4. ENTER Merkez Dalışı + Özel GLSL Altın Işık Halesi Portalı + Tam GPU/Animasyon Bellek Temizliği
 */
export const IntroExperience = ({ portalPresetId = 1 }) => {
  const { assetsReady, setHeroMountReady, setIsLoaded, setIntroBlocking } =
    useContext(LoadingContext);
  const { progress: assetProgress } = useProgress();

  const isPhone = useMediaQuery({ maxWidth: 639 });
  const isTablet = useMediaQuery({ minWidth: 640, maxWidth: 1023 });

  // FPS-tuned particle count & compensated point size/luminance for Tablet & Phone
  // (Desktop retains full 256x256 = 65K fidelity; Tablet 144x144 = 20.7K (-44% GPU); Phone 96x96 = 9.2K (-44% GPU))
  const fboWidth = isPhone ? 96 : isTablet ? 144 : 256;
  const burnSegments = isPhone ? 18 : isTablet ? 24 : 32;
  const bakeResolution = isPhone ? 384 : 512;
  const pointScale = isPhone ? 2.35 : isTablet ? 1.55 : 1.0;
  const minBrightness = isPhone ? 0.16 : isTablet ? 0.085 : 0.04;
  const canvasDpr = isPhone ? [1, 1.15] : isTablet ? [1, 1.35] : [1, 1.6];

  // Independent state machine for seamless overlaps & progressive per-stage GPU disposal
  // loaderPhase: loading | prompt | fading | done
  // burnState:   idle | burning | disposed
  // cameraState: waiting | curve | ready | entering | clearing | done
  const [loaderPhase, setLoaderPhase] = useState("loading");
  const [displayProgress, setDisplayProgress] = useState(0);
  const [burnState, setBurnState] = useState("idle");
  const [cameraState, setCameraState] = useState("waiting");
  const [isEnterHovered, setIsEnterHovered] = useState(false);
  const [isAudioMuted, setIsAudioMuted] = useState(!soundManager.config.enabled);
  const [introCanvasReady, setIntroCanvasReady] = useState(!isPhone);
  const [particlesMountReady, setParticlesMountReady] = useState(!isPhone);

  const portalProgressRef = useRef(0);
  const particlesOpacityRef = useRef(1);
  const particlesFboPausedRef = useRef(false);
  const particlesSpreadRef = useRef(0);
  const particlesHoverRef = useRef(0);
  const particlesHoldRef = useRef(0);
  const enterHoverTweenRef = useRef(null);
  const assetProgressRef = useRef(assetProgress);
  const assetsReadyRef = useRef(assetsReady);
  const introReadyRef = useRef(!isPhone);
  const worksImagesProgressRef = useRef(0);
  const worksImagesReadyRef = useRef(false);

  // Stage 3 parallax + ENTER hover magnetism: enabled on non-phone devices (mouse/fine pointer), completely disabled on mobile
  const activeStage3Preset = isPhone ? null : PARTICLE_STAGE3_LOCKED;
  // Locked Step 2 ENTER hover spark sound: desktop / fine-pointer ONLY (0 KB loaded on phones & touch-only devices!)
  const isEnterHoverAudioEnabled =
    !isPhone &&
    (typeof window === "undefined" ||
      !window.matchMedia("(pointer: coarse)").matches);

  useEffect(() => {
    assetProgressRef.current = assetProgress;
  }, [assetProgress]);

  useEffect(() => {
    assetsReadyRef.current = assetsReady;
  }, [assetsReady]);

  useEffect(() => {
    introReadyRef.current = introCanvasReady && particlesMountReady;
  }, [introCanvasReady, particlesMountReady]);

  // Staggered GPU mount pipeline (zero frame-0 freeze AND zero MS spike on ENTER button!):
  // - 0ms: Pure DOM IntroLoader (00%) paints immediately
  // - 120ms (phone) / 0ms (tablet/pc): Intro Canvas + Particles mount
  // - 550ms (mid Stage 1 behind opaque paper): Hero Canvas pre-mounts, compiles 4x faster PMREM, and sleeps at frameloop="never"!
  useEffect(() => {
    const tHero = setTimeout(() => setHeroMountReady(true), isPhone ? 680 : 520);
    if (!isPhone) {
      setIntroCanvasReady(true);
      setParticlesMountReady(true);
      return () => clearTimeout(tHero);
    }
    const tCanvas = setTimeout(() => setIntroCanvasReady(true), 120);
    const tParticles = setTimeout(() => setParticlesMountReady(true), 280);
    return () => {
      clearTimeout(tHero);
      clearTimeout(tCanvas);
      clearTimeout(tParticles);
    };
  }, [isPhone, setHeroMountReady]);

  const isIntroMounted = cameraState !== "done";
  const isScrollLocked = cameraState !== "clearing" && cameraState !== "done";

  // Expose live intro phase attribute for StatsMonitor per-stage MS telemetry
  useEffect(() => {
    let phase = "hero";
    if (cameraState === "done" || cameraState === "clearing") {
      phase = "hero";
    } else if (cameraState === "entering") {
      phase = "stage4_portal";
    } else if (cameraState === "ready") {
      phase = "stage3_ready";
    } else if (cameraState === "curve" && burnState === "burning") {
      phase = "stage2_3_overlap";
    } else if (cameraState === "curve") {
      phase = "stage3_curve";
    } else if (burnState === "burning") {
      phase = "stage2_burn";
    } else if (loaderPhase === "prompt") {
      phase = "stage1_audio_prompt";
    } else if (loaderPhase !== "done") {
      phase = "stage1_loading";
    }
    document.documentElement.dataset.introPhase = phase;
  }, [loaderPhase, burnState, cameraState]);

  // Strictly keep Hero WebGL asleep (frameloop="never") until the Intro portal finishes completely!
  // Guarantees ZERO frames where two WebGL2 canvases render simultaneously on iPhone 7 / Android Tablet!
  useEffect(() => {
    setIntroBlocking(isScrollLocked);
  }, [isScrollLocked, setIntroBlocking]);

  // Bulletproof 3-device scroll lock during entire Intro (Desktop wheel + ScrollSmoother + Keyboard + Phone/Tablet touchmove)
  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;

    if (!isScrollLocked) {
      html.style.overflow = "";
      html.style.overscrollBehavior = "";
      html.style.touchAction = "";
      body.style.overflow = "";
      body.style.overscrollBehavior = "";
      body.style.touchAction = "";

      // Avoid forced synchronous layout read (window.scrollY) right after clearing overflow
      // on frame 0 of Planet's drop; ScrollSmoother only exists on desktop fine-pointer.
      const smoother = ScrollSmoother.get();
      if (smoother) {
        smoother.paused(false);
      }
      return;
    }

    html.style.overflow = "hidden";
    html.style.overscrollBehavior = "none";
    html.style.touchAction = "none";
    body.style.overflow = "hidden";
    body.style.overscrollBehavior = "none";
    body.style.touchAction = "none";
    window.scrollTo(0, 0);

    // Pause ScrollSmoother now AND on next frame (in case parent App created it right after mount)
    const syncPauseSmoother = () => {
      const smoother = ScrollSmoother.get();
      if (smoother) {
        smoother.scrollTop(0);
        smoother.paused(true);
      }
    };
    syncPauseSmoother();
    const pauseRaf = requestAnimationFrame(syncPauseSmoother);

    const preventScrollEvent = (e) => {
      e.preventDefault();
    };
    const preventScrollKey = (e) => {
      if (SCROLL_LOCK_KEYS.has(e.key)) {
        e.preventDefault();
      }
    };
    const keepAtTop = () => {
      if (window.scrollY !== 0) {
        window.scrollTo(0, 0);
      }
    };

    window.addEventListener("wheel", preventScrollEvent, {
      passive: false,
      capture: true,
    });
    window.addEventListener("touchmove", preventScrollEvent, {
      passive: false,
      capture: true,
    });
    window.addEventListener("keydown", preventScrollKey, { capture: true });
    window.addEventListener("scroll", keepAtTop, { passive: true });

    return () => {
      cancelAnimationFrame(pauseRaf);
      window.removeEventListener("wheel", preventScrollEvent, {
        capture: true,
      });
      window.removeEventListener("touchmove", preventScrollEvent, {
        capture: true,
      });
      window.removeEventListener("keydown", preventScrollKey, {
        capture: true,
      });
      window.removeEventListener("scroll", keepAtTop);
      html.style.overflow = "";
      html.style.overscrollBehavior = "";
      html.style.touchAction = "";
      body.style.overflow = "";
      body.style.overscrollBehavior = "";
      body.style.touchAction = "";
    };
  }, [isScrollLocked]);

  // Keep Intro paused at 0ms GPU (frameloop="never" + hidden) until Hero's 2.2s Planet drop fully lands,
  // then cleanly unmount & dispose Intro WebGL so WebGL2 context teardown NEVER stutters Planet drop!
  useEffect(() => {
    if (cameraState !== "clearing") return;
    const unmountTimer = setTimeout(() => {
      setCameraState("done");
    }, 2750);
    return () => clearTimeout(unmountTimer);
  }, [cameraState]);

  // Refresh ScrollTrigger gently after WebGL teardown finishes
  useEffect(() => {
    if (cameraState !== "done") return;
    const refreshTimer = setTimeout(() => {
      ScrollTrigger.sort();
      ScrollTrigger.refresh();
    }, 200);
    return () => clearTimeout(refreshTimer);
  }, [cameraState]);

  // Synchronize locked Stage 1 Preset 3 (Sarmal Kademeli Açılım) radial bloom with Stage 3 Camera Curve
  useEffect(() => {
    if (cameraState === "waiting") {
      particlesSpreadRef.current = 0;
      return;
    }
    if (cameraState !== "curve") return;

    const anim = { s: 0 };
    particlesSpreadRef.current = 0;
    const spreadTween = gsap.to(anim, {
      s: 1,
      delay: PARTICLE_STAGE1_LOCKED.spreadDelay,
      duration: PARTICLE_STAGE1_LOCKED.spreadDuration,
      ease: PARTICLE_STAGE1_LOCKED.spreadEase,
      onUpdate: () => {
        particlesSpreadRef.current = anim.s;
      },
      onComplete: () => {
        particlesSpreadRef.current = 1;
      },
    });

    return () => spreadTween.kill();
  }, [cameraState]);

  // Stage 3 locked hover magnetism tween (0 <-> 1, synced to Split Shutter corner-bracket lock!)
  // + desktop-only ENTER hover spark audio; Hold progress (particlesHoldRef 0 -> 1) stacks smoothly on top!
  useEffect(() => {
    if (enterHoverTweenRef.current) {
      enterHoverTweenRef.current.kill();
      enterHoverTweenRef.current = null;
    }

    if (!activeStage3Preset) {
      particlesHoverRef.current = 0;
      return;
    }

    if (cameraState === "waiting" || cameraState === "done") {
      particlesHoverRef.current = 0;
      particlesHoldRef.current = 0;
      return;
    }

    if (cameraState !== "ready") {
      // Preserve live hover + hold tension seamlessly into Stage 4 dive (no abrupt 1-frame snap!)
      return;
    }

    if (isEnterHoverAudioEnabled) {
      if (isEnterHovered) {
        soundManager.startEnterHoverLoop();
      } else {
        soundManager.stopEnterHoverLoop();
      }
    }

    const anim = { v: particlesHoverRef.current };
    const target = isEnterHovered ? 1 : 0;
    enterHoverTweenRef.current = gsap.to(anim, {
      v: target,
      duration: isEnterHovered
        ? activeStage3Preset.hoverInDuration
        : activeStage3Preset.hoverOutDuration,
      ease: activeStage3Preset.hoverEase,
      onUpdate: () => {
        particlesHoverRef.current = anim.v;
      },
      onComplete: () => {
        particlesHoverRef.current = target;
      },
    });

    return () => {
      if (enterHoverTweenRef.current) {
        enterHoverTweenRef.current.kill();
        enterHoverTweenRef.current = null;
      }
    };
  }, [activeStage3Preset, isEnterHoverAudioEnabled, cameraState, isEnterHovered]);

  const handleShutterHoldProgress = useCallback((progress) => {
    particlesHoldRef.current = progress;
  }, []);

  // Preload & off-thread decode all Works WebP images during Loading screen so hover & scroll reveal are 0ms instant!
  useEffect(() => {
    const urls = projects.map((p) => p.image).filter(Boolean);
    preloadProjectImages(urls, (ratio) => {
      worksImagesProgressRef.current = ratio;
      if (ratio >= 1) {
        worksImagesReadyRef.current = true;
      }
    }).then(() => {
      worksImagesProgressRef.current = 1;
      worksImagesReadyRef.current = true;
    });
  }, []);

  // Preload intro-only WAV buffers asynchronously during loading & unload them from RAM once Intro unmounts!
  // (enterHover is strictly skipped on phones / touch-only devices -> 0 KB mobile footprint)
  useEffect(() => {
    const keys = [
      "paperBurn",
      "particlesWhoosh",
      "portalExplosion",
      ...(isEnterHoverAudioEnabled ? ["enterHover"] : []),
    ];
    soundManager.preloadAll(keys);
    return () => {
      soundManager.unload([
        "paperBurn",
        "particlesWhoosh",
        "portalExplosion",
        "enterHover",
      ]);
    };
  }, [isEnterHoverAudioEnabled]);

  // Release decoded intro WAV buffers from RAM right after deferred Intro teardown finishes
  useEffect(() => {
    if (cameraState !== "done") return;
    soundManager.unload([
      "paperBurn",
      "particlesWhoosh",
      "portalExplosion",
      "enterHover",
    ]);
  }, [cameraState]);

  // Smooth loading progress synced with staggered Intro WebGL readiness
  useEffect(() => {
    if (loaderPhase !== "loading") return;

    let current = 0;
    let burnTimer = null;

    const interval = setInterval(() => {
      const ready =
        introReadyRef.current &&
        worksImagesReadyRef.current &&
        assetsReadyRef.current;
      const realProgress =
        assetProgressRef.current * 0.65 +
        worksImagesProgressRef.current * 100 * 0.35;
      const target = ready
        ? 100
        : Math.min(92, Math.max(realProgress, current + 3));
      const step = target - current > 12 ? 4.2 : 2.1;
      current = Math.min(target, current + step);
      setDisplayProgress(current);

      if (current >= 100 && ready) {
        clearInterval(interval);
        burnTimer = setTimeout(() => {
          setLoaderPhase("prompt");
        }, 180);
      }
    }, 45);

    return () => {
      clearInterval(interval);
      if (burnTimer) clearTimeout(burnTimer);
    };
  }, [loaderPhase]);

  useEffect(() => {
    if (loaderPhase !== "fading") return;
    const t = setTimeout(() => setLoaderPhase("done"), 500);
    return () => clearTimeout(t);
  }, [loaderPhase]);

  const handleAudioPromptAccept = useCallback(() => {
    if (loaderPhase !== "prompt") return;
    // Unlock Web Audio synchronously inside user gesture so paperBurn & particlesWhoosh play 100% reliably
    soundManager.setEnabled(true);
    setIsAudioMuted(false);
    soundManager.unlock();
    soundManager.playEffect("paperBurn", { waitForUnlock: true });
    setLoaderPhase("fading");
    setBurnState("burning");
  }, [loaderPhase]);

  const handleAudioPromptMuted = useCallback(() => {
    if (loaderPhase !== "prompt") return;
    soundManager.setEnabled(false);
    setIsAudioMuted(true);
    setLoaderPhase("fading");
    setBurnState("burning");
  }, [loaderPhase]);

  const handleToggleMute = useCallback(() => {
    const nextEnabled = !soundManager.config.enabled;
    if (nextEnabled) {
      soundManager.unlock();
    }
    soundManager.setEnabled(nextEnabled);
    setIsAudioMuted(!nextEnabled);
  }, []);

  const handleSkipIntro = useCallback(() => {
    if (cameraState === "clearing" || cameraState === "done") return;
    soundManager.stopAllEffects(0.15);
    setIsEnterHovered(false);
    particlesFboPausedRef.current = true;
    portalProgressRef.current = 1;
    particlesOpacityRef.current = 0;
    setHeroMountReady(true);
    setLoaderPhase("done");
    setBurnState("disposed");
    setCameraState("clearing");
    setIntroBlocking(false);
    setIsLoaded(true);
  }, [cameraState, setHeroMountReady, setIntroBlocking, setIsLoaded]);

  // Allow keyboard Escape during any active Intro stage to skip directly to portfolio
  useEffect(() => {
    if (cameraState === "clearing" || cameraState === "done") return;
    const onEscape = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        handleSkipIntro();
      }
    };
    window.addEventListener("keydown", onEscape);
    return () => window.removeEventListener("keydown", onEscape);
  }, [cameraState, handleSkipIntro]);

  // Allow keyboard Enter/Space to accept the 100% audio prompt cleanly
  useEffect(() => {
    if (loaderPhase !== "prompt") return;
    const onKeyDown = (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        handleAudioPromptAccept();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [loaderPhase, handleAudioPromptAccept]);

  const handleBurnOverlap = useCallback(() => {
    setCameraState((prev) => {
      if (prev !== "waiting") return prev;
      soundManager.playEffect("particlesWhoosh");
      return "curve";
    });
  }, []);

  const handleBurnComplete = useCallback(() => {
    // Immediate Stage 2 GPU RenderTarget + geometry + shader disposal & smooth paperBurn audio fade-out
    setBurnState("disposed");
    soundManager.stopEffect(
      "paperBurn",
      soundManager.config.paperBurn.fadeOutSec,
    );
    setCameraState((prev) => (prev === "waiting" ? "curve" : prev));
  }, []);

  const handleCurveComplete = useCallback(() => {
    setCameraState("ready");
  }, []);

  const handleEnterClick = useCallback(() => {
    if (cameraState !== "ready") return;
    soundManager.unlock();
    // Gently fade out ENTER hover spark loop over 1.25s logarithmic curve instead of cutting abruptly!
    soundManager.stopEnterHoverLoop(1.25, true);
    soundManager.playEffect("portalExplosion");
    setIsEnterHovered(false);
    portalProgressRef.current = 0;
    particlesOpacityRef.current = 1;
    particlesFboPausedRef.current = false;
    setCameraState("entering");
  }, [cameraState]);

  const handleWakeHero = useCallback(() => {
    // Reveal lightweight Hero DOM typography inside the wide-open portal while keeping Hero WebGL asleep
    // until handlePortalComplete freezes Intro WebGL (strictly 1 WebGL context active at a time!)
    setIsLoaded(true);
  }, [setIsLoaded]);

  const handlePortalComplete = useCallback(() => {
    // Exact zero-overlap GPU handoff: freeze Intro WebGL (frameloop="never") & wake Hero WebGL + Planet drop!
    setCameraState("clearing");
    setIntroBlocking(false);
    setIsLoaded(true);
  }, [setIntroBlocking, setIsLoaded]);

  // Unmount 100% of Intro DOM & WebGL resources once finished
  if (!isIntroMounted) {
    return null;
  }

  const isClearing = cameraState === "clearing";

  return (
    <div
      className={`fixed inset-0 z-[80] overflow-hidden select-none touch-none ${
        burnState === "idle" ? "bg-primary" : "bg-transparent"
      } ${isClearing ? "opacity-0 invisible pointer-events-none" : ""}`}
    >
      {/* Transparent-capable Intro WebGL Canvas (stagger-mounted after Hero warmup, antialias off for 4x mobile tile-GPU bandwidth savings) */}
      {introCanvasReady && (
        <div className="fixed inset-0 z-10">
          <Canvas
            frameloop={
              isClearing
                ? "never"
                : loaderPhase === "prompt"
                  ? "demand"
                  : "always"
            }
            dpr={canvasDpr}
            gl={{
              antialias: !isPhone,
              alpha: true,
              premultipliedAlpha: true,
              powerPreference: "high-performance",
              stencil: false,
            }}
            camera={{
              position: [0, 5.2, 5.2],
              fov: CAMERA_CURVE_PRESET.startFov,
              near: 0.05,
              far: 100,
            }}
            onCreated={({ gl }) => {
              gl.setClearColor(0x000000, 0);
            }}
          >
            <WebGLDisposalGuard />

            {/* Custom GLSL Center-to-Edges Portal Backdrop (0 noise cost until ENTER portal opens) */}
            <PortalBackdropMesh
              portalPresetId={portalPresetId}
              portalProgressRef={portalProgressRef}
            />

            {/* Real GPGPU ParticlesCircle (Locked Stage 1 + Stage 2 Sıcak Kehribar + Stage 3 Güçlü Çekirdek [non-mobile]) */}
            {particlesMountReady && (
              <ParticlesCircleScene
                fboWidth={fboWidth}
                pointScale={pointScale}
                minBrightness={minBrightness}
                staggerWarmup={false}
                enableInteraction={cameraState === "ready"}
                paused={isClearing || burnState === "idle"}
                fboPausedRef={particlesFboPausedRef}
                opacityRef={particlesOpacityRef}
                spreadRef={particlesSpreadRef}
                startCompact={true}
                spreadLag={PARTICLE_STAGE1_LOCKED.spreadLag}
                zAmplitude={PARTICLE_STAGE1_LOCKED.zAmplitude}
                zCurlScale={PARTICLE_STAGE1_LOCKED.zCurlScale}
                zFreq={PARTICLE_STAGE1_LOCKED.zFreq}
                zSpeed={PARTICLE_STAGE1_LOCKED.zSpeed}
                colorPreset={PARTICLE_STAGE2_LOCKED}
                hoverRef={activeStage3Preset ? particlesHoverRef : null}
                hoverPreset={activeStage3Preset}
                holdRef={particlesHoldRef}
                holdPreset={PARTICLE_HOLD_SYNC}
              />
            )}

            {/* Stage 3 Overhead Camera Curve (Preset 1 Sinematik Fren + non-mobile 3D parallax + Hold tension pull) */}
            {(cameraState === "waiting" ||
              cameraState === "curve" ||
              cameraState === "ready") && (
              <CameraCurveController
                active={cameraState === "curve"}
                readyIdle={cameraState === "ready"}
                parallaxPreset={activeStage3Preset}
                holdRef={particlesHoldRef}
                holdPreset={PARTICLE_HOLD_SYNC}
                onComplete={handleCurveComplete}
              />
            )}

            {/* Stage 4 ENTER Center Dive + Altın Işık Halesi GLSL Portal */}
            {cameraState === "entering" && (
              <EnterDiveController
                active={true}
                portalPresetId={portalPresetId}
                portalProgressRef={portalProgressRef}
                particlesOpacityRef={particlesOpacityRef}
                particlesFboPausedRef={particlesFboPausedRef}
                onWakeHero={handleWakeHero}
                onPortalComplete={handlePortalComplete}
              />
            )}

            {/* Stage 2 GPU Pre-Baked 3D Paper Burn Plane (unmounts & disposes RenderTarget+shader immediately on burn end) */}
            {burnState !== "disposed" && (
              <PaperBurnPlane
                presetId={3}
                segments={burnSegments}
                bakeResolution={bakeResolution}
                active={burnState === "burning"}
                halfwayPoint={CAMERA_CURVE_PRESET.burnOverlapAt}
                onHalfway={handleBurnOverlap}
                onComplete={handleBurnComplete}
              />
            )}
          </Canvas>
        </div>
      )}

      {/* Stage 1 Selected Loader (Warm Paper Orbital + Rotating Rolling Digits + 100% Audio Prompt) */}
      {loaderPhase !== "done" && (
        <IntroLoader
          progress={displayProgress}
          promptReady={loaderPhase === "prompt" || loaderPhase === "fading"}
          transparentBg
          fadingOut={loaderPhase === "fading"}
          onAudioPromptAccept={handleAudioPromptAccept}
          onAudioPromptMuted={handleAudioPromptMuted}
          onSkipIntro={handleSkipIntro}
        />
      )}

      {/* Responsive Split Shutter Hold-to-Enter Technical Lock */}
      <div
        className={`fixed inset-0 z-30 flex items-center justify-center pointer-events-none transition-all duration-500 ${
          cameraState === "ready"
            ? "opacity-100 scale-100"
            : "opacity-0 scale-90"
        }`}
      >
        <EnterButton
          id="intro-enter-btn"
          ready={cameraState === "ready"}
          onClick={handleEnterClick}
          onHoldProgress={handleShutterHoldProgress}
          onHoverChange={(hovered) => {
            if (activeStage3Preset) setIsEnterHovered(hovered);
          }}
        />
      </div>

      {/* Persistent minimalist Mute & 1-Click Skip Intro controls during dark 3D Intro stages */}
      {loaderPhase === "done" &&
        cameraState !== "entering" &&
        cameraState !== "clearing" && (
          <div className="fixed bottom-5 right-5 sm:bottom-8 sm:right-10 z-40 flex items-center gap-2 sm:gap-2.5">
            <button
              id="intro-mute-toggle"
              type="button"
              aria-pressed={isAudioMuted}
              onClick={handleToggleMute}
              className="cursor-pointer rounded-full border border-white/15 bg-black/45 px-3 sm:px-3.5 py-1.5 text-[10px] sm:text-[11px] tracking-[0.18em] uppercase text-white/70 backdrop-blur-sm transition-colors duration-200 hover:border-gold/70 hover:text-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70"
            >
              {isAudioMuted ? "Sound Off" : "Sound On"}
            </button>
            <button
              id="intro-skip-btn"
              type="button"
              onClick={handleSkipIntro}
              className="cursor-pointer rounded-full border border-white/20 bg-black/45 px-3.5 sm:px-4 py-1.5 text-[10px] sm:text-[11px] tracking-[0.2em] uppercase text-white/80 backdrop-blur-sm transition-colors duration-200 hover:border-gold hover:text-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70"
            >
              Skip Intro →
            </button>
          </div>
        )}
    </div>
  );
};

export default IntroExperience;
