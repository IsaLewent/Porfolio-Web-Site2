import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Float, Lightformer } from "@react-three/drei";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AstrolabeSculpture,
  KineticHelixSculpture,
  KintsugiSculpture,
  LiquidGlslSculpture,
  MobiusRibbonSculpture,
  PrismCageSculpture,
  SlicedMonolithSculpture,
} from "./HeroConceptSculptures";

const HERO_CONCEPTS = [
  {
    id: 1,
    badge: "İntro Devamlılığı",
    name: "Kinetik Altın Astrolab",
    note: "Parçacık halkasından geçince katı altın jiroskop halkalarına dönüşen mimari saat mekanizması.",
    Component: AstrolabeSculpture,
  },
  {
    id: 2,
    badge: "Gezegensiz · Mimari",
    name: "Dilimlenmiş Altın Monolit",
    note: "Havada süzülen 8 porselen & obsidian dilim; iç kesitleri parlak fırçalanmış altın kaplı.",
    Component: SlicedMonolithSculpture,
  },
  {
    id: 3,
    badge: "GLSL Zanaat",
    name: "Kintsugi Seramik Heykel",
    note: "Sıcak porselen gövde üzerinde prosedürel GLSL Voronoi altın damarları ve yüzen parçalar.",
    Component: KintsugiSculpture,
  },
  {
    id: 4,
    badge: "0 KB · Saf GLSL",
    name: "Sıvı Porselen & Altın Fresnel",
    note: "Canlı 3D noise ile nefes alan akışkan heykel; kenar ve sırtlarda parlak altın Fresnel parıltısı.",
    Component: LiquidGlslSculpture,
  },
  {
    id: 5,
    badge: "Gezegensiz · Editöryal",
    name: "Heykelsi Möbius Şerit",
    note: "Sonsuzluk formunda bükülmüş tek parça seramik şerit ve tüm kenarı saran altın kontur.",
    Component: MobiusRibbonSculpture,
  },
  {
    id: 6,
    badge: "Bağımsız Öneri #1",
    name: "Parametrik Kinetik Kanatlar",
    note: "Calatrava ilhamlı 19 adet obsidian/porselen + altın uçlu mimari kanat dalgası (sıfır küre/halka).",
    Component: KineticHelixSculpture,
  },
  {
    id: 7,
    badge: "Bağımsız Öneri #2",
    name: "Altın Kafes & Kristal Prizma",
    note: "Altın oktahedron kafes, mat obsidian çerçeve ve zıt dönen porselen prizma (Mühendislik × Sanat).",
    Component: PrismCageSculpture,
  },
];

const MouseRig = ({ children }) => {
  const rigRef = useRef(null);
  const pointerRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const p = pointerRef.current;
    const onMove = (e) => {
      if (e.pointerType === "touch") return;
      p.x = Math.max(-1, Math.min(1, (e.clientX / (window.innerWidth || 1)) * 2 - 1));
      p.y = Math.max(-1, Math.min(1, 1 - (e.clientY / (window.innerHeight || 1)) * 2));
    };
    const onReset = () => {
      p.x = 0;
      p.y = 0;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onReset, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onReset);
    };
  }, []);

  useFrame((_, delta) => {
    const g = rigRef.current;
    if (!g) return;
    const damp = 1 - Math.exp(-4.0 * Math.min(delta, 0.05));
    g.rotation.y += (pointerRef.current.x * 0.45 - g.rotation.y) * damp;
    g.rotation.x += (pointerRef.current.y * 0.16 - g.rotation.x) * damp;
  });

  return <group ref={rigRef}>{children}</group>;
};

