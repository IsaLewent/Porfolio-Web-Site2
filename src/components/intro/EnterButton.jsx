import { useCallback, useEffect, useRef } from "react";
import gsap from "gsap";

const HOLD_DURATION_SEC = 1.35;

const TOUCH_SAFE_STYLE = {
  WebkitTapHighlightColor: "transparent",
  WebkitTouchCallout: "none",
  WebkitUserSelect: "none",
  userSelect: "none",
};

/**
 * Üretim "Hold to Enter" Butonu — Çift Kapaklı Teknik Kilit (Responsive + Zero Re-Render 60fps):
 * - Hover (masaüstü): 4 altın köşe nişangahı içeri adım atar (target-lock), kenarlardan ince
 *   kapak parıltısı görünür ve parçacık halkasının %11 ön-daralmasıyla eş zamanlı kilitlenir.
 * - Hold (tüm cihazlar + Space/Enter): sol ve sağ kapaklar altın ışık kenarıyla merkeze doğru
 *   kapanır, köşe nişangahları merkeze kilitlenir, metin pürüzsüz kontrast terslenmesine geçer
 *   ve aynı karede parçacık halkasını + kamerayı portal dalışına hazırlar.
 * - Sıfır React re-render (tüm 60fps güncellemeler doğrudan GSAP/DOM ref'lerine yazılır).
 */
