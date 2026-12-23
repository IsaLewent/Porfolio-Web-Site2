import * as THREE from "three";
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";

/**
 * Shared studio PBR materials matching the portfolio's exact palette:
 * - Matte Bone Porcelain (#f2f1ec)
 * - Deep Matte Obsidian (#151514)
 * - Brushed Warm Gold (#cfa355)
 */
const useStudioMaterials = () => {
  const mats = useMemo(() => {
    const porcelain = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#f4f3ee"),
      roughness: 0.42,
      metalness: 0.04,
      envMapIntensity: 0.9,
    });
    const obsidian = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#161615"),
      roughness: 0.36,
      metalness: 0.18,
      envMapIntensity: 1.15,
    });
    const gold = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#d4a857"),
      roughness: 0.22,
      metalness: 0.94,
      envMapIntensity: 1.45,
    });
    const satinGold = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#cfa355"),
      roughness: 0.32,
      metalness: 0.86,
      envMapIntensity: 1.3,
    });
    return { porcelain, obsidian, gold, satinGold };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(mats).forEach((m) => m.dispose());
    };
  }, [mats]);

  return mats;
};

/* ============================================================================
   1. Kinetik Altın Astrolab / Jiroskop Halkaları
   ============================================================================ */
export const AstrolabeSculpture = ({ scale = 1 }) => {
  const mats = useStudioMaterials();
  const r1 = useRef(null);
  const r2 = useRef(null);
  const r3 = useRef(null);
  const r4 = useRef(null);
  const core = useRef(null);

  const ticks = useMemo(() => {
    const arr = [];
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      arr.push({
        pos: [Math.cos(a) * 1.16, Math.sin(a) * 1.16, 0],
        rot: [0, 0, a],
        major: i % 6 === 0,
      });
    }
    return arr;
  }, []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (r1.current) {
      r1.current.rotation.z += dt * 0.16;
      r1.current.rotation.y += dt * 0.08;
    }
    if (r2.current) {
      r2.current.rotation.x += dt * 0.22;
      r2.current.rotation.y -= dt * 0.14;
    }
    if (r3.current) {
      r3.current.rotation.y += dt * 0.3;
      r3.current.rotation.z -= dt * 0.18;
    }
    if (r4.current) {
      r4.current.rotation.x -= dt * 0.34;
    }
    if (core.current) {
      core.current.rotation.y += dt * 0.25;
    }
  });

  return (
    <group scale={scale}>
      {/* Outer brushed gold armillary ring with subtle degree notches */}
      <group ref={r1} rotation={[0.32, 0.25, 0]}>
        <mesh material={mats.gold}>
          <torusGeometry args={[1.16, 0.022, 24, 96]} />
        </mesh>
        {ticks.map((t, i) => (
          <mesh
            key={i}
            position={t.pos}
            rotation={t.rot}
            material={mats.obsidian}
          >
            <boxGeometry
              args={[t.major ? 0.07 : 0.035, 0.008, t.major ? 0.036 : 0.026]}
            />
          </mesh>
        ))}
      </group>

      {/* Secondary tilted gold ring */}
      <mesh ref={r2} rotation={[1.15, 0.4, 0.3]} material={mats.satinGold}>
        <torusGeometry args={[0.92, 0.028, 24, 96]} />
      </mesh>

      {/* Third porcelain ring with gold rim feel */}
      <group ref={r3} rotation={[-0.7, 0.9, 0.4]}>
        <mesh material={mats.porcelain}>
          <torusGeometry args={[0.7, 0.032, 24, 84]} />
        </mesh>
        <mesh material={mats.gold} scale={1.035}>
          <torusGeometry args={[0.7, 0.008, 16, 84]} />
        </mesh>
      </group>

      {/* Inner gyroscope ring */}
      <mesh ref={r4} rotation={[0.4, -1.1, 0.7]} material={mats.gold}>
        <torusGeometry args={[0.48, 0.016, 20, 72]} />
      </mesh>

      {/* Matte obsidian floating core + tiny orbiting gold bead */}
      <group ref={core}>
        <mesh material={mats.obsidian}>
          <sphereGeometry args={[0.24, 48, 48]} />
        </mesh>
        <mesh position={[0.38, 0.14, 0.18]} material={mats.gold}>
          <sphereGeometry args={[0.055, 24, 24]} />
        </mesh>
      </group>
    </group>
  );
};