const HeroConceptLab = () => {
  const [selectedId, setSelectedId] = useState(1);

  const active = useMemo(
    () => HERO_CONCEPTS.find((c) => c.id === selectedId) || HERO_CONCEPTS[0],
    [selectedId],
  );
  const ActiveModel = active.Component;

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "ArrowRight") {
        setSelectedId((id) => (id % HERO_CONCEPTS.length) + 1);
      } else if (e.key === "ArrowLeft") {
        setSelectedId((id) => ((id - 2 + HERO_CONCEPTS.length) % HERO_CONCEPTS.length) + 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="relative min-h-svh bg-primary text-black font-amiamie overflow-hidden select-none">
      {/* Real site top-right hamburger silhouette for authentic Hero visual balance */}
      <div
        aria-hidden="true"
        className="fixed z-30 flex flex-col items-center justify-center gap-1 w-14 h-14 bg-black rounded-full md:w-18 md:h-18 lg:w-20 lg:h-20 top-4 md:top-6 right-5 md:right-10 lg:right-12 pointer-events-none"
      >
        <span className="h-0.5 w-10 md:w-12 bg-white rounded-full" />
        <span className="h-0.5 w-10 md:w-12 bg-white rounded-full" />
      </div>

      {/* Exact Hero Section Layout */}
      <section className="relative isolate flex flex-col justify-end pb-28 sm:pb-24 sm:justify-center min-h-svh overflow-hidden">
        <figure className="absolute inset-0 z-0 pointer-events-none bg-primary">
          <Canvas
            style={{ width: "100%", height: "100%", display: "block" }}
            dpr={[1, 1.5]}
            gl={{
              antialias: true,
              alpha: false,
              powerPreference: "high-performance",
              stencil: false,
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: 1.2,
              outputColorSpace: THREE.SRGBColorSpace,
            }}
            camera={{ position: [0, 0, -10], fov: 17.5, near: 1, far: 25 }}
          >
            <color attach="background" args={["#e5e5e0"]} />
            <ambientLight intensity={0.75} />
            <directionalLight position={[4, 6, -6]} intensity={0.85} />
            <MouseRig>
              <Float speed={0.7} floatIntensity={0.85}>
                <ActiveModel scale={1} />
              </Float>
            </MouseRig>
            <Environment resolution={64} frames={1}>
              <group rotation={[-Math.PI / 3, 4, 1]}>
                <Lightformer form="circle" intensity={2} position={[0, 5, -9]} scale={10} />
                <Lightformer form="circle" intensity={2} position={[0, 3, 1]} scale={10} />
                <Lightformer form="circle" intensity={2} position={[-5, -1, -1]} scale={10} />
                <Lightformer form="circle" intensity={2} position={[10, 1, 0]} scale={16} />
              </group>
            </Environment>
          </Canvas>
        </figure>

        {/* Exact Hero Typography Overlay */}
        <div className="relative z-10 w-full pointer-events-none">
          <div className="flex flex-col justify-center header-gap pt-20 md:pt-24 lg:pt-28 text-balance">
            <p className="text-xs md:text-sm font-light tracking-[0.25rem] md:tracking-[0.35rem] uppercase section-px text-black">
              404 No Bugs Found
            </p>
            <div className="section-px header-mb">
              <h1 className="flex flex-col flex-wrap text-black uppercase banner-text-responsive md:block">
                Isa
              </h1>
            </div>
          </div>
          <div className="relative text-black border-t-2" />
          <div className="relative w-full section-px">
            <div className="desc-py text-balance flex-wrap overflow-hidden font-light uppercase value-text-responsive text-end">
              <span className="block leading-relaxed tracking-wide text-end text-sm min-[400px]:text-base sm:text-xl md:text-2xl">
                I help growing brands and startups
              </span>
              <span className="block leading-relaxed tracking-wide text-end text-sm min-[400px]:text-base sm:text-xl md:text-2xl">
                gain an unfair advantage through
              </span>
              <span className="block leading-relaxed tracking-wide text-end text-sm min-[400px]:text-base sm:text-xl md:text-2xl">
                premium driven web apps
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Sleek Floating Concept Switcher Dock at Bottom */}
      <div className="fixed inset-x-0 bottom-3 sm:bottom-5 z-40 px-3 sm:px-6 flex flex-col items-center gap-2 pointer-events-none">
        <div className="pointer-events-auto max-w-4xl w-full rounded-2xl border border-black/15 bg-black/88 text-white backdrop-blur-md px-3.5 py-2.5 sm:px-5 sm:py-3 shadow-2xl">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="rounded-full bg-gold px-2.5 py-0.5 text-[10px] tracking-[0.16em] uppercase text-black font-normal shrink-0">
                #{active.id} · {active.badge}
              </span>
              <span className="text-xs sm:text-sm font-normal tracking-wide truncate">
                {active.name}
              </span>
            </div>
            <a
              href="/"
              className="text-[10px] tracking-[0.16em] uppercase text-white/60 hover:text-gold shrink-0"
            >
              ← Siteye Dön
            </a>
          </div>
          <p className="text-[11px] sm:text-xs text-white/70 font-light leading-snug mb-2.5">
            {active.note}
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            {HERO_CONCEPTS.map((c) => {
              const isSelected = c.id === selectedId;
              return (
                <button
                  key={c.id}
                  id={`hero-concept-${c.id}`}
                  type="button"
                  onClick={() => setSelectedId(c.id)}
                  className={`cursor-pointer rounded-full px-2.5 sm:px-3 py-1 text-[10px] sm:text-[11px] tracking-[0.1em] transition-colors ${
                    isSelected
                      ? "bg-gold text-black font-normal"
                      : "border border-white/15 text-white/75 hover:border-gold/70 hover:text-white"
                  }`}
                >
                  {c.id}. {c.name}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export default HeroConceptLab;
