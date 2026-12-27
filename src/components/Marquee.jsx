import { Icon } from "@iconify/react";
import gsap from "gsap";
import { Observer } from "gsap/Observer";
import { useEffect, useRef } from "react";

gsap.registerPlugin(Observer);

function horizontalLoop(items, config) {
  items = gsap.utils.toArray(items).filter(Boolean);
  if (!items.length) return gsap.timeline();
  config = config || {};
  let tl = gsap.timeline({
      repeat: config.repeat,
      paused: config.paused,
      defaults: { ease: "none", force3D: true },
      onReverseComplete: () =>
        tl.totalTime(tl.rawTime() + tl.duration() * 100),
    }),
    length = items.length,
    startX = items[0].offsetLeft,
    times = [],
    widths = [],
    xPercents = [],
    curIndex = 0,
    pixelsPerSecond = (config.speed || 1) * 100,
    snap =
      config.snap === false ? (v) => v : gsap.utils.snap(config.snap || 1),
    totalWidth,
    curX,
    distanceToStart,
    distanceToLoop,
    item,
    i;

  gsap.set(items, {
    xPercent: (i, el) => {
      let w = (widths[i] = parseFloat(gsap.getProperty(el, "width", "px")) || 1);
      xPercents[i] = snap(
        (parseFloat(gsap.getProperty(el, "x", "px")) / w) * 100 +
          gsap.getProperty(el, "xPercent"),
      );
      return xPercents[i];
    },
  });
  gsap.set(items, { x: 0 });
  totalWidth =
    items[length - 1].offsetLeft +
    (xPercents[length - 1] / 100) * widths[length - 1] -
    startX +
    items[length - 1].offsetWidth *
      gsap.getProperty(items[length - 1], "scaleX") +
    (parseFloat(config.paddingRight) || 0);

  for (i = 0; i < length; i++) {
    item = items[i];
    curX = (xPercents[i] / 100) * widths[i];
    distanceToStart = item.offsetLeft + curX - startX;
    distanceToLoop =
      distanceToStart + widths[i] * gsap.getProperty(item, "scaleX");
    tl.to(
      item,
      {
        xPercent: snap(((curX - distanceToLoop) / widths[i]) * 100),
        duration: distanceToLoop / pixelsPerSecond,
      },
      0,
    )
      .fromTo(
        item,
        {
          xPercent: snap(
            ((curX - distanceToLoop + totalWidth) / widths[i]) * 100,
          ),
        },
        {
          xPercent: xPercents[i],
          duration:
            (curX - distanceToLoop + totalWidth - curX) / pixelsPerSecond,
          immediateRender: false,
        },
        distanceToLoop / pixelsPerSecond,
      )
      .add("label" + i, distanceToStart / pixelsPerSecond);
    times[i] = distanceToStart / pixelsPerSecond;
  }

  function toIndex(index, vars) {
    vars = vars || {};
    Math.abs(index - curIndex) > length / 2 &&
      (index += index > curIndex ? -length : length);
    let newIndex = gsap.utils.wrap(0, length, index),
      time = times[newIndex];
    if (time > tl.time() !== index > curIndex) {
      vars.modifiers = { time: gsap.utils.wrap(0, tl.duration()) };
      time += tl.duration() * (index > curIndex ? 1 : -1);
    }
    curIndex = newIndex;
    vars.overwrite = true;
    return tl.tweenTo(time, vars);
  }

  tl.next = (vars) => toIndex(curIndex + 1, vars);
  tl.previous = (vars) => toIndex(curIndex - 1, vars);
  tl.current = () => curIndex;
  tl.toIndex = (index, vars) => toIndex(index, vars);
  tl.times = times;
  tl.progress(1, true).progress(0, true);
  if (config.reversed) {
    tl.vars.onReverseComplete();
    tl.reverse();
  }
  return tl;
}

