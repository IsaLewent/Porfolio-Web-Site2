import * as THREE from "three";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import gsap from "gsap";
import {
  CAMERA_CURVE_PRESET,
  computeResponsiveFrontZ,
} from "./introPresets";

/**
 * Arc-length parametreli `cameraCurve.getPointAt(t)` + `lookAtCurve.getPointAt(t)` + Dinamik FOV
 * kullanarak gerçek ivmelenme ve ani yavaşlama hissi veren 3D kamera kontrolcüsü.
 */
export const CameraCurveController = ({
  active = false,
  readyIdle = false,
  parallaxPreset = null,
  holdRef = null,
  holdPreset = null,
  onComplete,
}) => {
  const { camera, size } = useThree();
  const preset = CAMERA_CURVE_PRESET;
  const introStateRef = useRef({ progress: 0 });
  const tempPosRef = useRef(new THREE.Vector3());
  const tempLookRef = useRef(new THREE.Vector3());
  const idleTimeRef = useRef(0);
  const pointerTargetRef = useRef({ x: 0, y: 0 });
  const parallaxCurrentRef = useRef({ x: 0, y: 0 });

  const frontZ = useMemo(
    () => computeResponsiveFrontZ(size.width, size.height, preset.endFov),
    [size.width, size.height, preset.endFov],
  );

  // J-curve swooping from overhead down into a front-facing alignment on the particle circle
  const { cameraCurve, lookAtCurve } = useMemo(() => {
    const camCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(
        preset.startOffset[0],
        preset.startOffset[1],
        frontZ + preset.startOffset[2],
      ),
      new THREE.Vector3(
        preset.controlOffset[0],
        preset.controlOffset[1],
        frontZ + preset.controlOffset[2],
      ),
      new THREE.Vector3(0, 0, frontZ),
    );

    const gazeCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(...preset.lookStart),
      new THREE.Vector3(...preset.lookControl),
      new THREE.Vector3(0, 0, 0),
    );

    return { cameraCurve: camCurve, lookAtCurve: gazeCurve };
  }, [preset, frontZ]);

  const applyCameraIntro = useCallback(
    (t) => {
      const clampedT = THREE.MathUtils.clamp(t, 0, 1);
      cameraCurve.getPointAt(clampedT, tempPosRef.current);
      lookAtCurve.getPointAt(clampedT, tempLookRef.current);
      camera.position.copy(tempPosRef.current);
      camera.lookAt(tempLookRef.current);

      const targetFov = THREE.MathUtils.lerp(
        preset.startFov,
        preset.endFov,
        clampedT,
      );
      if (Math.abs(camera.fov - targetFov) > 0.01) {
        camera.fov = targetFov;
        camera.updateProjectionMatrix();
      }
    },
    [cameraCurve, lookAtCurve, camera, preset.startFov, preset.endFov],
  );

  // Set starting overhead pose before curve fires (or locked front pose while waiting for ENTER)
  useEffect(() => {
    if (!active && !readyIdle) {
      introStateRef.current.progress = 0;
      applyCameraIntro(0);
    } else if (readyIdle) {
      introStateRef.current.progress = 1;
      applyCameraIntro(1);
    }
  }, [active, readyIdle, applyCameraIntro]);

  // Run GSAP momentum animation (killed automatically on unmount)
  useEffect(() => {
    if (!active) return;

    introStateRef.current.progress = 0;
    applyCameraIntro(0);

    const introTween = gsap.to(introStateRef.current, {
      progress: 1,
      duration: preset.duration,
      ease: preset.ease,
      onUpdate: () => {
        applyCameraIntro(introStateRef.current.progress);
      },
      onComplete: () => {
        applyCameraIntro(1);
        if (onComplete) onComplete();
      },
    });

    return () => introTween.kill();
  }, [active, preset.duration, preset.ease, applyCameraIntro, onComplete]);

  // Subtle pointer-driven 3D camera parallax during ENTER screen (zero React re-renders, auto-cleaned)
  useEffect(() => {
    const pointerTarget = pointerTargetRef.current;
    const parallaxCurrent = parallaxCurrentRef.current;

    if (!readyIdle || !parallaxPreset) {
      pointerTarget.x = 0;
      pointerTarget.y = 0;
      parallaxCurrent.x = 0;
      parallaxCurrent.y = 0;
      return;
    }

    const handlePointerMove = (e) => {
      // Ignore touch drags so mobile/touch tablets never jitter camera parallax
      if (e.pointerType === "touch") return;
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      pointerTarget.x = THREE.MathUtils.clamp((e.clientX / w) * 2 - 1, -1, 1);
      pointerTarget.y = THREE.MathUtils.clamp(
        -((e.clientY / h) * 2 - 1),
        -1,
        1,
      );
    };

    const handlePointerReset = () => {
      pointerTarget.x = 0;
      pointerTarget.y = 0;
    };

    window.addEventListener("pointermove", handlePointerMove, {
      passive: true,
    });
    window.addEventListener("pointerleave", handlePointerReset, {
      passive: true,
    });
    window.addEventListener("pointerup", handlePointerReset, {
      passive: true,
    });
    window.addEventListener("pointercancel", handlePointerReset, {
      passive: true,
    });

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerleave", handlePointerReset);
      window.removeEventListener("pointerup", handlePointerReset);
      window.removeEventListener("pointercancel", handlePointerReset);
      pointerTarget.x = 0;
      pointerTarget.y = 0;
    };
  }, [readyIdle, parallaxPreset]);

  // Gentle organic idle breathing + optional damped 3D parallax + synchronized Hold camera tension pull
  useFrame((_, delta) => {
    if (!readyIdle) return;
    const dt = Math.min(delta, 0.05);
    idleTimeRef.current += dt;
    const t = idleTimeRef.current;

    const hold = holdRef ? holdRef.current : 0;
    const holdDampen = 1 - hold * 0.65;
    const pullZ = holdPreset ? hold * holdPreset.cameraPullZ : 0;
    const targetFov =
      preset.endFov + (holdPreset ? hold * holdPreset.cameraFovBoost : 0);

    if (Math.abs(camera.fov - targetFov) > 0.01) {
      camera.fov = targetFov;
      camera.updateProjectionMatrix();
    }

    const breathX = Math.sin(t * 0.45) * 0.07 * holdDampen;
    const breathY = Math.cos(t * 0.35) * 0.05 * holdDampen;
    const breathZ = Math.sin(t * 0.3) * 0.04 * holdDampen;

    if (parallaxPreset) {
      const dampAlpha = 1 - Math.exp(-parallaxPreset.parallaxDamp * dt);
      const targetX =
        pointerTargetRef.current.x * parallaxPreset.parallaxX * holdDampen;
      const targetY =
        pointerTargetRef.current.y * parallaxPreset.parallaxY * holdDampen;
      parallaxCurrentRef.current.x +=
        (targetX - parallaxCurrentRef.current.x) * dampAlpha;
      parallaxCurrentRef.current.y +=
        (targetY - parallaxCurrentRef.current.y) * dampAlpha;

      const px = parallaxCurrentRef.current.x;
      const py = parallaxCurrentRef.current.y;
      camera.position.set(breathX + px, breathY + py, frontZ + breathZ - pullZ);
      camera.lookAt(
        px *
          (parallaxPreset.parallaxLookOffset /
            Math.max(0.01, parallaxPreset.parallaxX)),
        py *
          (parallaxPreset.parallaxLookOffset /
            Math.max(0.01, parallaxPreset.parallaxY)),
        0,
      );
    } else {
      camera.position.set(breathX, breathY, frontZ + breathZ - pullZ);
      camera.lookAt(0, 0, 0);
    }
  });

  return null;
};

export default CameraCurveController;
