import { useEffect, useMemo, useRef } from "react";
import gsap from "gsap";

/**
 * ParticlesCircle içi üretim ENTER butonu (Seçilen Varyant 5 — Çapraz Kesim & Dönen Yıldızlar + Belirgin 3D Harf Rotasyonu):
 * - Normal: koyu mat zemin (#080807/85), sıcak kağıt (#e5e5e0) Amiamie harfler, iki yanda ✦ altın yıldızlar
 * - Hover (tl.play()): çapraz sıcak kağıt perdesi, altın çerçeve, ±180° dönen yıldızlar ve belirgin 3D rotateX/rotateZ harf geçişi
 * - Çıkış (tl.reverse()): tek bir paused GSAP timeline geri sarılarak sıfır yeni tween / sıfır GC yüküyle başa döner
 * - Unmount anında gsap.context().revert() tüm animasyon ve inline stilleri bellekten temizler.
 */
export const EnterButton = ({
  label = "ENTER",
  ready = true,
  id = "intro-enter-btn",
  onClick,
  onHoverChange,
  className = "",
}) => {
  const buttonRef = useRef(null);
  const fillRef = useRef(null);
  const leftStarRef = useRef(null);
  const rightStarRef = useRef(null);
  const topCharsRef = useRef([]);
  const bottomCharsRef = useRef([]);
  const tlRef = useRef(null);

  const chars = useMemo(() => label.split(""), [label]);

  useEffect(() => {
    const btn = buttonRef.current;
    const fill = fillRef.current;
    const leftStar = leftStarRef.current;
    const rightStar = rightStarRef.current;
    const topChars = topCharsRef.current.slice(0, chars.length).filter(Boolean);
    const bottomChars = bottomCharsRef.current
      .slice(0, chars.length)
      .filter(Boolean);

    if (!btn || !fill) return;

    const ctx = gsap.context(() => {
      gsap.set(fill, {
        clipPath: "polygon(0% 0%, 0% 0%, -18% 100%, -18% 100%)",
      });
      gsap.set(topChars, {
        yPercent: 0,
        rotateX: 0,
        rotateZ: 0,
        opacity: 1,
        transformOrigin: "50% 0%",
        force3D: true,
      });
      gsap.set(bottomChars, {
        yPercent: 125,
        rotateX: -82,
        rotateZ: 14,
        opacity: 0,
        transformOrigin: "50% 100%",
        force3D: true,
      });
      if (leftStar) gsap.set(leftStar, { rotation: 0, color: "#cfa355", scale: 1 });
      if (rightStar) gsap.set(rightStar, { rotation: 0, color: "#cfa355", scale: 1 });

      const tl = gsap.timeline({
        paused: true,
        defaults: { overwrite: "auto" },
      });

      tl.to(
        fill,
        {
          clipPath: "polygon(0% 0%, 118% 0%, 100% 100%, 0% 100%)",
          duration: 0.56,
          ease: "power3.inOut",
        },
        0,
      )
        .to(
          btn,
          {
            borderColor: "#cfa355",
            boxShadow: "0 0 28px rgba(207, 163, 85, 0.3)",
            duration: 0.44,
            ease: "power2.out",
          },
          0.02,
        )
        .to(
          topChars,
          {
            yPercent: -125,
            rotateX: 82,
            rotateZ: -14,
            opacity: 0,
            duration: 0.44,
            stagger: 0.036,
            ease: "power2.in",
            force3D: true,
          },
          0.02,
        )
        .to(
          bottomChars,
          {
            yPercent: 0,
            rotateX: 0,
            rotateZ: 0,
            opacity: 1,
            duration: 0.5,
            stagger: 0.036,
            ease: "power3.out",
            force3D: true,
          },
          0.08,
        );

      if (leftStar && rightStar) {
        tl.to(
          leftStar,
          {
            rotation: 180,
            color: "#0a0a09",
            scale: 1.2,
            duration: 0.52,
            ease: "power3.inOut",
            force3D: true,
          },
          0.04,
        ).to(
          rightStar,
          {
            rotation: -180,
            color: "#0a0a09",
            scale: 1.2,
            duration: 0.52,
            ease: "power3.inOut",
            force3D: true,
          },
          0.04,
        );
      }

      tlRef.current = tl;
    }, buttonRef);

    return () => {
      tlRef.current = null;
      ctx.revert();
    };
  }, [chars.length]);

  const handlePointerEnter = (e) => {
    if (!ready || e.pointerType === "touch") return;
    tlRef.current?.play();
    if (onHoverChange) onHoverChange(true);
  };

  const handlePointerLeave = () => {
    tlRef.current?.reverse();
    if (onHoverChange) onHoverChange(false);
  };

  const handleFocus = () => {
    if (!ready) return;
    tlRef.current?.play();
    if (onHoverChange) onHoverChange(true);
  };

  const handleBlur = () => {
    tlRef.current?.reverse();
    if (onHoverChange) onHoverChange(false);
  };

  return (
    <button
      ref={buttonRef}
      id={id}
      type="button"
      onClick={onClick}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      onFocus={handleFocus}
      onBlur={handleBlur}
      className={`relative isolate inline-flex items-center justify-center overflow-hidden rounded-full border border-primary/45 bg-[#080807]/85 font-amiamie uppercase select-none cursor-pointer active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/80 focus-visible:ring-offset-2 focus-visible:ring-offset-[#050505] min-h-[40px] sm:min-h-[43px] md:min-h-[46px] min-w-[128px] sm:min-w-[146px] md:min-w-[162px] px-5 sm:px-7 md:px-8 py-2 sm:py-2.5 text-[11px] sm:text-xs md:text-[13px] transition-transform duration-200 will-change-transform ${
        ready ? "pointer-events-auto" : "pointer-events-none"
      } ${className}`}
      style={{ WebkitTapHighlightColor: "transparent" }}
    >
      <span className="sr-only">{label}</span>

      {/* Diagonal warm-paper clip-path fill layer */}
      <span
        ref={fillRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 bg-primary will-change-[clip-path]"
      />

      {/* Foreground optical-centered Amiamie typography + rotating editorial ✦ stars */}
      <span
        aria-hidden="true"
        className="relative z-10 inline-flex items-center justify-center gap-2 sm:gap-2.5"
      >
        <span
          ref={leftStarRef}
          className="inline-block text-[9px] sm:text-[10px] leading-none text-gold shrink-0 will-change-transform"
        >
          ✦
        </span>

        <span
          className="inline-flex items-center justify-center gap-[0.26em] sm:gap-[0.30em]"
          style={{ perspective: "320px" }}
        >
          {chars.map((char, idx) => (
            <span
              key={idx}
              className="relative inline-block overflow-hidden h-[1.45em] leading-[1.45em] px-[0.06em]"
            >
              <span
                ref={(el) => {
                  topCharsRef.current[idx] = el;
                }}
                className="block font-light text-primary will-change-transform"
              >
                {char === " " ? "\u00A0" : char}
              </span>
              <span
                ref={(el) => {
                  bottomCharsRef.current[idx] = el;
                }}
                className="absolute inset-0 flex items-center justify-center font-normal text-[#0a0a09] will-change-transform"
              >
                {char === " " ? "\u00A0" : char}
              </span>
            </span>
          ))}
        </span>

        <span
          ref={rightStarRef}
          className="inline-block text-[9px] sm:text-[10px] leading-none text-gold shrink-0 will-change-transform"
        >
          ✦
        </span>
      </span>
    </button>
  );
};

export default EnterButton;
