import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Planet } from "../components/Planet.jsx";
import {
  Environment,
  Float,
  Lightformer,
  useProgress,
} from "@react-three/drei";
import { useMediaQuery } from "react-responsive";
import AnimatedHeaderSection from "../components/AnimatedHeaderSection.jsx";
import { useContext, useEffect, useRef, useState } from "react";
import { LoadingContext } from "../components/LoadingContext.jsx";

// Pre-compiles all PBR shaders, uploads textures, and flushes 2 GPU frames
// (including Environment PMREM) BEFORE signaling isLoaded so the Planet drop never stutters.
const GpuWarmup = ({ autoStartHero = true }) => {
  const { gl, scene, camera } = useThree();
  const { active, progress } = useProgress();
  const { assetsReady, setAssetsReady, isLoaded, setIsLoaded } =
    useContext(LoadingContext);
  const compiledRef = useRef(false);
  const warmFramesRef = useRef(0);

  useFrame(() => {
    if (assetsReady) return;
    if (active || progress < 100) return;

    if (!compiledRef.current) {
      compiledRef.current = true;
      scene.traverse((obj) => {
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
    if (warmFramesRef.current >= 3) {
      setAssetsReady(true);
      if (autoStartHero && !isLoaded) {
        setIsLoaded(true);
      }
    }
  });

  // Safety fallback in case asset progress settles at 0 or tab is backgrounded
  useEffect(() => {
    if (assetsReady) return;
    const timer = setTimeout(() => {
      if (!active) {
        setAssetsReady(true);
        if (autoStartHero) setIsLoaded(true);
      }
    }, 3500);
    return () => clearTimeout(timer);
  }, [active, assetsReady, autoStartHero, setAssetsReady, setIsLoaded]);

  return null;
};

const Hero = ({ autoStartHero = true }) => {
  const { heroMountReady, assetsReady, introBlocking } =
    useContext(LoadingContext);
  const isPhone = useMediaQuery({ maxWidth: 639 });
  const isTablet = useMediaQuery({ minWidth: 640, maxWidth: 1023 });
  const sectionRef = useRef(null);
  const [isHeroVisible, setIsHeroVisible] = useState(true);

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
  const canvasDpr = isPhone ? [1, 1.15] : isTablet ? [1, 1.35] : [1, 1.5];
  // 32px PMREM on Phone/Tablet & 64px on Desktop cuts CubeCamera bake time by 4x
  // while keeping identical smooth studio reflections on the glossy gold Planet.
  const envResolution = isPhone || isTablet ? 32 : 64;

  const shouldMountCanvas = autoStartHero || heroMountReady;
  // Pause Hero WebGL completely during Intro (once initial 3-frame GPU warmup finishes)
  // so mobile devices never run two WebGL render loops simultaneously!
  const shouldRenderHero = !assetsReady || (isHeroVisible && !introBlocking);

  const text = `I help growing brands and startups
  gain an unfair advantage through
  premium driven webs/aps`;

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
              style={{ width: "100%", height: "100%", display: "block" }}
              frameloop={shouldRenderHero ? "always" : "never"}
              dpr={canvasDpr}
              gl={{
                antialias: !isPhone,
                alpha: false,
                powerPreference: "high-performance",
                stencil: false,
                toneMapping: THREE.ACESFilmicToneMapping,
                toneMappingExposure: 1.2,
                outputColorSpace: THREE.SRGBColorSpace,
              }}
              camera={{ position: [0, 0, -10], fov: 17.5, near: 1, far: 20 }}
            >
              <color attach="background" args={["#e5e5e0"]} />
              <ambientLight intensity={0.75} />

              <Float speed={0.7} floatIntensity={isPhone ? 0.6 : 1}>
                <Planet scale={planetScale} />
              </Float>
              <Environment resolution={envResolution} frames={1}>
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
              </Environment>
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
