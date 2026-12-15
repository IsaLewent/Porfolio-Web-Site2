import * as THREE from "three";
import { useContext, useEffect, useRef } from "react";
import { useGLTF } from "@react-three/drei";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { LoadingContext } from "./LoadingContext";

export function Planet({
  autoStartHero = false,
  onDropComplete = null,
  ...props
}) {
  const { assetsReady, isLoaded, introBlocking } = useContext(LoadingContext);
  const shapePlanet = useRef(null);
  const sephereRef = useRef(null);
  const ringRef = useRef(null);
  const onDropCompleteRef = useRef(onDropComplete);
  const { nodes, materials } = useGLTF("/models/Planet.glb");

  const shouldDrop = isLoaded && (autoStartHero || !introBlocking);

  useEffect(() => {
    onDropCompleteRef.current = onDropComplete;
  }, [onDropComplete]);

  // Optimize materials for mobile GPUs WITHOUT needlessly invalidating compiled shaders
  // if Planet.glb already specifies FrontSide.
  useEffect(() => {
    Object.values(materials).forEach((mat) => {
      if (mat && mat.side !== THREE.FrontSide) {
        mat.side = THREE.FrontSide;
        mat.needsUpdate = true;
      }
    });
  }, [materials]);

  useEffect(() => {
    if (assetsReady && !shouldDrop && shapePlanet.current) {
      shapePlanet.current.position.y = 5;
    }
  }, [assetsReady, shouldDrop]);

  useGSAP(
    () => {
      if (
        !shouldDrop ||
        !shapePlanet.current ||
        !sephereRef.current ||
        !ringRef.current
      ) {
        return;
      }

      const tl = gsap.timeline();

      tl.fromTo(
        shapePlanet.current.position,
        { y: 5 },
        {
          y: 0,
          duration: 2.2,
          ease: "circ.out",
          immediateRender: true,
          onComplete: () => {
            if (onDropCompleteRef.current) onDropCompleteRef.current();
          },
        },
        0,
      );

      tl.fromTo(
        sephereRef.current.rotation,
        { x: 0, y: Math.PI, z: -Math.PI },
        {
          x: 0,
          y: 0,
          z: 0,
          duration: 9,
          ease: "power2.out",
          immediateRender: true,
        },
        0,
      );

      tl.fromTo(
        ringRef.current.rotation,
        { x: 1, y: 0.3, z: 0 },
        {
          x: -0.134,
          y: 0.112,
          z: -0.691,
          duration: 9,
          ease: "power2.out",
          immediateRender: true,
        },
        0,
      );

      return () => tl.kill();
    },
    { dependencies: [shouldDrop] },
  );

  return (
    <group ref={shapePlanet} name="hero-planet" {...props} dispose={null}>
      <group ref={sephereRef}>
        <mesh
          frustumCulled={false}
          geometry={nodes.Sphere.geometry}
          material={materials.Material}
        />
        <mesh
          frustumCulled={false}
          geometry={nodes.Sphere2.geometry}
          material={materials["Material.004"]}
          position={[0.647, 1.03, -0.724]}
          rotation={[0, 0, 0.741]}
          scale={0.229}
        />
      </group>
      <mesh
        ref={ringRef}
        frustumCulled={false}
        geometry={nodes.Ring.geometry}
        material={materials["Material.003"]}
        rotation={[-0.134, 0.112, -0.691]}
        scale={1.182}
      />
    </group>
  );
}

useGLTF.preload("/models/Planet.glb");
