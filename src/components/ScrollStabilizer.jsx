import { useContext, useEffect, useRef } from "react";
import { useGesture } from "@use-gesture/react";
import lethargyPkg from "lethargy";
import gsap from "gsap";
import { LoadingContext } from "./LoadingContext";

const Lethargy = lethargyPkg?.Lethargy || lethargyPkg;

// Desktop wheel stabilization tuning:
// - Normal/gentle mouse & trackpad scrolls pass through 1:1 and feel crisp
// - Extreme free-spin wheel bursts & macOS/Windows trackpad inertia tails are smoothly
//   filtered (Lethargy) and soft-capped (tanh + maxLead) so rapid scrolling NEVER skips
//   multiple sections or blasts through ContactSummary's pinned reveal!
const MAX_WHEEL_STEP_PX = 165;
const MAX_INERTIA_STEP_PX = 58;
const INERTIA_SCALE = 0.24;
const MAX_LEAD_PX = 420;
const WHEEL_DAMP_LAMBDA = 11.5;

// Mobile/Tablet passive flick-brake tuning:
// - Normal finger drags & medium swipes run 100% native browser compositor (60fps, 0 overhead)
// - ONLY extreme ballistic swipes (vy > 2.0 px/ms) are smoothly decelerated so mobile users
//   don't fly straight past 2–3 sections in one flick.
const TOUCH_FLICK_MIN_VELOCITY = 2.0;
const TOUCH_FLICK_MIN_DISTANCE = 45;

const NAV_SCROLL_KEYS = new Set([
  " ",
  "Spacebar",
  "ArrowUp",
  "ArrowDown",
  "PageUp",
  "PageDown",
  "Home",
  "End",
]);

function normalizeWheelDeltaY(event) {
  let dy = event.deltaY || 0;
  if (event.deltaMode === 1) {
    dy *= 32;
  } else if (event.deltaMode === 2) {
    dy *= (window.innerHeight || 800) * 0.85;
  }
  return dy;
}

function softCap(value, limit) {
  if (limit <= 0) return 0;
  return Math.tanh(value / limit) * limit;
}

function getMaxScrollY() {
  const doc = document.documentElement;
  const body = document.body;
  const scrollHeight = Math.max(
    doc ? doc.scrollHeight : 0,
    body ? body.scrollHeight : 0,
  );
  return Math.max(0, scrollHeight - (window.innerHeight || 0));
}

function isInsideOpenNavbar(target) {
  if (!target || typeof target.closest !== "function") return false;
  const nav = target.closest("nav");
  return Boolean(nav && nav.getAttribute("aria-hidden") === "false");
}

