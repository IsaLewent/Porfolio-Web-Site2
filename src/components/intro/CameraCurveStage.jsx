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
  // Zero-allocation Second-Order Dynamics (f, ζ, r) state for organic parallax
  const secPrevInputRef = useRef({ x: 0, y: 0 });
  const secPosRef = useRef({ x: 0, y: 0 });
  const secVelRef = useRef({ x: 0, y: 0 });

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

  // Second-Order Dynamics pointer-driven 3D camera parallax during ENTER screen (zero React re-renders, auto-cleaned)
  useEffect(() => {
    const pointerTarget = pointerTargetRef.current;
    const secPrev = secPrevInputRef.current;
    const secPos = secPosRef.current;
    const secVel = secVelRef.current;

    const resetState = () => {
      pointerTarget.x = 0;
      pointerTarget.y = 0;
      secPrev.x = 0;
      secPrev.y = 0;
      secPos.x = 0;
      secPos.y = 0;
      secVel.x = 0;
      secVel.y = 0;
    };

    if (!readyIdle || !parallaxPreset) {
      resetState();
      return;
    }

    resetState();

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
      resetState();
    };
  }, [readyIdle, parallaxPreset]);

  // Gentle organic idle breathing + Second-Order Dynamics 3D parallax (f, ζ, r) + Hold camera tension pull
  useFrame((_, delta) => {
    if (!readyIdle) return;
    const dt = Math.min(Math.max(delta, 0.0005), 0.05);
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
      const f = parallaxPreset.parallaxFreqF ?? 1.15;
      const z = parallaxPreset.parallaxZeta ?? 0.74;
      const r = parallaxPreset.parallaxResponseR ?? -0.6;
      const twoPiF = 2 * Math.PI * f;
      const k1 = z / (Math.PI * f);
      const k2 = 1 / (twoPiF * twoPiF);
      const k3 = (r * z) / twoPiF;
      const k2Stable = Math.max(
        k2,
        (dt * dt) * 0.5 + (dt * k1) * 0.5,
        dt * k1,
      );

      const targetX =
        pointerTargetRef.current.x * parallaxPreset.parallaxX * holdDampen;
      const targetY =
        pointerTargetRef.current.y * parallaxPreset.parallaxY * holdDampen;

      const secPrev = secPrevInputRef.current;
      const secPos = secPosRef.current;
      const secVel = secVelRef.current;

      // Clamp extreme 1-frame cursor-reentry derivative spikes while preserving natural anticipation
      const xdX = THREE.MathUtils.clamp((targetX - secPrev.x) / dt, -18, 18);
      const xdY = THREE.MathUtils.clamp((targetY - secPrev.y) / dt, -18, 18);
      secPrev.x = targetX;
      secPrev.y = targetY;

      secPos.x += dt * secVel.x;
      secPos.y += dt * secVel.y;
      secVel.x += (dt * (targetX + k3 * xdX - secPos.x - k1 * secVel.x)) / k2Stable;
      secVel.y += (dt * (targetY + k3 * xdY - secPos.y - k1 * secVel.y)) / k2Stable;

      const px = secPos.x;
      const py = secPos.y;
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
