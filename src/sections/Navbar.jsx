import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { socials } from "../constants";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ScrollSmoother } from "gsap/ScrollSmoother";
import { LoadingContext } from "../components/LoadingContext";
import RollingHoverLink from "../components/RollingHoverLink";
import soundManager from "../utils/soundManager";

gsap.registerPlugin(ScrollTrigger);

const Navbar = () => {
  const { isLoaded } = useContext(LoadingContext);
  const navRef = useRef(null);
  const burgerRef = useRef(null);
  const lightOverlayRef = useRef(null);
  const darkBgElsRef = useRef([]);
  const lastClipRef = useRef("");
  const linksRef = useRef([]);
  const contactRef = useRef(null);

  // Dual synchronized line refs (base: white lines on black; overlay: black lines on white)
  const topLineBaseRef = useRef(null);
  const midLineBaseRef = useRef(null);
  const botLineBaseRef = useRef(null);
  const topLineLightRef = useRef(null);
  const midLineLightRef = useRef(null);
  const botLineLightRef = useRef(null);

  const tl = useRef(null);
  const iconTl = useRef(null);
  const [isOpen, setIsopen] = useState(false);
  const [showBurger, setShowBurger] = useState(true);

  /**
   * Pixel-exact background-only 50/50 split via GPU clip-path (0 React re-renders, 0 mix-blend color shift!):
   * - Completely ignores 3D models (gold Planet), headings, and images.
   * - Splits smoothly pixel-by-pixel across dark section boundaries (#Services, #Contact,
   *   ContactSummary black marquee) AND tracks the sliding black <nav> drawer edge in real time.
   */
  const syncBackgroundSplit = useCallback(() => {
    const btn = burgerRef.current;
    const overlay = lightOverlayRef.current;
    if (!btn || !overlay) return;

    // offsetTop/Left/Width/Height stay exact even while the fixed button animates transform: scale(0 <-> 1)
    const btnTop = btn.offsetTop;
    const btnLeft = btn.offsetLeft;
    const btnW = btn.offsetWidth || 1;
    const btnH = btn.offsetHeight || 1;

    // 1. Check horizontal coverage of the sliding black <nav> drawer
    let navLeftPct = 100;
    const navEl = navRef.current;
    if (navEl) {
      const nr = navEl.getBoundingClientRect();
      if (nr.right > btnLeft && nr.left < btnLeft + btnW) {
        navLeftPct = Math.max(
          0,
          Math.min(100, ((nr.left - btnLeft) / btnW) * 100),
        );
      }
    }

    // 2. Check vertical overlap against dark section/marquee backgrounds ONLY
    let secTopPct = 100;
    let secBotPct = 0;
    const darkEls = darkBgElsRef.current;
    for (let i = 0; i < darkEls.length; i++) {
      const r = darkEls[i].getBoundingClientRect();
      if (
        r.bottom > btnTop &&
        r.top < btnTop + btnH &&
        r.right > btnLeft &&
        r.left < btnLeft + btnW
      ) {
        const t = Math.max(0, Math.min(100, ((r.top - btnTop) / btnH) * 100));
        const b = Math.max(
          0,
          Math.min(100, ((r.bottom - btnTop) / btnH) * 100),
        );
        if (t < secTopPct) secTopPct = t;
        if (b > secBotPct) secBotPct = b;
      }
    }

    const hasSec = secBotPct > secTopPct + 0.05;
    const hasNav = navLeftPct < 99.95;

    let nextClip;
    if (!hasSec && !hasNav) {
      // Pure light background -> 100% black circle + 3 white lines
      nextClip = "inset(100% 0% 0% 0%)";
    } else if (navLeftPct <= 0.05 || (secTopPct <= 0.05 && secBotPct >= 99.95)) {
      // Pure dark background or open menu -> 100% white circle + 3 black lines
      nextClip = "inset(0% 0% 0% 0%)";
    } else if (!hasNav) {
      // Exact horizontal split along dark/light section boundary (e.g. 50/50 split!)
      const bottomInset = Math.max(0, 100 - secBotPct);
      nextClip = `inset(${secTopPct.toFixed(2)}% 0% ${bottomInset.toFixed(2)}% 0%)`;
    } else if (!hasSec) {
      // Exact vertical split following the sliding black <nav> drawer edge
      nextClip = `inset(0% 0% 0% ${navLeftPct.toFixed(2)}%)`;
    } else if (secBotPct >= 99.5) {
      // Menu sliding while parked over a bottom-half dark section boundary (exact L-union)
      const x = navLeftPct.toFixed(2);
      const y = secTopPct.toFixed(2);
      nextClip = `polygon(${x}% 0%, 100% 0%, 100% 100%, 0% 100%, 0% ${y}%, ${x}% ${y}%)`;
    } else {
      // Menu sliding while parked over a top-half dark section boundary (exact inverted-L union)
      const x = navLeftPct.toFixed(2);
      const y = secBotPct.toFixed(2);
      nextClip = `polygon(0% 0%, 100% 0%, 100% 100%, ${x}% 100%, ${x}% ${y}%, 0% ${y}%)`;
    }

    if (nextClip !== lastClipRef.current) {
      lastClipRef.current = nextClip;
      overlay.style.clipPath = nextClip;
    }
  }, []);

  useGSAP(() => {
    gsap.set(navRef.current, {
      xPercent: 100,
      force3D: true,
    });
    gsap.set(linksRef.current, {
      opacity: 0,
      xPercent: 32,
      force3D: true,
    });

    gsap.set(contactRef.current, {
      opacity: 0,
      xPercent: -24,
      force3D: true,
    });

    tl.current = gsap
      .timeline({
        paused: true,
        onUpdate: syncBackgroundSplit,
        onComplete: syncBackgroundSplit,
        onReverseComplete: syncBackgroundSplit,
      })
      .to(navRef.current, {
        xPercent: 0,
        duration: 0.75,
        ease: "power3.out",
      })
      .to(
        linksRef.current,
        {
          opacity: 1,
          xPercent: 0,
          duration: 0.45,
          stagger: 0.08,
          ease: "power2.out",
        },
        "<+0.1",
      )
      .to(
        contactRef.current,
        {
          opacity: 1,
          xPercent: 0,
          duration: 0.45,
          ease: "power2.out",
        },
        "<+0.15",
      );

    const topLines = [topLineBaseRef.current, topLineLightRef.current].filter(
      Boolean,
    );
    const midLines = [midLineBaseRef.current, midLineLightRef.current].filter(
      Boolean,
    );
    const botLines = [botLineBaseRef.current, botLineLightRef.current].filter(
      Boolean,
    );

    iconTl.current = gsap
      .timeline({ paused: true })
      .to(topLines, {
        rotate: -45,
        y: 8,
        duration: 0.3,
        ease: "power2.inOut",
      })
      .to(
        midLines,
        {
          scaleX: 0,
          opacity: 0,
          duration: 0.2,
          ease: "power2.inOut",
        },
        "<",
      )
      .to(
        botLines,
        {
          rotate: 45,
          y: -8,
          duration: 0.3,
          ease: "power2.inOut",
        },
        "<",
      );
  }, [syncBackgroundSplit]);

  // Bind ScrollTrigger (syncs seamlessly with Desktop ScrollSmoother + pinned ContactSummary + Mobile native scroll)
  useEffect(() => {
    if (!isLoaded) return;

    darkBgElsRef.current = Array.from(
      document.querySelectorAll('[data-burger-bg="dark"]'),
    );

    const st = ScrollTrigger.create({
      start: 0,
      end: "max",
      onUpdate: syncBackgroundSplit,
    });

    ScrollTrigger.addEventListener("refresh", syncBackgroundSplit);
    window.addEventListener("resize", syncBackgroundSplit, { passive: true });
    syncBackgroundSplit();

    return () => {
      st.kill();
      ScrollTrigger.removeEventListener("refresh", syncBackgroundSplit);
      window.removeEventListener("resize", syncBackgroundSplit);
    };
  }, [isLoaded, syncBackgroundSplit]);

  useEffect(() => {
    if (!isLoaded) return;

    setShowBurger(true);
    let lastScrollY = window.scrollY;
    let ticking = false;

    const handleScroll = () => {
      if (ticking) return;
      ticking = true;

      requestAnimationFrame(() => {
        const currentScrollY = window.scrollY;
        const delta = currentScrollY - lastScrollY;
        // Ignore tiny mobile touch jitter (<6px) so the hamburger never flickers or disappears
        if (currentScrollY < 16) {
          setShowBurger(true);
        } else if (delta > 6) {
          setShowBurger(false);
        } else if (delta < -6) {
          setShowBurger(true);
        }
        lastScrollY = currentScrollY;
        ticking = false;
      });
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, [isLoaded]);

  const toggleMenu = () => {
    soundManager.unlock();
    if (isOpen) {
      tl.current?.reverse();
      iconTl.current?.reverse();
    } else {
      tl.current?.play();
      iconTl.current?.play();
    }
    setIsopen((prev) => !prev);
  };

  const handleNavClick = (section) => {
    if (isOpen) {
      tl.current?.reverse();
      iconTl.current?.reverse();
      setIsopen(false);
    }

    const smoother = ScrollSmoother.get();
    if (smoother) {
      smoother.scrollTo(`#${section}`, true, "top top");
    } else {
      const target = document.getElementById(section);
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
  };

  return (
    <>
      <nav
        ref={navRef}
        aria-hidden={!isOpen}
        className={`fixed inset-0 top-0 left-0 z-[60] flex flex-col justify-between w-full h-dvh section-px bg-black uppercase text-white/80 py-14 sm:py-16 md:py-20 gap-y-6 md:w-3/5 md:left-2/5 lg:w-1/2 lg:left-1/2 overflow-y-auto overflow-x-hidden overscroll-contain will-change-transform ${
          isOpen ? "pointer-events-auto" : "pointer-events-none"
        }`}
      >
        <div className="flex flex-col text-4xl sm:text-5xl gap-y-3 md:text-5xl lg:text-6xl xl:text-7xl">
          {["Home", "Services", "Work", "Contact"].map((section, index) => (
            <div key={section} ref={(el) => (linksRef.current[index] = el)}>
              <RollingHoverLink
                as="button"
                text={section}
                disabled={!isOpen}
                onHoverStart={() => soundManager.playButtonHover()}
                onClick={() => handleNavClick(section)}
                className="uppercase text-left"
              />
            </div>
          ))}
        </div>
        <div
          ref={contactRef}
          className="flex flex-col flex-wrap justify-between gap-6 xl:flex-row"
        >
          <div className="font-light min-w-0">
            <p className="tracking-wider text-white/50 text-sm sm:text-base">
              E-mail
            </p>
            <div className="mt-2">
              <RollingHoverLink
                as="a"
                href="mailto:isalevent1242@gmail.com"
                text="isalevent1242@gmail.com"
                disabled={!isOpen}
                onHoverStart={() => soundManager.playButtonHover()}
                className="text-base sm:text-xl lg:text-2xl lowercase text-white tracking-wider sm:tracking-widest"
              />
            </div>
          </div>
          <div className="font-light">
            <p className="tracking-wider text-white/50 text-sm sm:text-base">
              Social Media
            </p>
            <div className="flex flex-wrap gap-x-4 gap-y-2 mt-2">
              {socials.map((social) => (
                <RollingHoverLink
                  as="a"
                  target="_blank"
                  rel="noreferrer"
                  href={social.href}
                  key={social.name}
                  text={social.name}
                  disabled={!isOpen}
                  onHoverStart={() => soundManager.playButtonHover()}
                  className="text-sm sm:text-base lg:text-xl uppercase tracking-widest"
                />
              ))}
            </div>
          </div>
        </div>
      </nav>

      {/* Dual-layer GPU clip-path hamburger:
          - Base layer (light section bg): solid black circle + 3 white lines (immune to 3D models & text!)
          - Clipped overlay (dark section bg / sliding menu): solid white circle + 3 black lines,
            splitting pixel-perfectly 50/50 at section boundaries with 0 color distortion. */}
      <div
        ref={burgerRef}
        id="nav-hamburger-btn"
        role="button"
        tabIndex={isLoaded ? 0 : -1}
        aria-label={isOpen ? "Close navigation menu" : "Open navigation menu"}
        className={`fixed z-[65] overflow-hidden w-14 h-14 rounded-full md:w-18 md:h-18 lg:w-20 lg:h-20 top-4 md:top-6 right-5 md:right-10 lg:right-12 shadow-[0_4px_20px_rgba(0,0,0,0.16)] transition-[transform,opacity] duration-300 ease-out will-change-transform ${
          isLoaded ? "cursor-pointer pointer-events-auto" : "pointer-events-none"
        }`}
        onPointerEnter={(e) => {
          if (isLoaded && e.pointerType !== "touch") {
            soundManager.playButtonHover();
          }
        }}
        onClick={isLoaded ? toggleMenu : undefined}
        onKeyDown={
          isLoaded
            ? (e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  toggleMenu();
                }
              }
            : undefined
        }
        style={
          isLoaded && (showBurger || isOpen)
            ? { transform: "scale(1)", opacity: 1 }
            : { transform: "scale(0)", opacity: 0 }
        }
      >
        {/* Base Layer: Over Light Section Backgrounds -> Black Circle + 3 White Lines */}
        <div
          aria-hidden="true"
          className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 rounded-full bg-black"
        >
          <span
            ref={topLineBaseRef}
            className="h-0.5 w-7 md:w-9 lg:w-10 rounded-full bg-white"
          />
          <span
            ref={midLineBaseRef}
            className="h-0.5 w-7 md:w-9 lg:w-10 rounded-full bg-white"
          />
          <span
            ref={botLineBaseRef}
            className="h-0.5 w-7 md:w-9 lg:w-10 rounded-full bg-white"
          />
        </div>

        {/* Clipped Overlay Layer: Over Dark Section Backgrounds & Sliding Menu -> White Circle + 3 Black Lines */}
        <div
          ref={lightOverlayRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1.5 rounded-full bg-white will-change-[clip-path]"
          style={{ clipPath: "inset(100% 0% 0% 0%)" }}
        >
          <span
            ref={topLineLightRef}
            className="h-0.5 w-7 md:w-9 lg:w-10 rounded-full bg-black"
          />
          <span
            ref={midLineLightRef}
            className="h-0.5 w-7 md:w-9 lg:w-10 rounded-full bg-black"
          />
          <span
            ref={botLineLightRef}
            className="h-0.5 w-7 md:w-9 lg:w-10 rounded-full bg-black"
          />
        </div>
      </div>
    </>
  );
};

export default Navbar;