const ScrollStabilizer = () => {
  const { isLoaded, introBlocking } = useContext(LoadingContext);
  const isEnabled = isLoaded && !introBlocking;
  const isTouchDevice =
    typeof window !== "undefined" &&
    ("ontouchstart" in window ||
      navigator.maxTouchPoints > 0 ||
      window.matchMedia("(pointer: coarse)").matches);

  const lethargyRef = useRef(null);
  if (!lethargyRef.current) {
    lethargyRef.current = new Lethargy(7, 100, 0.05);
  }

  const rafIdRef = useRef(null);
  const lastFrameRef = useRef(0);
  const isDrivingRef = useRef(false);
  const currentYRef = useRef(0);
  const targetYRef = useRef(0);
  const touchTweenRef = useRef(null);
  const statsRef = useRef({
    wheelEvents: 0,
    inertiaDamped: 0,
    fastCapped: 0,
    touchBrakes: 0,
  });

  const stopWheelDrive = () => {
    isDrivingRef.current = false;
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
  };

  const stopTouchBrake = () => {
    if (touchTweenRef.current) {
      touchTweenRef.current.kill();
      touchTweenRef.current = null;
    }
  };

  const startWheelLoop = () => {
    if (rafIdRef.current !== null) return;
    lastFrameRef.current = performance.now();

    const tick = (now) => {
      const dt = Math.min((now - lastFrameRef.current) / 1000, 0.05);
      lastFrameRef.current = now;

      if (!isDrivingRef.current) {
        rafIdRef.current = null;
        return;
      }

      const maxScroll = getMaxScrollY();
      const clampedTarget = Math.max(0, Math.min(maxScroll, targetYRef.current));
      targetYRef.current = clampedTarget;

      const diff = clampedTarget - currentYRef.current;
      if (Math.abs(diff) < 0.35) {
        currentYRef.current = clampedTarget;
        window.scrollTo(0, clampedTarget);
        isDrivingRef.current = false;
        rafIdRef.current = null;
        return;
      }

      const alpha = 1 - Math.exp(-WHEEL_DAMP_LAMBDA * Math.max(dt, 0.001));
      currentYRef.current += diff * alpha;
      window.scrollTo(0, currentYRef.current);
      rafIdRef.current = requestAnimationFrame(tick);
    };

    rafIdRef.current = requestAnimationFrame(tick);
  };

  // Yield immediately whenever user clicks/drags scrollbar, taps screen, or uses keyboard navigation
  useEffect(() => {
    if (!isEnabled) {
      stopWheelDrive();
      stopTouchBrake();
      return;
    }

    const handleYieldPointer = () => {
      stopWheelDrive();
      stopTouchBrake();
    };

    const handleYieldKey = (e) => {
      if (NAV_SCROLL_KEYS.has(e.key)) {
        stopWheelDrive();
        stopTouchBrake();
      }
    };

    window.addEventListener("pointerdown", handleYieldPointer, { passive: true });
    window.addEventListener("touchstart", handleYieldPointer, { passive: true });
    window.addEventListener("keydown", handleYieldKey, { passive: true });

    // Lightweight diagnostic handle for quick console verification
    window.__scrollStabilizer = {
      active: true,
      getStats: () => ({ ...statsRef.current }),
    };

    return () => {
      stopWheelDrive();
      stopTouchBrake();
      window.removeEventListener("pointerdown", handleYieldPointer);
      window.removeEventListener("touchstart", handleYieldPointer);
      window.removeEventListener("keydown", handleYieldKey);
      if (window.__scrollStabilizer) {
        window.__scrollStabilizer.active = false;
      }
    };
  }, [isEnabled]);

  useGesture(
    {
      onWheel: ({ event }) => {
        if (!isEnabled || !event) return;
        // Preserve browser pinch-zoom (ctrl/meta + wheel) and open Navbar drawer scrolling
        if (event.ctrlKey || event.metaKey || isInsideOpenNavbar(event.target)) {
          stopWheelDrive();
          return;
        }

        const rawDeltaY = normalizeWheelDeltaY(event);
        if (Math.abs(rawDeltaY) < 0.01) return;

        // Yield on pure horizontal trackpad gestures
        if (Math.abs(event.deltaX || 0) > Math.abs(event.deltaY || 0) * 1.4) {
          return;
        }

        event.preventDefault();
        stopTouchBrake();

        const intent = lethargyRef.current.check(event);
        statsRef.current.wheelEvents += 1;

        let step;
        if (intent === false) {
          // Trackpad momentum tail: gently damp instead of letting inertia blast past sections
          statsRef.current.inertiaDamped += 1;
          step = softCap(rawDeltaY * INERTIA_SCALE, MAX_INERTIA_STEP_PX);
        } else {
          if (Math.abs(rawDeltaY) > MAX_WHEEL_STEP_PX * 0.9) {
            statsRef.current.fastCapped += 1;
          }
          step = softCap(rawDeltaY, MAX_WHEEL_STEP_PX);
        }

        const liveY = window.scrollY;
        if (!isDrivingRef.current) {
          currentYRef.current = liveY;
          targetYRef.current = liveY;
          isDrivingRef.current = true;
        }

        const maxScroll = getMaxScrollY();
        const nextTarget = targetYRef.current + step;
        const minAllowed = Math.max(0, currentYRef.current - MAX_LEAD_PX);
        const maxAllowed = Math.min(maxScroll, currentYRef.current + MAX_LEAD_PX);
        targetYRef.current = Math.max(minAllowed, Math.min(maxAllowed, nextTarget));

        startWheelLoop();
      },

      onDrag: ({ first, last, velocity, direction, movement, event }) => {
        if (!isEnabled) return;
        if (first) {
          stopTouchBrake();
          return;
        }
        if (!last) return;
        if (event && isInsideOpenNavbar(event.target)) return;

        // Only engage controlled brake on EXTREME high-velocity touch flicks
        // (normal & medium touch scrolls remain 100% native browser compositor 60fps!)
        const vy = velocity[1] || 0;
        const dy = movement[1] || 0;
        const dirY = direction[1] || 0;

        if (
          vy <= TOUCH_FLICK_MIN_VELOCITY ||
          Math.abs(dy) < TOUCH_FLICK_MIN_DISTANCE ||
          dirY === 0
        ) {
          return;
        }

        statsRef.current.touchBrakes += 1;
        const startY = window.scrollY;
        const maxScroll = getMaxScrollY();
        const maxFlick = Math.min((window.innerHeight || 750) * 1.1, 880);
        const flickDistance = Math.min(
          maxFlick,
          220 + (vy - TOUCH_FLICK_MIN_VELOCITY) * 240,
        );
        // Finger moving UP (dirY < 0) scrolls page DOWN (+scrollY)
        const scrollDir = dirY < 0 ? 1 : -1;
        const destY = Math.max(
          0,
          Math.min(maxScroll, startY + scrollDir * flickDistance),
        );

        if (Math.abs(destY - startY) < 8) return;

        const proxy = { y: startY };
        stopTouchBrake();
        touchTweenRef.current = gsap.to(proxy, {
          y: destY,
          duration: 0.56,
          ease: "power3.out",
          onUpdate: () => {
            window.scrollTo(0, proxy.y);
          },
          onComplete: () => {
            touchTweenRef.current = null;
          },
        });
      },
    },
    {
      target: typeof window !== "undefined" ? window : undefined,
      enabled: isEnabled,
      eventOptions: { passive: true },
      wheel: {
        eventOptions: { passive: false },
      },
      drag: {
        enabled: isEnabled && isTouchDevice,
        axis: "y",
        filterTaps: true,
        pointer: {
          touch: true,
          capture: false,
          keys: false,
        },
        eventOptions: { passive: true },
      },
    },
  );

  return null;
};

export default ScrollStabilizer;
