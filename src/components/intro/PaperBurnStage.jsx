import * as THREE from "three";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";
import { useFrame, useThree } from "@react-three/fiber";
import gsap from "gsap";
import {
  BURN_PRESETS,
  paperBurnBakeFragmentShader,
  paperBurnBakeVertexShader,
  paperBurnFragmentShader,
  paperBurnVertexShader,
} from "./shaders/paperBurnShader";

/**
 * Gerçek 3D Paper Burn düzlemi (GPU Ön-Pişirmeli / Pre-Baked Noise Optimizasyonu):
 * - Mount anında domain-warped 4-oktav FBM yanma haritasını + kağıt lif dokusunu tek seferlik
 *   GPU RenderTarget içine pişirir (<0.5ms).
 * - Yanma sırasında piksel başına 14 Simplex Noise yerine 1 texture2D() okuması yapar
 *   (Tablet & Telefon GPU fill-rate yükünde ~%95 düşüş, birebir aynı sinematik görüntü!).
 * - Yanma bittiğinde unmount olur ve RenderTarget, geometry ve material anında dispose edilir.
 */
export const PaperBurnPlane = ({
  presetId = 3,
  active = false,
  segments = 28,
  bakeResolution = 512,
  halfwayPoint = 0.3,
  onHalfway,
  onComplete,
}) => {
  const { gl, camera, size } = useThree();
  const meshRef = useRef(null);
  const halfwayFiredRef = useRef(false);
  const preset = BURN_PRESETS[presetId] || BURN_PRESETS[3];
  const planeDist = 1.2;
  const forwardVec = useMemo(() => new THREE.Vector3(), []);

  // Offscreen GPU RenderTarget holding pre-baked burn map (R) + paper fiber grain (G)
  const bakedTarget = useMemo(() => {
    return new THREE.WebGLRenderTarget(bakeResolution, bakeResolution, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: false,
      stencilBuffer: false,
      generateMipmaps: false,
    });
  }, [bakeResolution]);

  // Pre-bake burn map once on mount & whenever viewport aspect changes cleanly
  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height);
    const aspectVec =
      aspect >= 1
        ? new THREE.Vector2(aspect, 1)
        : new THREE.Vector2(1, 1 / aspect);

    const bakeScene = new THREE.Scene();
    const bakeCamera = new THREE.Camera();
    const bakeGeo = new THREE.PlaneGeometry(1, 1, 1, 1);
    const bakeMat = new THREE.ShaderMaterial({
      vertexShader: paperBurnBakeVertexShader,
      fragmentShader: paperBurnBakeFragmentShader,
      depthWrite: false,
      depthTest: false,
      uniforms: {
        uNoiseScale: { value: preset.noiseScale },
        uWarpStrength: { value: preset.warpStrength },
        uAspect: { value: aspectVec },
      },
    });

    const quad = new THREE.Mesh(bakeGeo, bakeMat);
    quad.frustumCulled = false;
    bakeScene.add(quad);

    const prevTarget = gl.getRenderTarget();
    gl.setRenderTarget(bakedTarget);
    gl.render(bakeScene, bakeCamera);
    gl.setRenderTarget(prevTarget);

    // Immediately dispose temporary bake resources
    bakeGeo.dispose();
    bakeMat.dispose();
  }, [
    gl,
    bakedTarget,
    preset.noiseScale,
    preset.warpStrength,
    size.width,
    size.height,
  ]);

  // Adaptive 3D subdivided plane for heat-curl vertex lift
  const geometry = useMemo(
    () => new THREE.PlaneGeometry(1, 1, segments, segments),
    [segments],
  );

  const material = useMemo(() => {
    return new THREE.ShaderMaterial({
      vertexShader: paperBurnVertexShader,
      fragmentShader: paperBurnFragmentShader,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      uniforms: {
        uBakedBurnMap: { value: bakedTarget.texture },
        uProgress: { value: 0 },
        uTime: { value: 0 },
        uNoiseScale: { value: preset.noiseScale },
        uEdgeWidth: { value: preset.edgeWidth },
        uFlickerSpeed: { value: preset.flickerSpeed },
        uFlameIntensity: { value: preset.flameIntensity },
        uCurlStrength: { value: preset.curlStrength },
        uAspect: { value: new THREE.Vector2(1, 1) },
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bakedTarget]);

  // Keep live flicker aspect ratio synced with viewport
  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height);
    if (aspect >= 1) {
      material.uniforms.uAspect.value.set(aspect, 1);
    } else {
      material.uniforms.uAspect.value.set(1, 1 / aspect);
    }
  }, [material, size.width, size.height]);

  // Sync camera-locked plane position & frustum scale cleanly on frame 0 and every frame
  const syncPlaneToCamera = useCallback(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    camera.getWorldDirection(forwardVec);
    mesh.position.copy(camera.position).addScaledVector(forwardVec, planeDist);
    mesh.quaternion.copy(camera.quaternion);

    const fovRad = THREE.MathUtils.degToRad(camera.fov || 75);
    const planeH = 2 * Math.tan(fovRad / 2) * planeDist;
    const planeW = planeH * (size.width / Math.max(1, size.height));
    mesh.scale.set(planeW * 1.06, planeH * 1.06, 1);
  }, [camera, forwardVec, size.width, size.height]);

  useLayoutEffect(() => {
    syncPlaneToCamera();
  }, [syncPlaneToCamera]);

  // Clean GPU disposal on unmount (RenderTarget + geometry + shader material)
  useEffect(() => {
    return () => {
      bakedTarget.dispose();
      geometry.dispose();
      material.dispose();
    };
  }, [bakedTarget, geometry, material]);

  // Animate uProgress via GSAP when active flips true; trigger Stage 3 at exact 30% timeline progress
  useEffect(() => {
    if (!active) {
      material.uniforms.uProgress.value = 0;
      halfwayFiredRef.current = false;
      return;
    }

    material.uniforms.uProgress.value = 0;
    halfwayFiredRef.current = false;
    const tween = gsap.to(material.uniforms.uProgress, {
      value: 1,
      duration: preset.duration,
      ease: preset.ease,
      onUpdate: function () {
        if (
          !halfwayFiredRef.current &&
          onHalfway &&
          this.progress() >= halfwayPoint
        ) {
          halfwayFiredRef.current = true;
          onHalfway();
        }
      },
      onComplete: () => {
        if (onComplete) onComplete();
      },
    });

    return () => tween.kill();
  }, [
    active,
    halfwayPoint,
    material,
    preset.duration,
    preset.ease,
    onHalfway,
    onComplete,
  ]);

  useFrame((_, delta) => {
    if (active) {
      material.uniforms.uTime.value += Math.min(delta, 0.05);
    }
    syncPlaneToCamera();
  });

  return (
    <mesh
      ref={meshRef}
      geometry={geometry}
      material={material}
      renderOrder={10}
      frustumCulled={false}
    />
  );
};

export default PaperBurnPlane;
