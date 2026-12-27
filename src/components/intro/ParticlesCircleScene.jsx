import * as THREE from "three";
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { GPUComputationRenderer } from "three/examples/jsm/misc/GPUComputationRenderer.js";
import {
  particlesFboFragmentShader,
  particlesFragmentShader,
  particlesVertexShader,
} from "./shaders/particlesShaders";

const FIXED_FBO_STEP = 1 / 60;

/**
 * Yuri Artiukh / ParticlesCircle GPGPU Parçacık Sistemi — Özgünleştirilmiş R3F Uyarlaması:
 * - React 19 <StrictMode> ve remount/replay güvenli FBO yaşam döngüsü: RenderTarget'lar useEffect içinde
 *   yaratılıp başlatılır ve temizlenir; böylece StrictMode cleanup+remount sırasında GPU dokuları asla
 *   (0,0,0,0)'a sıfırlanmaz ve Three.js Pass.js singleton _geometry'si bozulmaz.
 * - Sabit 60Hz FBO (kare başına en fazla 1 compute adımı -> 60Hz ekranlarda çift-compute takılması 0,
 *   120Hz/144Hz tablet & PC ekranlarında şekil/hız %100 korunur).
 * - Kilitli Aşama 1: Kamera senkronlu kademeli çekirdek açılımı (clamped [0..1]) + ücretsiz 3D curl().z derinliği.
 * - Kilitli Aşama 2: Yarıçap + hız tabanlı Altın→Beyaz renk gradyanı + FBO pos.w kanalında sıfır-VRAM fare altın izi.
 */
