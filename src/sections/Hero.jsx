import * as THREE from "three";
import { Canvas } from "@react-three/fiber";
import { Planet } from "../components/Planet.jsx";
import { Environment, Float, Lightformer } from "@react-three/drei";
import { useMediaQuery } from "react-responsive";
import AnimatedHeaderSection from "../components/AnimatedHeaderSection.jsx";
import { useEffect, useRef, useState } from "react";

const Hero = () => {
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
      { rootMargin: "150px 0px" },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const planetScale = isPhone ? 0.68 : isTablet ? 0.85 : 1;
  const canvasDpr = isPhone ? [1, 1.35] : isTablet ? [1, 1.5] : [1, 1.75];
  const envResolution = isPhone ? 64 : isTablet ? 96 : 128;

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
        <figure className="absolute inset-0 z-0 pointer-events-none">
          <Canvas
            style={{ width: "100%", height: "100%", display: "block" }}
            frameloop={isHeroVisible ? "always" : "never"}
            dpr={canvasDpr}
            gl={{
              antialias: true,
              alpha: true,
              powerPreference: "high-performance",
              stencil: false,
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: 1.2,
              outputColorSpace: THREE.SRGBColorSpace,
            }}
            camera={{ position: [0, 0, -10], fov: 17.5, near: 1, far: 20 }}
          >
            <ambientLight intensity={0.75} />

            <Float speed={0.7}>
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
          </Canvas>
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
