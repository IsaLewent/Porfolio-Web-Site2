import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Planet } from "../components/Planet.jsx";
import { Environment, Float, Lightformer } from "@react-three/drei";
import { useMediaQuery } from "react-responsive";
import AnimatedHeaderSection from "../components/AnimatedHeaderSection.jsx";
import {
  memo,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { LoadingContext } from "../components/LoadingContext.jsx";

const HERO_CANVAS_STYLE = { width: "100%", height: "100%", display: "block" };
const HERO_BG_ARGS = ["#e5e5e0"];
const HERO_CAMERA = { position: [0, 0, -10], fov: 17.5, near: 1, far: 20 };
const HERO_GL_PHONE = {
  antialias: false,
  alpha: false,
  powerPreference: "high-performance",
  stencil: false,
  toneMapping: THREE.ACESFilmicToneMapping,
  toneMappingExposure: 1.2,
  outputColorSpace: THREE.SRGBColorSpace,
};
const HERO_GL_STANDARD = {
  antialias: true,
  alpha: false,
  powerPreference: "high-performance",
  stencil: false,
  toneMapping: THREE.ACESFilmicToneMapping,
  toneMappingExposure: 1.2,
  outputColorSpace: THREE.SRGBColorSpace,
};

// Memoized static Environment so drei's EnvironmentPortal (useLayoutEffect([children]))
// bakes its 6-face CubeCamera + PMREM EXACTLY ONCE during Loading — NEVER re-baking
// when Hero re-renders on isLoaded, introBlocking, assetsReady, or visibility changes!
const HeroEnvironment = memo(({ resolution }) => {
  const lightRig = useMemo(
    () => (
      <group rotation={[-Math.PI / 3, 4, 1]}>
        <Lightformer
          form={"circle"}
          intensity={2}
          position={[0, 5, -9]}
          scale={10}
        />
        <Lightformer
          form={"circle"}
          intensity={2}
          position={[0, 3, 1]}
          scale={10}
        />
        <Lightformer
          form={"circle"}
          intensity={2}
          position={[-5, -1, -1]}
          scale={10}
        />
        <Lightformer
          form={"circle"}
          intensity={2}
          position={[10, 1, 0]}
          scale={16}
        />
      </group>
    ),
    [],
  );

  return (
    <Environment resolution={resolution} frames={1}>
      {lightRig}
    </Environment>
  );
});
HeroEnvironment.displayName = "HeroEnvironment";

// Deterministic GPU Warmup behind the opaque Intro Loading screen:
// 1) Waits until BOTH Planet.glb meshes ("hero-planet") AND Environment PMREM (scene.environment) exist
// 2) Runs gl.compile(scene, camera) WITH scene.environment attached (0 shader recompiles on live reveal!)
// 3) Renders 2 warm frames at y=0 to bake CubeUV PMREM & upload PBR textures
// 4) Parks Planet offscreen at y=5 and flushes 1 clean #e5e5e0 frame BEFORE freezing Hero Canvas
//    (eliminates frozen ghost Planet during golden portal + guarantees silky 60fps drop!)
const GpuWarmup = ({ autoStartHero = true }) => {
  const { gl, scene, camera } = useThree();
  const { assetsReady, setAssetsReady, isLoaded, setIsLoaded } =
    useContext(LoadingContext);
  const compiledRef = useRef(false);
  const warmFramesRef = useRef(0);

  useFrame(() => {
    if (assetsReady) return;

    const planetObj = scene.getObjectByName("hero-planet");
    if (!planetObj || !scene.environment) return;

    if (!compiledRef.current) {
      compiledRef.current = true;
      planetObj.traverse((obj) => {
        if (obj.isMesh) {
          obj.frustumCulled = false;
        }
      });
      try {
        gl.compile(scene, camera);
      } catch {
        // Ignore compile fallback issues
      }
      return;
    }

    warmFramesRef.current += 1;

    // After 2 full PBR+PMREM warm frames at y=0, park Planet above camera frustum (y=5)
    // and let frame 3 paint a clean empty #e5e5e0 warm-paper backbuffer before sleeping!
    if (warmFramesRef.current === 3) {
      if (!autoStartHero) {
        planetObj.position.y = 5;
      }
      return;
    }

    if (warmFramesRef.current >= 4) {
      setAssetsReady(true);
      if (autoStartHero && !isLoaded) {
        setIsLoaded(true);
      }
    }
  });

  // Safety fallback in case tab is backgrounded while loading
  useEffect(() => {
    if (assetsReady) return;
    const timer = setTimeout(() => {
      const planetObj = scene.getObjectByName("hero-planet");
      if (planetObj && !autoStartHero) {
        planetObj.position.y = 5;
      }
      setAssetsReady(true);
      if (autoStartHero) setIsLoaded(true);
    }, 3500);
    return () => clearTimeout(timer);
  }, [assetsReady, autoStartHero, scene, setAssetsReady, setIsLoaded]);

  return null;
};

// Desktop-only mouse-reactive rotation rig wrapping <Float><Planet /></Float>:
// Stays completely locked at (0, 0) while the Planet drops (y: 5 -> 0), then smoothly
// activates once dropDoneRef.current === true — rotating the whole group on Y (primary)
// + subtle X tilt without shifting headers or typography.
const DesktopPlanetMouseRig = ({ enabled, dropDoneRef, children }) => {
  const rigRef = useRef(null);
  const pointerRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const pointer = pointerRef.current;
    if (!enabled) {
      pointer.x = 0;
      pointer.y = 0;
      return;
    }

    const handlePointerMove = (e) => {
      if (e.pointerType === "touch") return;
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      pointer.x = Math.max(-1, Math.min(1, (e.clientX / w) * 2 - 1));
      pointer.y = Math.max(-1, Math.min(1, 1 - (e.clientY / h) * 2));
    };

    const handleReset = () => {
      pointer.x = 0;
      pointer.y = 0;
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", handleReset, {
      passive: true,
    });
    window.addEventListener("blur", handleReset, { passive: true });

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      document.documentElement.removeEventListener("pointerleave", handleReset);
      window.removeEventListener("blur", handleReset);
      pointer.x = 0;
      pointer.y = 0;
    };
  }, [enabled]);

  useFrame((_, delta) => {
    const group = rigRef.current;
    if (!group) return;

    const isActive = enabled && Boolean(dropDoneRef?.current);
    const targetY = isActive ? pointerRef.current.x * 0.36 : 0;
    const targetX = isActive ? pointerRef.current.y * 0.11 : 0;

    if (
      !isActive &&
      Math.abs(group.rotation.y) < 0.0005 &&
      Math.abs(group.rotation.x) < 0.0005
    ) {
      group.rotation.y = 0;
      group.rotation.x = 0;
      return;
    }

    const damp = 1 - Math.exp(-3.8 * Math.min(delta, 0.05));
    group.rotation.y += (targetY - group.rotation.y) * damp;
    group.rotation.x += (targetX - group.rotation.x) * damp;
  });

  return <group ref={rigRef}>{children}</group>;
};