export const EnterButton = ({
  ready = true,
  id = "intro-enter-btn",
  holdDuration = HOLD_DURATION_SEC,
  onClick,
  onHoverChange,
  onHoldProgress,
  className = "",
}) => {
  const buttonRef = useRef(null);
  const frameBorderRef = useRef(null);
  const leftShutterRef = useRef(null);
  const rightShutterRef = useRef(null);
  const leftTextLayerRef = useRef(null);
  const rightTextLayerRef = useRef(null);
  const baseLabelRef = useRef(null);
  const leftLabelRef = useRef(null);
  const rightLabelRef = useRef(null);
  const bracketTLRef = useRef(null);
  const bracketTRRef = useRef(null);
  const bracketBLRef = useRef(null);
  const bracketBRRef = useRef(null);

  const hoverStateRef = useRef({ h: 0 });
  const holdStateRef = useRef({ p: 0 });
  const hoverTweenRef = useRef(null);
  const holdTweenRef = useRef(null);
  const completeTimerRef = useRef(null);
  const isHoldingRef = useRef(false);
  const isCompletedRef = useRef(false);

  const onClickRef = useRef(onClick);
  const onHoverChangeRef = useRef(onHoverChange);
  const onHoldProgressRef = useRef(onHoldProgress);

  useEffect(() => {
    onClickRef.current = onClick;
  }, [onClick]);

  useEffect(() => {
    onHoverChangeRef.current = onHoverChange;
  }, [onHoverChange]);

  useEffect(() => {
    onHoldProgressRef.current = onHoldProgress;
  }, [onHoldProgress]);

  const paintVisuals = useCallback((completed = false) => {
    const h = hoverStateRef.current.h;
    const p = completed ? 1 : holdStateRef.current.p;

    // Two-tier shutter geometry:
    // - Hover adds a refined 4.5% edge preview glint (synced to particle pre-lock)
    // - Hold sweeps symmetrically from edge preview all the way to 50.6% each (seamless center lock)
    const shutterPct = completed ? 50.8 : h * 4.5 * (1 - p) + p * 50.8;
    const rightStartPct = Math.max(0, 100 - shutterPct);
    const shutterVisible = shutterPct > 0.15 ? "1" : "0";
    // Keep crisp gold leading edge while moving, dissolve seam right as shutters seal at center
    const edgeGoldAlpha = completed
      ? 0
      : p > 0.9
        ? Math.max(0, (1 - p) / 0.1)
        : shutterPct > 0.3
          ? 0.95
          : 0;
    const edgeColor = `rgba(207, 163, 85, ${edgeGoldAlpha.toFixed(3)})`;

    if (leftShutterRef.current) {
      leftShutterRef.current.style.width = `${shutterPct.toFixed(2)}%`;
      leftShutterRef.current.style.opacity = shutterVisible;
      leftShutterRef.current.style.borderRightColor = edgeColor;
    }
    if (rightShutterRef.current) {
      rightShutterRef.current.style.width = `${shutterPct.toFixed(2)}%`;
      rightShutterRef.current.style.opacity = shutterVisible;
      rightShutterRef.current.style.borderLeftColor = edgeColor;
    }
    if (leftTextLayerRef.current) {
      leftTextLayerRef.current.style.clipPath = `polygon(0% 0%, ${shutterPct.toFixed(2)}% 0%, ${shutterPct.toFixed(2)}% 100%, 0% 100%)`;
    }
    if (rightTextLayerRef.current) {
      rightTextLayerRef.current.style.clipPath = `polygon(${rightStartPct.toFixed(2)}% 0%, 100% 0%, 100% 100%, ${rightStartPct.toFixed(2)}% 100%)`;
    }

    // 4 gold viewfinder corner brackets: step inward 2.5px on hover, clamp tightly to 7px at full hold
    const insetPx = (h * 2.5 + p * 4.8).toFixed(2);
    if (bracketTLRef.current) {
      bracketTLRef.current.style.top = `${insetPx}px`;
      bracketTLRef.current.style.left = `${insetPx}px`;
    }
    if (bracketTRRef.current) {
      bracketTRRef.current.style.top = `${insetPx}px`;
      bracketTRRef.current.style.right = `${insetPx}px`;
    }
    if (bracketBLRef.current) {
      bracketBLRef.current.style.bottom = `${insetPx}px`;
      bracketBLRef.current.style.left = `${insetPx}px`;
    }
    if (bracketBRRef.current) {
      bracketBRRef.current.style.bottom = `${insetPx}px`;
      bracketBRRef.current.style.right = `${insetPx}px`;
    }

    // Border warmth & outer magnetic glow synchronized with hover + hold charge
    const energy = Math.min(1, h * 0.35 + p * 0.85);
    if (frameBorderRef.current) {
      frameBorderRef.current.style.borderColor =
        energy > 0.02
          ? `rgba(207, 163, 85, ${(0.22 + energy * 0.68).toFixed(3)})`
          : "rgba(229, 229, 224, 0.22)";
    }

    const btn = buttonRef.current;
    if (btn) {
      const scale = completed
        ? 1.04
        : isHoldingRef.current
          ? 0.962 + p * 0.018
          : 1 + h * 0.018;
      btn.style.transform = `scale(${scale.toFixed(4)})`;
      btn.style.boxShadow =
        energy > 0.02
          ? `0 0 ${(14 + energy * 28).toFixed(1)}px rgba(207, 163, 85, ${(0.12 + energy * 0.34).toFixed(3)})`
          : "none";
    }

    const labelText = completed ? "UNLOCKED ✦" : "PRESS & HOLD";
    if (baseLabelRef.current && baseLabelRef.current.textContent !== labelText) {
      baseLabelRef.current.textContent = labelText;
    }
    if (leftLabelRef.current && leftLabelRef.current.textContent !== labelText) {
      leftLabelRef.current.textContent = labelText;
    }
    if (rightLabelRef.current && rightLabelRef.current.textContent !== labelText) {
      rightLabelRef.current.textContent = labelText;
    }

    if (onHoldProgressRef.current) {
      onHoldProgressRef.current(p);
    }
  }, []);

  const stopHoldTween = useCallback(() => {
    if (holdTweenRef.current) {
      holdTweenRef.current.kill();
      holdTweenRef.current = null;
    }
  }, []);

  const stopHoverTween = useCallback(() => {
    if (hoverTweenRef.current) {
      hoverTweenRef.current.kill();
      hoverTweenRef.current = null;
    }
  }, []);

  const animateHover = useCallback(
    (active) => {
      stopHoverTween();
      hoverTweenRef.current = gsap.to(hoverStateRef.current, {
        h: active ? 1 : 0,
        duration: active ? 0.42 : 0.58,
        ease: active ? "power3.out" : "power2.out",
        onUpdate: () => paintVisuals(isCompletedRef.current),
      });
    },
    [paintVisuals, stopHoverTween],
  );

  const startHold = useCallback(() => {
    if (!ready || isCompletedRef.current || isHoldingRef.current) return;
    stopHoldTween();
    isHoldingRef.current = true;

    const remaining = Math.max(
      0.08,
      (1 - holdStateRef.current.p) * holdDuration,
    );

    holdTweenRef.current = gsap.to(holdStateRef.current, {
      p: 1,
      duration: remaining,
      ease: "power1.inOut",
      onUpdate: () => paintVisuals(false),
      onComplete: () => {
        isHoldingRef.current = false;
        isCompletedRef.current = true;
        holdStateRef.current.p = 1;
        paintVisuals(true);
        // Brief 110ms lock beat so the user clearly feels both shutters seal at center
        completeTimerRef.current = setTimeout(() => {
          if (onClickRef.current) onClickRef.current();
        }, 110);
      },
    });
  }, [holdDuration, paintVisuals, ready, stopHoldTween]);

  const cancelHold = useCallback(() => {
    if (!isHoldingRef.current || isCompletedRef.current) return;
    isHoldingRef.current = false;
    stopHoldTween();

    const drainDuration = Math.max(0.2, holdStateRef.current.p * 0.48);
    holdTweenRef.current = gsap.to(holdStateRef.current, {
      p: 0,
      duration: drainDuration,
      ease: "power2.out",
      onUpdate: () => paintVisuals(false),
    });
  }, [paintVisuals, stopHoldTween]);

  useEffect(() => {
    if (!ready) {
      stopHoldTween();
      stopHoverTween();
      isHoldingRef.current = false;
      if (!isCompletedRef.current) {
        hoverStateRef.current.h = 0;
        holdStateRef.current.p = 0;
        paintVisuals(false);
      }
      return;
    }

    isCompletedRef.current = false;
    hoverStateRef.current.h = 0;
    holdStateRef.current.p = 0;
    paintVisuals(false);

    const onWindowRelease = () => cancelHold();
    const onGlobalKeyDown = (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const activeEl = document.activeElement;
      if (
        activeEl &&
        activeEl !== buttonRef.current &&
        activeEl !== document.body &&
        activeEl !== document.documentElement
      ) {
        return;
      }
      e.preventDefault();
      if (!e.repeat) startHold();
    };
    const onGlobalKeyUp = (e) => {
      if (e.key === "Enter" || e.key === " ") {
        cancelHold();
      }
    };

    window.addEventListener("pointerup", onWindowRelease);
    window.addEventListener("pointercancel", onWindowRelease);
    window.addEventListener("blur", onWindowRelease);
    window.addEventListener("keydown", onGlobalKeyDown);
    window.addEventListener("keyup", onGlobalKeyUp);

    return () => {
      window.removeEventListener("pointerup", onWindowRelease);
      window.removeEventListener("pointercancel", onWindowRelease);
      window.removeEventListener("blur", onWindowRelease);
      window.removeEventListener("keydown", onGlobalKeyDown);
      window.removeEventListener("keyup", onGlobalKeyUp);
      stopHoldTween();
      stopHoverTween();
      if (completeTimerRef.current) {
        clearTimeout(completeTimerRef.current);
        completeTimerRef.current = null;
      }
    };
  }, [cancelHold, paintVisuals, ready, startHold, stopHoldTween, stopHoverTween]);

  const handlePointerEnter = (e) => {
    if (!ready || e.pointerType === "touch") return;
    animateHover(true);
    if (onHoverChangeRef.current) onHoverChangeRef.current(true);
  };

  const handlePointerLeave = (e) => {
    if (e.pointerType === "mouse") {
      animateHover(false);
      cancelHold();
      if (onHoverChangeRef.current) onHoverChangeRef.current(false);
    }
  };

  const handlePointerDown = (e) => {
    if (!ready) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    startHold();
  };

  const handleFocus = () => {
    if (!ready) return;
    animateHover(true);
    if (onHoverChangeRef.current) onHoverChangeRef.current(true);
  };

  const handleBlur = () => {
    animateHover(false);
    cancelHold();
    if (onHoverChangeRef.current) onHoverChangeRef.current(false);
  };

  return (
    <button
      ref={buttonRef}
      id={id}
      type="button"
      aria-label="Press and hold to enter portfolio"
      onPointerDown={handlePointerDown}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      onContextMenu={(e) => e.preventDefault()}
      onFocus={handleFocus}
      onBlur={handleBlur}
      style={TOUCH_SAFE_STYLE}
      className={`relative isolate inline-flex items-center justify-center overflow-hidden bg-[#0a0a09]/90 backdrop-blur-[2px] h-[44px] sm:h-[48px] md:h-[52px] lg:h-[56px] min-w-[168px] sm:min-w-[192px] md:min-w-[214px] lg:min-w-[234px] px-5 sm:px-6 md:px-7 lg:px-8 font-amiamie text-[10px] sm:text-[11px] md:text-[11.5px] lg:text-[12px] uppercase tracking-[0.22em] sm:tracking-[0.25em] md:tracking-[0.27em] lg:tracking-[0.28em] cursor-pointer touch-none select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/80 focus-visible:ring-offset-2 focus-visible:ring-offset-[#050505] will-change-transform ${
        ready ? "pointer-events-auto" : "pointer-events-none"
      } ${className}`}
    >
      {/* Crisp hairline frame reacting to hover + hold energy */}
      <span
        ref={frameBorderRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 border border-primary/22"
      />

      {/* Left & Right converging warm-paper shutters with luminous brushed-gold leading edge */}
      <span
        ref={leftShutterRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 bg-primary border-r-2 border-transparent will-change-[width]"
        style={{ width: "0%", opacity: 0 }}
      />
      <span
        ref={rightShutterRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 bg-primary border-l-2 border-transparent will-change-[width]"
        style={{ width: "0%", opacity: 0 }}
      />

      {/* 4 Gold viewfinder corner brackets clamping inward on hover -> hold */}
      <span
        ref={bracketTLRef}
        aria-hidden="true"
        className="pointer-events-none absolute z-30 h-2 w-2 sm:h-2.5 sm:w-2.5 border-l-2 border-t-2 border-gold"
        style={{ top: "0px", left: "0px" }}
      />
      <span
        ref={bracketTRRef}
        aria-hidden="true"
        className="pointer-events-none absolute z-30 h-2 w-2 sm:h-2.5 sm:w-2.5 border-r-2 border-t-2 border-gold"
        style={{ top: "0px", right: "0px" }}
      />
      <span
        ref={bracketBLRef}
        aria-hidden="true"
        className="pointer-events-none absolute z-30 h-2 w-2 sm:h-2.5 sm:w-2.5 border-b-2 border-l-2 border-gold"
        style={{ bottom: "0px", left: "0px" }}
      />
      <span
        ref={bracketBRRef}
        aria-hidden="true"
        className="pointer-events-none absolute z-30 h-2 w-2 sm:h-2.5 sm:w-2.5 border-b-2 border-r-2 border-gold"
        style={{ bottom: "0px", right: "0px" }}
      />

      {/* Base light editorial label */}
      <span
        ref={baseLabelRef}
        className="relative z-10 font-light text-primary pl-[0.22em] sm:pl-[0.25em] md:pl-[0.27em] lg:pl-[0.28em]"
      >
        PRESS &amp; HOLD
      </span>

      {/* Left-shutter clipped obsidian inverted label */}
      <span
        ref={leftTextLayerRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center font-medium text-[#080807]"
        style={{ clipPath: "polygon(0% 0%, 0% 0%, 0% 100%, 0% 100%)" }}
      >
        <span
          ref={leftLabelRef}
          className="pl-[0.22em] sm:pl-[0.25em] md:pl-[0.27em] lg:pl-[0.28em]"
        >
          PRESS &amp; HOLD
        </span>
      </span>

      {/* Right-shutter clipped obsidian inverted label */}
      <span
        ref={rightTextLayerRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center font-medium text-[#080807]"
        style={{ clipPath: "polygon(100% 0%, 100% 0%, 100% 100%, 100% 100%)" }}
      >
        <span
          ref={rightLabelRef}
          className="pl-[0.22em] sm:pl-[0.25em] md:pl-[0.27em] lg:pl-[0.28em]"
        >
          PRESS &amp; HOLD
        </span>
      </span>
    </button>
  );
};

export default EnterButton;
