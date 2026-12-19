import { useEffect, useMemo, useRef } from "react";
import gsap from "gsap";
import soundManager from "../../utils/soundManager";

const LABEL_TEXT = "Skip Intro";

/**
 * Kilitlenen "Skip Intro →" Hover Bileşeni (Örnek 4 — Harf Dalgalı Altın Geçiş):
 * - Durgun:  [ Skip Intro ] [ → ]  (arka plansız, sade editöryal metin)
 * - Hover:   Harfler sağdan sola dalga halinde sağa kayıp altın rengine boyanırken,
 *            sağdaki ok kaybolur ve soldan altın ok kelimelerin yanına oturur ([ → ] [ Skip Intro ]).
 * - Tek bir paused GSAP timeline (tl.play() / tl.reverse()) + unmount anında gsap.context().revert() temizliği.
 */
export const SkipIntroButton = ({
  id,
  disabled = false,
  onClick,
  className = "",
}) => {
  const btnRef = useRef(null);
  const labelRef = useRef(null);
  const charsRef = useRef([]);
  const rightArrowRef = useRef(null);
  const leftArrowRef = useRef(null);
  const tlRef = useRef(null);

  const chars = useMemo(() => LABEL_TEXT.split(""), []);

  useEffect(() => {
    const btn = btnRef.current;
    const label = labelRef.current;
    const rightArrow = rightArrowRef.current;
    const leftArrow = leftArrowRef.current;
    if (!btn || !label || !rightArrow || !leftArrow) return;

    let isCancelled = false;
    let ctx = null;

    const buildTimeline = () => {
      if (
        isCancelled ||
        !btnRef.current ||
        !rightArrowRef.current ||
        !leftArrowRef.current
      ) {
        return;
      }

      if (ctx) {
        ctx.revert();
        ctx = null;
      }

      const gap = 7;
      const arrowW = rightArrowRef.current.offsetWidth || 12;
      const shiftRight = arrowW + gap;
      const charEls = charsRef.current.slice(0, chars.length).filter(Boolean);

      ctx = gsap.context(() => {
        gsap.set(charEls, {
          x: 0,
          color: "rgba(17, 17, 16, 0.58)",
          force3D: true,
        });
        gsap.set(rightArrow, {
          x: 0,
          scale: 1,
          opacity: 1,
          color: "rgba(17, 17, 16, 0.58)",
          force3D: true,
        });
        gsap.set(leftArrow, {
          x: -14,
          scale: 0.9,
          opacity: 0,
          color: "#cfa355",
          force3D: true,
        });

        const tl = gsap.timeline({
          paused: true,
          defaults: { overwrite: "auto" },
        });

        tl.to(
          rightArrow,
          {
            x: -10,
            opacity: 0,
            scale: 0.7,
            duration: 0.22,
            ease: "power2.in",
            force3D: true,
          },
          0,
        )
          .to(
            charEls,
            {
              x: shiftRight,
              color: "#b88933",
              duration: 0.4,
              stagger: { each: 0.016, from: "end" },
              ease: "power3.inOut",
              force3D: true,
            },
            0.02,
          )
          .to(
            leftArrow,
            {
              x: 0,
              scale: 1.05,
              opacity: 1,
              color: "#cfa355",
              duration: 0.36,
              ease: "power3.out",
              force3D: true,
            },
            0.14,
          );

        tlRef.current = tl;
      }, btnRef);
    };

    buildTimeline();
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (!isCancelled) buildTimeline();
      });
    }

    return () => {
      isCancelled = true;
      tlRef.current = null;
      if (ctx) ctx.revert();
    };
  }, [chars.length]);

  const handlePointerEnter = (e) => {
    if (disabled || e.pointerType === "touch") return;
    tlRef.current?.play();
    soundManager.playButtonHover();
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

  return (
    <button
      ref={btnRef}
      id={id}
      type="button"
      disabled={disabled}
      aria-label="Skip Intro"
      onClick={onClick}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      onFocus={handleFocus}
      onBlur={handleBlur}
      className={`relative inline-flex items-center justify-center bg-transparent px-2 py-1.5 text-[10px] sm:text-[11px] tracking-[0.2em] uppercase font-amiamie font-normal select-none cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold/80 rounded-sm disabled:pointer-events-none ${className}`}
      style={{ WebkitTapHighlightColor: "transparent" }}
    >
      <span className="sr-only">Skip Intro</span>

      <span aria-hidden="true" className="relative inline-flex items-center">
        <span
          ref={leftArrowRef}
          className="pointer-events-none absolute left-0 top-1/2 -translate-y-1/2 inline-block leading-none will-change-transform"
        >
          →
        </span>

        <span
          ref={labelRef}
          className="inline-flex items-center whitespace-nowrap leading-none"
        >
          {chars.map((ch, idx) => (
            <span
              key={idx}
              ref={(el) => {
                charsRef.current[idx] = el;
              }}
              className={`inline-block will-change-transform ${
                ch === " " ? "w-[0.42em]" : ""
              }`}
            >
              {ch === " " ? "\u00A0" : ch}
            </span>
          ))}
        </span>

        <span
          ref={rightArrowRef}
          className="ml-[7px] inline-block leading-none will-change-transform"
        >
          →
        </span>
      </span>
    </button>
  );
};

export default SkipIntroButton;