const Hero = ({ autoStartHero = true }) => {
  const { heroMountReady, assetsReady, isLoaded, introBlocking } =
    useContext(LoadingContext);
  const isPhone = useMediaQuery({ maxWidth: 639 });
  const isTablet = useMediaQuery({ minWidth: 640, maxWidth: 1023 });
  const isDesktopFinePointer = useMediaQuery({
    query: "(min-width: 1024px) and (hover: hover) and (pointer: fine)",
  });
  const sectionRef = useRef(null);
  const planetDropDoneRef = useRef(false);
  const [isHeroVisible, setIsHeroVisible] = useState(true);

  const handlePlanetDropComplete = useCallback(() => {
    planetDropDoneRef.current = true;
  }, []);

  useEffect(() => {
    if (!isLoaded || (!autoStartHero && introBlocking)) {
      planetDropDoneRef.current = false;
    }
  }, [autoStartHero, introBlocking, isLoaded]);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsHeroVisible(entry.isIntersecting);
      },
      { rootMargin: "0px" },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const planetScale = isPhone ? 0.68 : isTablet ? 0.85 : 1;
  const canvasDpr = useMemo(
    () => (isPhone ? [1, 1.15] : isTablet ? [1, 1.25] : [1, 1.5]),
    [isPhone, isTablet],
  );
  // 32px PMREM on Phone/Tablet & 64px on Desktop cuts CubeCamera bake time by 4x
  // while keeping identical smooth studio reflections on the glossy gold Planet.
  const envResolution = isPhone || isTablet ? 32 : 64;

  const shouldMountCanvas = autoStartHero || heroMountReady;
  // Pause Hero WebGL completely during Intro (once initial 4-frame GPU warmup + clean park finishes)
  // so mobile devices never run two WebGL render loops simultaneously!
  const shouldRenderHero =
    !assetsReady || (isHeroVisible && (autoStartHero || !introBlocking));
  const isPlanetMouseInteractive =
    isDesktopFinePointer &&
    isHeroVisible &&
    (autoStartHero || (isLoaded && !introBlocking));

  const text = `I help ambitious brands stand out
  through interactive 3D WebGL
  and motion-driven web experiences`;

  return (
    <div>
      <section
        id="Home"
        ref={sectionRef}
        className="relative isolate flex flex-col justify-end pb-10 sm:pb-0 sm:justify-center min-h-svh overflow-hidden"
      >
        <figure className="absolute inset-0 z-0 pointer-events-none bg-primary">
          {shouldMountCanvas && (
            <Canvas
              style={HERO_CANVAS_STYLE}
              frameloop={shouldRenderHero ? "always" : "never"}
              dpr={canvasDpr}
              gl={isPhone ? HERO_GL_PHONE : HERO_GL_STANDARD}
              camera={HERO_CAMERA}
            >
              <color attach="background" args={HERO_BG_ARGS} />
              <ambientLight intensity={0.75} />

              <DesktopPlanetMouseRig
                enabled={isPlanetMouseInteractive}
                dropDoneRef={planetDropDoneRef}
              >
                <Float speed={0.7} floatIntensity={isPhone ? 0.6 : 1}>
                  <Planet
                    scale={planetScale}
                    autoStartHero={autoStartHero}
                    onDropComplete={handlePlanetDropComplete}
                  />
                </Float>
              </DesktopPlanetMouseRig>
              <HeroEnvironment resolution={envResolution} />
              <GpuWarmup autoStartHero={autoStartHero} />
            </Canvas>
          )}
        </figure>

        <div className="relative z-10 w-full">
          <AnimatedHeaderSection
            subtitle={"404 No Bugs Found"}
            title={"Isa"}
            text={text}
            textColor={"text-black"}
            withScrollTrigger={false}
          />
        </div>
      </section>
    </div>
  );
};

export default Hero;