/* ============================================================================
   2. Dilimlenmiş Yüzen Altın Kesitli Monolit (Gezegensiz!)
   ============================================================================ */
export const SlicedMonolithSculpture = ({ scale = 1 }) => {
  const mats = useStudioMaterials();
  const sliceRefs = useRef([]);
  const sliceCount = 8;

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    sliceRefs.current.forEach((grp, i) => {
      if (!grp) return;
      const norm = i / (sliceCount - 1) - 0.5;
      grp.rotation.y = norm * 0.72 + Math.sin(t * 0.75 + i * 0.48) * 0.24;
      grp.position.y = norm * 1.88 + Math.sin(t * 1.1 + i * 0.65) * 0.028;
    });
  });

  return (
    <group scale={scale * 0.96} rotation={[0.24, 0.52, -0.14]}>
      {Array.from({ length: sliceCount }).map((_, i) => {
        const norm = i / (sliceCount - 1) - 0.5;
        // Subtle architectural taper from center outward
        const width = 0.88 - Math.abs(norm) * 0.2;
        const depth = 0.88 - Math.abs(norm) * 0.2;
        const isDarkAccent = i === 2 || i === 5;

        return (
          <group
            key={i}
            ref={(el) => {
              sliceRefs.current[i] = el;
            }}
            position={[0, norm * 1.88, 0]}
          >
            {/* Outer matte ivory / obsidian slab */}
            <mesh material={isDarkAccent ? mats.obsidian : mats.porcelain}>
              <boxGeometry args={[width, 0.165, depth]} />
            </mesh>
            {/* Gleaming brushed-gold top & bottom sliced interior faces */}
            <mesh position={[0, 0.084, 0]} material={mats.gold}>
              <boxGeometry args={[width * 0.96, 0.012, depth * 0.96]} />
            </mesh>
            <mesh position={[0, -0.084, 0]} material={mats.gold}>
              <boxGeometry args={[width * 0.96, 0.012, depth * 0.96]} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

/* ============================================================================
   3. Kintsugi Altın Damarlı Seramik Heykel (Procedural GLSL Gold Veins)
   ============================================================================ */
const KINTSUGI_VERT = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vPos;
  varying vec3 vViewDir;

  void main() {
    vPos = position;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const KINTSUGI_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec3 vNormal;
  varying vec3 vPos;
  varying vec3 vViewDir;

  // Lightweight 3D hash noise for crisp kintsugi fracture lines
  vec3 hash3(vec3 p) {
    p = vec3(
      dot(p, vec3(127.1, 311.7, 74.7)),
      dot(p, vec3(269.5, 183.3, 246.1)),
      dot(p, vec3(113.5, 271.9, 124.6))
    );
    return fract(sin(p) * 43758.5453123);
  }

  // Voronoi edge distance (returns thin bright fracture lines where cells meet!)
  float voronoiEdge(vec3 x) {
    vec3 n = floor(x);
    vec3 f = fract(x);
    float d1 = 8.0;
    float d2 = 8.0;
    for (int k = -1; k <= 1; k++) {
      for (int j = -1; j <= 1; j++) {
        for (int i = -1; i <= 1; i++) {
          vec3 g = vec3(float(i), float(j), float(k));
          vec3 o = hash3(n + g);
          vec3 r = g + o - f;
          float d = dot(r, r);
          if (d < d1) {
            d2 = d1;
            d1 = d;
          } else if (d < d2) {
            d2 = d;
          }
        }
      }
    }
    return sqrt(d2) - sqrt(d1);
  }

  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(vViewDir);
    vec3 L1 = normalize(vec3(0.65, 0.85, 0.7));
    vec3 L2 = normalize(vec3(-0.75, -0.35, 0.55));

    // Organic warped coordinates for natural porcelain fracture seams
    vec3 p = vPos * 2.15 + vec3(
      sin(vPos.y * 3.1) * 0.14,
      cos(vPos.z * 2.7) * 0.14,
      sin(vPos.x * 2.9) * 0.14
    );
    float edge = voronoiEdge(p);
    float goldMask = 1.0 - smoothstep(0.015, 0.068, edge);
    float goldCore = 1.0 - smoothstep(0.005, 0.032, edge);

    // Matte warm porcelain shading
    float diff1 = max(dot(N, L1), 0.0);
    float diff2 = max(dot(N, L2), 0.0);
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);

    vec3 ceramicBase = vec3(0.95, 0.945, 0.925);
    vec3 ceramicShadow = vec3(0.75, 0.735, 0.70);
    vec3 ceramic = mix(ceramicShadow, ceramicBase, 0.35 + diff1 * 0.55 + diff2 * 0.22);
    ceramic += vec3(0.06) * fresnel;

    // Gleaming brushed gold vein specular
    vec3 H1 = normalize(L1 + V);
    vec3 H2 = normalize(L2 + V);
    float spec = pow(max(dot(N, H1), 0.0), 36.0) * 1.15 + pow(max(dot(N, H2), 0.0), 24.0) * 0.55;
    float shimmer = 0.9 + 0.1 * sin(uTime * 1.4 + vPos.y * 4.0);
    vec3 goldCol = vec3(0.812, 0.639, 0.333) * (0.68 + diff1 * 0.55) + vec3(1.0, 0.91, 0.68) * spec;
    goldCol *= shimmer;
    goldCol += vec3(0.95, 0.80, 0.45) * goldCore * 0.18;

    vec3 finalCol = mix(ceramic, goldCol, goldMask);
    gl_FragColor = vec4(finalCol, 1.0);
  }
`;

export const KintsugiSculpture = ({ scale = 1 }) => {
  const mats = useStudioMaterials();
  const groupRef = useRef(null);
  const shard1 = useRef(null);
  const shard2 = useRef(null);

  const kintsugiMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: KINTSUGI_VERT,
        fragmentShader: KINTSUGI_FRAG,
        uniforms: { uTime: { value: 0 } },
      }),
    [],
  );

  useEffect(() => () => kintsugiMat.dispose(), [kintsugiMat]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    kintsugiMat.uniforms.uTime.value = state.clock.elapsedTime;
    if (groupRef.current) {
      groupRef.current.rotation.y += dt * 0.18;
    }
    if (shard1.current) {
      shard1.current.rotation.x += dt * 0.35;
      shard1.current.rotation.y += dt * 0.25;
      shard1.current.position.y = 0.66 + Math.sin(state.clock.elapsedTime * 1.1) * 0.06;
    }
    if (shard2.current) {
      shard2.current.rotation.z -= dt * 0.28;
      shard2.current.position.y = -0.62 + Math.cos(state.clock.elapsedTime * 0.95) * 0.05;
    }
  });

  return (
    <group ref={groupRef} scale={scale}>
      {/* Sculpted slightly organic ceramic monolith sphere */}
      <mesh material={kintsugiMat} scale={[1.04, 0.96, 1.0]}>
        <sphereGeometry args={[0.92, 64, 64]} />
      </mesh>
      {/* Floating kintsugi porcelain & gold accent shards */}
      <group ref={shard1} position={[1.05, 0.66, 0.28]}>
        <mesh material={mats.porcelain}>
          <octahedronGeometry args={[0.14, 0]} />
        </mesh>
        <mesh material={mats.gold} scale={[1.08, 0.22, 1.08]}>
          <octahedronGeometry args={[0.14, 0]} />
        </mesh>
      </group>
      <mesh ref={shard2} position={[-1.08, -0.62, -0.18]} material={mats.gold}>
        <tetrahedronGeometry args={[0.11, 0]} />
      </mesh>
    </group>
  );
};

/* ============================================================================
   4. Canlı GLSL Sıvı Porselen & Altın Fresnel Küresi (0 KB .glb!)
   ============================================================================ */
const LIQUID_VERT = /* glsl */ `
  uniform float uTime;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying float vDisp;

  float gyroid(vec3 p) {
    return dot(sin(p), cos(p.yzx));
  }

  float fbmDisplace(vec3 p, float t) {
    float n1 = gyroid(p * 2.1 + vec3(t * 0.55, -t * 0.4, t * 0.35));
    float n2 = gyroid(p * 4.2 - vec3(t * 0.45, t * 0.5, -t * 0.3)) * 0.42;
    return (n1 + n2) * 0.11;
  }

  void main() {
    vec3 dir = normalize(position);
    float d = fbmDisplace(dir, uTime);
    vec3 displaced = position + dir * d;

    // Finite-difference normal reconstruction for silky specular highlights
    float eps = 0.04;
    vec3 tangent = normalize(abs(dir.y) < 0.9 ? cross(dir, vec3(0.0, 1.0, 0.0)) : cross(dir, vec3(1.0, 0.0, 0.0)));
    vec3 bitangent = normalize(cross(dir, tangent));

    vec3 dT = normalize(dir + tangent * eps);
    vec3 dB = normalize(dir + bitangent * eps);
    vec3 pT = dT * (length(position) + fbmDisplace(dT, uTime));
    vec3 pB = dB * (length(position) + fbmDisplace(dB, uTime));
    vec3 calcNormal = normalize(cross(pT - displaced, pB - displaced));
    if (dot(calcNormal, dir) < 0.0) calcNormal = -calcNormal;

    vDisp = d;
    vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
    vNormal = normalize(normalMatrix * calcNormal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const LIQUID_FRAG = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying float vDisp;

  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(vViewDir);
    vec3 L1 = normalize(vec3(0.55, 0.85, 0.65));
    vec3 L2 = normalize(vec3(-0.7, -0.3, 0.5));

    float diff1 = max(dot(N, L1), 0.0);
    float diff2 = max(dot(N, L2), 0.0);
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.35);

    vec3 H1 = normalize(L1 + V);
    vec3 H2 = normalize(L2 + V);
    float spec1 = pow(max(dot(N, H1), 0.0), 42.0);
    float spec2 = pow(max(dot(N, H2), 0.0), 26.0);

    vec3 ivory = vec3(0.955, 0.948, 0.928);
    vec3 warmShadow = vec3(0.76, 0.74, 0.70);
    vec3 siteGold = vec3(0.835, 0.658, 0.338);
    vec3 champagne = vec3(0.99, 0.92, 0.72);

    vec3 base = mix(warmShadow, ivory, 0.34 + diff1 * 0.56 + diff2 * 0.22);
    // Ridges and Fresnel edges flow smoothly into luminous brushed gold!
    float crestGold = smoothstep(0.02, 0.16, vDisp) * 0.52;
    float goldMix = clamp(fresnel * 0.92 + crestGold, 0.0, 0.95);

    vec3 goldLit = siteGold * (0.65 + diff1 * 0.6) + champagne * (spec1 * 0.95 + spec2 * 0.45);
    vec3 col = mix(base, goldLit, goldMix);
    col += champagne * spec1 * 0.35;

    gl_FragColor = vec4(col, 1.0);
  }
`;

export const LiquidGlslSculpture = ({ scale = 1 }) => {
  const meshRef = useRef(null);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: LIQUID_VERT,
        fragmentShader: LIQUID_FRAG,
        uniforms: { uTime: { value: 0 } },
      }),
    [],
  );

  useEffect(() => () => mat.dispose(), [mat]);

  useFrame((state, delta) => {
    mat.uniforms.uTime.value = state.clock.elapsedTime;
    if (meshRef.current) {
      meshRef.current.rotation.y += Math.min(delta, 0.05) * 0.15;
    }
  });

  return (
    <mesh ref={meshRef} scale={scale} material={mat}>
      <icosahedronGeometry args={[0.96, 6]} />
    </mesh>
  );
};

/* ============================================================================
   5. Heykelsi Kıvrılmış Möbius / İpek Şerit (Gezegensiz!)
   ============================================================================ */
export const MobiusRibbonSculpture = ({ scale = 1 }) => {
  const mats = useStudioMaterials();
  const groupRef = useRef(null);

  const { ribbonGeo, edgeGeo1, edgeGeo2 } = useMemo(() => {
    const uSegs = 160;
    const vSegs = 14;
    const R = 0.88;
    const halfW = 0.27;

    const positions = [];
    const uvs = [];
    const indices = [];

    const edgePts1 = [];
    const edgePts2 = [];

    for (let i = 0; i <= uSegs; i++) {
      const u = (i / uSegs) * Math.PI * 2;
      const halfU = u * 0.5;
      // Sculptural gentle vertical infinity wave
      const waveY = Math.sin(u * 2.0) * 0.2;

      for (let j = 0; j <= vSegs; j++) {
        const v = (j / vSegs) * 2 - 1; // -1 .. +1
        const w = v * halfW;
        const r = R + w * Math.cos(halfU);
        const x = r * Math.cos(u);
        const z = r * Math.sin(u);
        const y = w * Math.sin(halfU) + waveY;
        positions.push(x, y, z);
        uvs.push(i / uSegs, j / vSegs);

        if (i < uSegs && j === 0) edgePts1.push(new THREE.Vector3(x, y, z));
        if (i < uSegs && j === vSegs) edgePts2.push(new THREE.Vector3(x, y, z));
      }
    }

    const row = vSegs + 1;
    for (let i = 0; i < uSegs; i++) {
      for (let j = 0; j < vSegs; j++) {
        const a = i * row + j;
        const b = (i + 1) * row + j;
        const c = (i + 1) * row + (j + 1);
        const d = i * row + (j + 1);
        indices.push(a, b, d, b, c, d);
      }
    }

    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    rGeo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    rGeo.setIndex(indices);
    rGeo.computeVertexNormals();

    // Continuous brushed-gold rim tracing the entire twisted Möbius edge (single loop!)
    const combinedEdge = [...edgePts1, ...edgePts2];
    const curve = new THREE.CatmullRomCurve3(combinedEdge, true);
    const eGeo1 = new THREE.TubeGeometry(curve, 220, 0.018, 12, true);

    return { ribbonGeo: rGeo, edgeGeo1: eGeo1, edgeGeo2: null };
  }, []);

  const doublePorcelain = useMemo(() => {
    const m = mats.porcelain.clone();
    m.side = THREE.DoubleSide;
    return m;
  }, [mats.porcelain]);

  useEffect(() => {
    return () => {
      ribbonGeo.dispose();
      edgeGeo1.dispose();
      edgeGeo2?.dispose();
      doublePorcelain.dispose();
    };
  }, [ribbonGeo, edgeGeo1, edgeGeo2, doublePorcelain]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (groupRef.current) {
      groupRef.current.rotation.y += dt * 0.24;
      groupRef.current.rotation.x = 0.42 + Math.sin(performance.now() * 0.0005) * 0.1;
    }
  });

  return (
    <group ref={groupRef} scale={scale} rotation={[0.42, 0.3, -0.22]}>
      <mesh geometry={ribbonGeo} material={doublePorcelain} />
      <mesh geometry={edgeGeo1} material={mats.gold} />
    </group>
  );
};

/* ============================================================================
   6. Bağımsız Öneri #1 — Parametrik Kinetik Mimari Kanatlar (Calatrava Dalga)
   ============================================================================ */
export const KineticHelixSculpture = ({ scale = 1 }) => {
  const mats = useStudioMaterials();
  const finRefs = useRef([]);
  const count = 19;

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    finRefs.current.forEach((grp, i) => {
      if (!grp) return;
      const u = i / (count - 1) - 0.5; // -0.5 .. +0.5
      grp.rotation.x = u * Math.PI * 1.45 + Math.sin(t * 0.85 - i * 0.26) * 0.35;
      grp.position.y = Math.sin(u * Math.PI * 2.0 + t * 0.7) * 0.12;
    });
  });

  return (
    <group scale={scale * 0.95} rotation={[0.28, 0.38, -0.24]}>
      {/* Central slender brushed-gold spine */}
      <mesh rotation={[0, 0, Math.PI / 2]} material={mats.gold}>
        <cylinderGeometry args={[0.016, 0.016, 2.55, 16]} />
      </mesh>
      {Array.from({ length: count }).map((_, i) => {
        const u = i / (count - 1) - 0.5;
        const x = u * 2.42;
        const height = 1.25 - Math.abs(u) * 0.62;
        const isDark = i % 2 === 0;
        return (
          <group
            key={i}
            ref={(el) => {
              finRefs.current[i] = el;
            }}
            position={[x, 0, 0]}
          >
            <mesh material={isDark ? mats.obsidian : mats.porcelain}>
              <boxGeometry args={[0.032, height, 0.24]} />
            </mesh>
            {/* Gold tips on both ends of every architectural fin */}
            <mesh position={[0, height * 0.5 + 0.012, 0]} material={mats.gold}>
              <boxGeometry args={[0.036, 0.024, 0.25]} />
            </mesh>
            <mesh position={[0, -height * 0.5 - 0.012, 0]} material={mats.gold}>
              <boxGeometry args={[0.036, 0.024, 0.25]} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

/* ============================================================================
   7. Bağımsız Öneri #2 — Kinetik Prizma & Altın Kafes Heykeli (Mühendislik × Sanat)
   ============================================================================ */
export const PrismCageSculpture = ({ scale = 1 }) => {
  const mats = useStudioMaterials();
  const outerCage = useRef(null);
  const innerCrystal = useRef(null);
  const accentFrame = useRef(null);

  const cageGeo = useMemo(() => {
    const base = new THREE.OctahedronGeometry(1.12, 0);
    const edges = new THREE.EdgesGeometry(base);
    base.dispose();
    return edges;
  }, []);

  const cageMat = useMemo(
    () => new THREE.LineBasicMaterial({ color: "#cfa355" }),
    [],
  );

  useEffect(() => {
    return () => {
      cageGeo.dispose();
      cageMat.dispose();
    };
  }, [cageGeo, cageMat]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    if (outerCage.current) {
      outerCage.current.rotation.y += dt * 0.18;
      outerCage.current.rotation.x = 0.28 + Math.sin(t * 0.45) * 0.08;
    }
    if (innerCrystal.current) {
      innerCrystal.current.rotation.y -= dt * 0.28;
      innerCrystal.current.rotation.z += dt * 0.12;
    }
    if (accentFrame.current) {
      accentFrame.current.rotation.y += dt * 0.12;
      accentFrame.current.rotation.z = Math.PI / 4 + Math.cos(t * 0.5) * 0.14;
    }
  });

  return (
    <group scale={scale}>
      {/* Sleek gold structural octahedron cage */}
      <group ref={outerCage}>
        <lineSegments geometry={cageGeo} material={cageMat} />
        {/* Corner gold vertex nodes */}
        {[
          [1.12, 0, 0],
          [-1.12, 0, 0],
          [0, 1.12, 0],
          [0, -1.12, 0],
          [0, 0, 1.12],
          [0, 0, -1.12],
        ].map((p, i) => (
          <mesh key={i} position={p} material={mats.gold}>
            <sphereGeometry args={[0.042, 16, 16]} />
          </mesh>
        ))}
      </group>

      {/* Tilted matte obsidian architectural square frame */}
      <mesh ref={accentFrame} rotation={[0.55, 0.4, Math.PI / 4]} material={mats.obsidian}>
        <torusGeometry args={[0.92, 0.022, 8, 4]} />
      </mesh>

      {/* Counter-rotating faceted matte porcelain + gold belted inner monolith crystal */}
      <group ref={innerCrystal}>
        <mesh material={mats.porcelain} scale={[0.85, 1.18, 0.85]}>
          <octahedronGeometry args={[0.64, 0]} />
        </mesh>
        <mesh material={mats.gold} scale={[0.9, 0.09, 0.9]}>
          <octahedronGeometry args={[0.64, 0]} />
        </mesh>
      </group>
    </group>
  );
};