export const ParticlesCircleScene = ({
  fboWidth = 256,
  pointScale = 1.0,
  minBrightness = 0.04,
  enableInteraction = true,
  paused = false,
  fboPausedRef = null,
  staggerWarmup = false,
  opacityRef = null,
  spreadRef = null,
  startCompact = false,
  spreadLag = 0.0,
  zAmplitude = 0.0,
  zCurlScale = 0.0,
  zFreq = 2.0,
  zSpeed = 0.42,
  colorPreset = null,
  hoverRef = null,
  hoverPreset = null,
  holdRef = null,
  holdPreset = null,
}) => {
  const { gl, camera, size } = useThree();
  const simRef = useRef(null);
  const elapsedRef = useRef(0);
  const fboAccumulatorRef = useRef(0);
  const warmupTicksRef = useRef(0);
  // Zero-allocation matrix-based 3D camera ray (eliminates Raycaster + z=0 hit-plane completely!)
  const rayOriginRef = useRef(new THREE.Vector3(0, 0, 10));
  const rayDirRef = useRef(new THREE.Vector3(0, 0, -1));
  const pointerNdcRef = useRef({ x: 0, y: 0, targetActive: 0, active: 0 });

  const configRef = useRef({
    spreadLag,
    zAmplitude,
    zCurlScale,
    zFreq,
    zSpeed,
    colorPreset,
    hoverPreset,
    holdPreset,
  });

  // CPU-backed points geometry + shader material (Three.js safely re-uploads if StrictMode disposes)
  const pointsResources = useMemo(() => {
    const width = fboWidth;
    const count = width * width;

    const pointsGeometry = new THREE.BufferGeometry();
    const referenceUVs = new Float32Array(count * 2);
    for (let j = 0; j < width; j++) {
      for (let i = 0; i < width; i++) {
        const index = i + j * width;
        referenceUVs[index * 2 + 0] = (i + 0.5) / width;
        referenceUVs[index * 2 + 1] = (j + 0.5) / width;
      }
    }
    pointsGeometry.setAttribute(
      "referenceUVs",
      new THREE.BufferAttribute(referenceUVs, 2),
    );
    pointsGeometry.setAttribute(
      "position",
      new THREE.BufferAttribute(new Float32Array(count * 3), 3),
    );

    const pointsMaterial = new THREE.ShaderMaterial({
      vertexShader: particlesVertexShader,
      fragmentShader: particlesFragmentShader,
      uniforms: {
        texturePosition: { value: null },
        uTime: { value: 0.0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
        uPointScale: { value: pointScale },
        uMinBrightness: { value: minBrightness },
        uOpacity: { value: 1.0 },
        uColorEnabled: { value: colorPreset ? 1.0 : 0.0 },
        uInnerColor: {
          value: new THREE.Vector3(
            ...(colorPreset?.innerColor || [0.85, 0.66, 0.32]),
          ),
        },
        uOuterColor: {
          value: new THREE.Vector3(
            ...(colorPreset?.outerColor || [0.96, 0.95, 0.92]),
          ),
        },
        uSpeedColor: {
          value: new THREE.Vector3(
            ...(colorPreset?.speedColor || [1.0, 0.88, 0.56]),
          ),
        },
        uPointerColor: {
          value: new THREE.Vector3(
            ...(colorPreset?.pointerColor || [1.0, 0.8, 0.34]),
          ),
        },
        uInnerRadius: { value: colorPreset?.innerRadius ?? 0.72 },
        uOuterRadius: { value: colorPreset?.outerRadius ?? 1.55 },
        uSpeedMix: { value: colorPreset?.speedMix ?? 0.28 },
        uPointerBoost: { value: colorPreset?.pointerBoost ?? 0.38 },
        uHover: { value: 0.0 },
        uHoverColor: {
          value: new THREE.Vector3(
            ...(hoverPreset?.hoverColor || [1.0, 0.72, 0.22]),
          ),
        },
        uHoverColorMix: { value: hoverPreset?.hoverColorMix ?? 0.0 },
        uHoverLumaBoost: { value: hoverPreset?.hoverLumaBoost ?? 0.0 },
        uHold: { value: 0.0 },
        uHoldColorMix: { value: holdPreset?.holdColorMix ?? 0.0 },
        uHoldLumaBoost: { value: holdPreset?.holdLumaBoost ?? 0.0 },
      },
      // Pure optical additive blending preserving transparent portal alpha channel
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.SrcAlphaFactor,
      blendDst: THREE.OneFactor,
      blendEquationAlpha: THREE.AddEquation,
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneFactor,
      depthWrite: false,
      transparent: true,
    });

    return { pointsGeometry, pointsMaterial };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fboWidth]);

  // Dispose points geometry & shader material on unmount or resolution change
  useEffect(() => {
    return () => {
      pointsResources.pointsGeometry.dispose();
      pointsResources.pointsMaterial.dispose();
    };
  }, [pointsResources]);

  // StrictMode-safe GPUComputationRenderer lifecycle:
  // Always creates, initializes, warms up, and disposes RenderTargets inside useEffect
  // so StrictMode double-effects, HMR, Replay remounts, and dynamic mobile mounts NEVER zero-wipe FBO positions!
  useEffect(() => {
    const width = fboWidth;
    const count = width * width;
    const cfg = configRef.current;
    const gpuCompute = new GPUComputationRenderer(width, width, gl);

    // Prefer FP16 HalfFloatType ONLY on iOS (Apple A10/Safari); keep full 32-bit FloatType on PC & Android Tablets
    const isIOS =
      typeof navigator !== "undefined" &&
      /iP(hone|od|ad)/i.test(navigator.userAgent);
    const supportsFloatFbo =
      !isIOS &&
      gl.capabilities.isWebGL2 &&
      gl.extensions.has("EXT_color_buffer_float");

    if (!supportsFloatFbo) {
      gpuCompute.setDataType(THREE.HalfFloatType);
    }

    const positionVariableTexture = gpuCompute.createTexture();
    const positionArray = positionVariableTexture.image.data;
    for (let i = 0; i < count; i++) {
      const i4 = i * 4;
      const theta = Math.random() * 2 * Math.PI;
      const radius = startCompact
        ? Math.random() * 0.24 + 0.2
        : Math.random() * 0.5 + 0.5;
      positionArray[i4 + 0] = radius * Math.cos(theta);
      positionArray[i4 + 1] = radius * Math.sin(theta);
      positionArray[i4 + 2] =
        cfg.zAmplitude > 0 ? (Math.random() - 0.5) * cfg.zAmplitude * 0.4 : 0.0;
      positionArray[i4 + 3] = 0.0; // pos.w: initial pointer gold energy = 0
    }

    const infoVariableTexture = gpuCompute.createTexture();
    const infoArray = infoVariableTexture.image.data;
    for (let i = 0; i < count; i++) {
      const i4 = i * 4;
      infoArray[i4 + 0] = Math.random() + 0.5;
      infoArray[i4 + 1] = Math.random() * 0.5 + 0.5;
      infoArray[i4 + 2] = 0.0;
      infoArray[i4 + 3] = 0.0;
    }

    const positionVariable = gpuCompute.addVariable(
      "texturePosition",
      particlesFboFragmentShader,
      positionVariableTexture,
    );
    const initialSpread = spreadRef
      ? spreadRef.current
      : startCompact
        ? 0.0
        : 1.0;
    positionVariable.material.uniforms.uTime = { value: 0.0 };
    positionVariable.material.uniforms.uInfo = { value: infoVariableTexture };
    positionVariable.material.uniforms.uRayOrigin = {
      value: rayOriginRef.current,
    };
    positionVariable.material.uniforms.uRayDir = {
      value: rayDirRef.current,
    };
    positionVariable.material.uniforms.uPointerActive = { value: 0.0 };
    positionVariable.material.uniforms.uSpread = { value: initialSpread };
    positionVariable.material.uniforms.uSpreadLag = { value: cfg.spreadLag };
    positionVariable.material.uniforms.uZAmplitude = { value: cfg.zAmplitude };
    positionVariable.material.uniforms.uZCurlScale = { value: cfg.zCurlScale };
    positionVariable.material.uniforms.uZFreq = { value: cfg.zFreq };
    positionVariable.material.uniforms.uZSpeed = { value: cfg.zSpeed };
    positionVariable.material.uniforms.uMouseGlowDecay = {
      value: cfg.colorPreset?.mouseGlowDecay ?? 0.95,
    };
    positionVariable.material.uniforms.uHover = {
      value: hoverRef ? hoverRef.current : 0.0,
    };
    positionVariable.material.uniforms.uHoverContract = {
      value: cfg.hoverPreset?.hoverContract ?? 0.0,
    };
    positionVariable.material.uniforms.uHoverSpeedBoost = {
      value: cfg.hoverPreset?.hoverSpeedBoost ?? 0.0,
    };
    positionVariable.material.uniforms.uHold = {
      value: holdRef ? holdRef.current : 0.0,
    };
    positionVariable.material.uniforms.uHoldContract = {
      value: cfg.holdPreset?.holdContract ?? 0.0,
    };
    positionVariable.material.uniforms.uHoldSpeedBoost = {
      value: cfg.holdPreset?.holdSpeedBoost ?? 0.0,
    };
    gpuCompute.setVariableDependencies(positionVariable, [positionVariable]);

    const initErr = gpuCompute.init();
    if (initErr) {
      positionVariable.renderTargets?.forEach((rt) => rt?.dispose());
      gpuCompute.setDataType(THREE.HalfFloatType);
      gpuCompute.init();
    }

    const initialTicks = staggerWarmup ? 2 : 12;
    for (let step = 0; step < initialTicks; step++) {
      positionVariable.material.uniforms.uTime.value = step * FIXED_FBO_STEP;
      gpuCompute.compute();
    }

    const sim = {
      gpuCompute,
      positionVariable,
      positionVariableTexture,
      infoVariableTexture,
    };
    simRef.current = sim;

    elapsedRef.current = initialTicks * FIXED_FBO_STEP;
    warmupTicksRef.current = initialTicks;
    fboAccumulatorRef.current = 0;

    pointsResources.pointsMaterial.uniforms.texturePosition.value =
      gpuCompute.getCurrentRenderTarget(positionVariable).texture;
    pointsResources.pointsMaterial.uniforms.uTime.value = elapsedRef.current;

    return () => {
      simRef.current = null;
      pointsResources.pointsMaterial.uniforms.texturePosition.value = null;

      // Dispose all per-instance GPU RenderTargets, FBO ShaderMaterial, and DataTextures.
      // Intentionally avoid calling gpuCompute.dispose() because Three.js FullScreenQuad.dispose()
      // disposes the module-wide shared _geometry singleton in Pass.js!
      positionVariable.renderTargets?.forEach((rt) => rt?.dispose());
      positionVariable.material?.dispose();
      positionVariableTexture.dispose();
      infoVariableTexture.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, fboWidth, staggerWarmup, startCompact, pointsResources]);

  // Keep Stage 1, Stage 2, Stage 3 & Hold uniforms updated live without rebuilding GPU FBOs
  useEffect(() => {
    configRef.current = {
      spreadLag,
      zAmplitude,
      zCurlScale,
      zFreq,
      zSpeed,
      colorPreset,
      hoverPreset,
      holdPreset,
    };

    const sim = simRef.current;
    if (sim) {
      const fboU = sim.positionVariable.material.uniforms;
      fboU.uSpreadLag.value = spreadLag;
      fboU.uZAmplitude.value = zAmplitude;
      fboU.uZCurlScale.value = zCurlScale;
      fboU.uZFreq.value = zFreq;
      fboU.uZSpeed.value = zSpeed;
      fboU.uMouseGlowDecay.value = colorPreset?.mouseGlowDecay ?? 0.95;
      fboU.uHoverContract.value = hoverPreset?.hoverContract ?? 0.0;
      fboU.uHoverSpeedBoost.value = hoverPreset?.hoverSpeedBoost ?? 0.0;
      fboU.uHoldContract.value = holdPreset?.holdContract ?? 0.0;
      fboU.uHoldSpeedBoost.value = holdPreset?.holdSpeedBoost ?? 0.0;
    }

    const ptU = pointsResources.pointsMaterial.uniforms;
    ptU.uColorEnabled.value = colorPreset ? 1.0 : 0.0;
    if (colorPreset) {
      ptU.uInnerColor.value.set(...colorPreset.innerColor);
      ptU.uOuterColor.value.set(...colorPreset.outerColor);
      ptU.uSpeedColor.value.set(...colorPreset.speedColor);
      ptU.uPointerColor.value.set(...colorPreset.pointerColor);
      ptU.uInnerRadius.value = colorPreset.innerRadius;
      ptU.uOuterRadius.value = colorPreset.outerRadius;
      ptU.uSpeedMix.value = colorPreset.speedMix;
      ptU.uPointerBoost.value = colorPreset.pointerBoost;
    }
    if (hoverPreset) {
      ptU.uHoverColor.value.set(...hoverPreset.hoverColor);
      ptU.uHoverColorMix.value = hoverPreset.hoverColorMix;
      ptU.uHoverLumaBoost.value = hoverPreset.hoverLumaBoost;
    } else {
      ptU.uHoverColorMix.value = 0.0;
      ptU.uHoverLumaBoost.value = 0.0;
    }
    if (holdPreset) {
      ptU.uHoldColorMix.value = holdPreset.holdColorMix;
      ptU.uHoldLumaBoost.value = holdPreset.holdLumaBoost;
    } else {
      ptU.uHoldColorMix.value = 0.0;
      ptU.uHoldLumaBoost.value = 0.0;
    }
  }, [
    pointsResources,
    spreadLag,
    zAmplitude,
    zCurlScale,
    zFreq,
    zSpeed,
    colorPreset,
    hoverPreset,
    holdPreset,
  ]);

  useEffect(() => {
    pointsResources.pointsMaterial.uniforms.uPixelRatio.value = Math.min(
      gl.getPixelRatio(),
      2,
    );
    pointsResources.pointsMaterial.uniforms.uPointScale.value = pointScale;
    pointsResources.pointsMaterial.uniforms.uMinBrightness.value =
      minBrightness;
  }, [gl, pointsResources, pointScale, minBrightness, size.width, size.height]);

  useEffect(() => {
    const pointerNdc = pointerNdcRef.current;
    if (!enableInteraction) {
      pointerNdc.targetActive = 0;
      pointerNdc.active = 0;
      return;
    }

    const handlePointerMove = (e) => {
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      pointerNdc.x = (e.clientX / w) * 2 - 1;
      pointerNdc.y = -(e.clientY / h) * 2 + 1;
      pointerNdc.targetActive = 1;
    };

    const handlePointerLeave = () => {
      pointerNdc.targetActive = 0;
    };

    const handlePointerEnd = (e) => {
      if (e.pointerType === "touch") {
        pointerNdc.targetActive = 0;
      }
    };

    window.addEventListener("pointermove", handlePointerMove, {
      passive: true,
    });
    window.addEventListener("pointerleave", handlePointerLeave, {
      passive: true,
    });
    window.addEventListener("pointerup", handlePointerEnd, {
      passive: true,
    });
    window.addEventListener("pointercancel", handlePointerEnd, {
      passive: true,
    });

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerleave", handlePointerLeave);
      window.removeEventListener("pointerup", handlePointerEnd);
      window.removeEventListener("pointercancel", handlePointerEnd);
      pointerNdc.targetActive = 0;
      pointerNdc.active = 0;
    };
  }, [enableInteraction]);

  useFrame((_, delta) => {
    const sim = simRef.current;
    if (!sim) return;

    if (paused) {
      if (warmupTicksRef.current < 12) {
        warmupTicksRef.current += 1;
        elapsedRef.current += FIXED_FBO_STEP;
        sim.positionVariable.material.uniforms.uTime.value = elapsedRef.current;
        sim.gpuCompute.compute();
        pointsResources.pointsMaterial.uniforms.texturePosition.value =
          sim.gpuCompute.getCurrentRenderTarget(sim.positionVariable).texture;
        pointsResources.pointsMaterial.uniforms.uTime.value =
          elapsedRef.current;
      }
      return;
    }

    // Freeze heavy FBO compute once GLSL portal starts opening (particles fade out via camera dive)
    if (fboPausedRef && fboPausedRef.current) {
      if (opacityRef) {
        pointsResources.pointsMaterial.uniforms.uOpacity.value =
          opacityRef.current;
      }
      return;
    }

    // Single-step capped 60Hz FBO pacing:
    // - Prevents double-compute frame spikes on 60Hz monitors with slight rAF jitter
    // - Locks 120Hz/144Hz tablets & monitors strictly to exact 60Hz simulation speed
    const dt = Math.min(delta, 0.05);
    const liveHover = hoverRef ? hoverRef.current : 0.0;
    const liveHold = holdRef ? holdRef.current : 0.0;
    fboAccumulatorRef.current += dt;

    if (fboAccumulatorRef.current >= FIXED_FBO_STEP * 0.85) {
      const fboUniforms = sim.positionVariable.material.uniforms;
      if (spreadRef) {
        fboUniforms.uSpread.value = spreadRef.current;
      }

      // Direct camera matrix unprojection (zero Raycaster, zero allocations, 100% synced with live parallax!)
      const pointerNdc = pointerNdcRef.current;
      const fadeRate = pointerNdc.targetActive > 0.5 ? 18 : 10;
      pointerNdc.active +=
        (pointerNdc.targetActive - pointerNdc.active) *
        (1 - Math.exp(-fadeRate * dt));
      if (pointerNdc.active < 0.002 && pointerNdc.targetActive === 0) {
        pointerNdc.active = 0;
      }
      fboUniforms.uPointerActive.value = pointerNdc.active;

      if (pointerNdc.active > 0.002) {
        camera.updateMatrixWorld();
        rayOriginRef.current.setFromMatrixPosition(camera.matrixWorld);
        rayDirRef.current
          .set(pointerNdc.x, pointerNdc.y, 0.5)
          .applyMatrix4(camera.projectionMatrixInverse)
          .applyMatrix4(camera.matrixWorld)
          .sub(rayOriginRef.current)
          .normalize();
      }

      fboUniforms.uHover.value = liveHover;
      fboUniforms.uHold.value = liveHold;
      elapsedRef.current += FIXED_FBO_STEP;
      fboUniforms.uTime.value = elapsedRef.current;
      sim.gpuCompute.compute();
      pointsResources.pointsMaterial.uniforms.texturePosition.value =
        sim.gpuCompute.getCurrentRenderTarget(sim.positionVariable).texture;
      fboAccumulatorRef.current = Math.min(
        Math.max(0, fboAccumulatorRef.current - FIXED_FBO_STEP),
        FIXED_FBO_STEP * 0.5,
      );
    }

    pointsResources.pointsMaterial.uniforms.uTime.value = elapsedRef.current;
    pointsResources.pointsMaterial.uniforms.uHover.value = liveHover;
    pointsResources.pointsMaterial.uniforms.uHold.value = liveHold;
    if (opacityRef) {
      pointsResources.pointsMaterial.uniforms.uOpacity.value =
        opacityRef.current;
    }
  });

  return (
    <points
      geometry={pointsResources.pointsGeometry}
      material={pointsResources.pointsMaterial}
      frustumCulled={false}
    />
  );
};

export default ParticlesCircleScene;
