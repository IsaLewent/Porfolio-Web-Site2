import { useEffect, useMemo, useRef } from "react";
import gsap from "gsap";

// Kilitlenen profil: Örnek 5 (circ.inOut · 0.46s harf + 0.18s kademe · %100 harf-çizgi senkronu)
const LOCKED_CONFIG = {
  ease: "circ.inOut",
  charDuration: 0.46,
  staggerTotal: 0.18,
  maxCharDelay: 0.034,
};

/**
 * Navbar ve Contact link/butonları için tek paused GSAP timeline kullanan üretim hover bileşeni:
 * - Arka plan değişimi yoktur; harfler GSAP skewY/skewX perspektifiyle yukarı kayar, alttaki harfler aşağıdan gelir.
 * - Beyaz yuvarlatılmış çubuk hover girişinde soldan sağa uzar (xPercent: -101 -> 0);
 *   hover çıkışında tek timeline üzerinde GSAP reverse() ile harflerle %100 senkron şekilde sağdan sola küçülür.
 * - Sıfır ekstra tween / sıfır GC tahsisi; unmount anında gsap.context().revert() tüm belleği temizler.
 */
const RollingHoverLink = ({
  as = "button",
  text = "",
  disabled = false,
  className = "",
  lineClassName = "",
  onHoverStart,
  onClick,
  href,
  target,
  rel,
  type = "button",
  ...rest
}) => {
  const rootRef = useRef(null);
  const topCharsRef = useRef([]);
  const bottomCharsRef = useRef([]);
  const lineRef = useRef(null);
  const tlRef = useRef(null);

  const chars = useMemo(() => Array.from(text), [text]);

  useEffect(() => {
    const root = rootRef.current;
    const line = lineRef.current;
    const topChars = topCharsRef.current.slice(0, chars.length).filter(Boolean);
    const bottomChars = bottomCharsRef.current
      .slice(0, chars.length)
      .filter(Boolean);

    if (!root || !line || !topChars.length) return;

    const effectiveStagger =
      chars.length > 1
        ? Math.min(
            LOCKED_CONFIG.staggerTotal,
            (chars.length - 1) * LOCKED_CONFIG.maxCharDelay,
          )
        : 0;
    const totalDuration = LOCKED_CONFIG.charDuration + effectiveStagger;

    const ctx = gsap.context(() => {
      gsap.set(topChars, {
        yPercent: 0,
        skewY: 0,
        skewX: 0,
        opacity: 1,
        transformOrigin: "left center",
        force3D: true,
      });

      gsap.set(bottomChars, {
        yPercent: 120,
        skewY: 11,
        skewX: -8,
        opacity: 0.25,
        transformOrigin: "left center",
        force3D: true,
      });

      gsap.set(line, {
        xPercent: -101,
        force3D: true,
      });

      // Tek bir paused GSAP timeline: play() soldan->sağa açar, reverse() sağdan->sola %100 senkron kapatır!
      const tl = gsap.timeline({
        paused: true,
        defaults: { overwrite: "auto" },
      });

      tl.to(
        topChars,
        {
          yPercent: -120,
          skewY: -11,
          skewX: 8,
          opacity: 0.25,
          duration: LOCKED_CONFIG.charDuration,
          ease: LOCKED_CONFIG.ease,
          stagger:
            effectiveStagger > 0
              ? { amount: effectiveStagger, from: "start" }
              : 0,
          force3D: true,
        },
        0,
      )
        .to(
          bottomChars,
          {
            yPercent: 0,
            skewY: 0,
            skewX: 0,
            opacity: 1,
            duration: LOCKED_CONFIG.charDuration,
            ease: LOCKED_CONFIG.ease,
            stagger:
              effectiveStagger > 0
                ? { amount: effectiveStagger, from: "start" }
                : 0,
            force3D: true,
          },
          0,
        )
        .to(
          line,
          {
            xPercent: 0,
            duration: totalDuration,
            ease: LOCKED_CONFIG.ease,
            force3D: true,
          },
          0,
        );

      tlRef.current = tl;
    }, rootRef);

    return () => {
      tlRef.current = null;
      ctx.revert();
    };
  }, [chars.length]);

  // If element becomes disabled (e.g. Navbar closes), cleanly rewind any active hover state
  useEffect(() => {
    if (disabled) {
      tlRef.current?.reverse();
    }
  }, [disabled]);

  const handlePointerEnter = (e) => {
    if (disabled || e.pointerType === "touch") return;
    tlRef.current?.play();
    if (onHoverStart) onHoverStart(e);
  };

  const handlePointerLeave = () => {
    tlRef.current?.reverse();
  };

  const handleFocus = () => {
    if (disabled) return;
    tlRef.current?.play();
  };

  const handleBlur = () => {
    tlRef.current?.reverse();
  };

  const Component = as;
  const elementProps =
    as === "a" ? { href, target, rel, onClick } : { type, onClick };

  return (
    <Component
      ref={rootRef}
      aria-label={text}
      {...elementProps}
      {...rest}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      onFocus={handleFocus}
      onBlur={handleBlur}
      className={`group relative inline-flex flex-col items-start max-w-full cursor-pointer select-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/60 rounded-xs ${className}`}
    >
      <span className="sr-only">{text}</span>

      {/* Dual-slot character elevator with GSAP skew perspective */}
      <span
        aria-hidden="true"
        className="relative inline-flex flex-wrap items-baseline leading-[1.15]"
      >
        {chars.map((char, idx) => (
          <span
            key={idx}
            className="relative inline-block overflow-hidden h-[1.24em] leading-[1.24em] px-[0.08em] -mx-[0.08em]"
          >
            <span
              ref={(el) => {
                topCharsRef.current[idx] = el;
              }}
              className="block will-change-transform"
            >
              {char === " " ? "\u00A0" : char}
            </span>
            <span
              ref={(el) => {
                bottomCharsRef.current[idx] = el;
              }}
              className="absolute inset-0 flex items-center justify-center text-white will-change-transform"
            >
              {char === " " ? "\u00A0" : char}
            </span>
          </span>
        ))}
      </span>

      {/* Rounded white underline bar: grows left->right on play(), shrinks right->left on reverse() */}
      <span
        aria-hidden="true"
        className={`relative block w-full overflow-hidden rounded-full h-[0.065em] min-h-[2px] max-h-[4px] mt-[0.08em] ${lineClassName}`}
      >
        <span
          ref={lineRef}
          className="block w-full h-full bg-white rounded-full will-change-transform"
        />
      </span>
    </Component>
  );
};

export default RollingHoverLink;