const Marquee = ({
  items,
  className = "text-white bg-black",
  icon = "mdi:star-four-points",
  iconClassname = undefined,
  reverse = false,
  ...rest
}) => {
  const containerRef = useRef(null);
  const itemsRef = useRef([]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let isVisible = false;
    let isCancelled = false;
    let resetCall = null;
    let tl = null;
    let obs = null;
    let idleId = null;

    const isCoarsePointer =
      typeof window !== "undefined" &&
      window.matchMedia("(pointer: coarse)").matches;

    // Pre-initialize horizontalLoop in paused state during idle so scrolling near Marquee
    // NEVER triggers synchronous offsetLeft/offsetWidth layout thrash mid-scroll!
    const ensureInitialized = () => {
      if (tl || isCancelled) return;
      tl = horizontalLoop(itemsRef.current, {
        repeat: -1,
        paddingRight: 30,
        reversed: reverse,
        paused: true,
      });

      // Keep wheel-reactive speed boost strictly on desktop fine-pointer devices;
      // on phones/tablets skip per-touch-frame Observer tween churn so touch scroll stays 60fps!
      if (!isCoarsePointer) {
        let lastBurstAt = 0;
        obs = Observer.create({
          type: "wheel",
          passive: true,
          onChangeY(self) {
            if (!isVisible || !tl) return;
            const now = performance.now();
            if (now - lastBurstAt < 75) return;
            lastBurstAt = now;

            let factor = 2.5;
            if ((!reverse && self.deltaY < 0) || (reverse && self.deltaY > 0)) {
              factor *= -1;
            }
            gsap.to(tl, {
              timeScale: factor * 2.5,
              duration: 0.2,
              ease: "none",
              overwrite: true,
            });
            if (resetCall) resetCall.kill();
            resetCall = gsap.delayedCall(0.25, () => {
              if (!isVisible || !tl) return;
              gsap.to(tl, {
                timeScale: factor / 2.5,
                duration: 0.8,
                ease: "none",
                overwrite: true,
              });
            });
          },
        });
      }
    };

    const scheduleWarmup = () => {
      if (isCancelled || tl) return;
      if (typeof window !== "undefined" && "requestIdleCallback" in window) {
        idleId = window.requestIdleCallback(ensureInitialized, { timeout: 1500 });
      } else {
        ensureInitialized();
      }
    };

    const warmTimer = setTimeout(() => {
      document.fonts.ready.then(scheduleWarmup);
    }, 1800);

    const io = new IntersectionObserver(
      ([entry]) => {
        isVisible = entry.isIntersecting;
        if (isVisible) {
          ensureInitialized();
          obs?.enable();
          reverse ? tl?.reverse() : tl?.play();
        } else {
          tl?.pause();
          obs?.disable();
        }
      },
      { rootMargin: "250px 0px" },
    );
    io.observe(el);

    return () => {
      isCancelled = true;
      clearTimeout(warmTimer);
      if (idleId && typeof window !== "undefined" && "cancelIdleCallback" in window) {
        window.cancelIdleCallback(idleId);
      }
      if (resetCall) resetCall.kill();
      obs?.kill();
      io.disconnect();
      tl?.kill();
    };
  }, [items, reverse]);

  return (
    <div
      ref={containerRef}
      {...rest}
      className={`shrink-0 overflow-hidden w-full h-[clamp(3.25rem,11dvh,6rem)] marquee-text-responsive flex items-center font-extralight uppercase whitespace-nowrap ${className}`}
    >
      <div className="flex items-center justify-center">
        {items.map((text, index) => (
          <span
            key={index}
            ref={(el) => (itemsRef.current[index] = el)}
            className="flex items-center px-8 sm:px-12 md:px-16 gap-x-12 sm:gap-x-20 md:gap-x-32 will-change-transform"
          >
            {text}
            <Icon icon={icon} className={iconClassname} />
          </span>
        ))}
      </div>
    </div>
  );
};

export default Marquee;
