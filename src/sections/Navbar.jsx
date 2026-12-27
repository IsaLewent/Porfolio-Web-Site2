import { useContext, useEffect, useRef, useState } from "react";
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
  const linksRef = useRef([]);
  const contactRef = useRef(null);
  const toplineRef = useRef(null);
  const middlelineRef = useRef(null);
  const bottomlineref = useRef(null);
  const tl = useRef(null);
  const iconTl = useRef(null);
  const isOverDarkRef = useRef(false);
  const [isOpen, setIsopen] = useState(false);
  const [showBurger, setShowBurger] = useState(true);
  const [isOverDark, setIsOverDark] = useState(false);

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
      .timeline({ paused: true })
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

    iconTl.current = gsap
      .timeline({ paused: true })
      .to(toplineRef.current, {
        rotate: -45,
        y: 8,
        duration: 0.3,
        ease: "power2.inOut",
      })
      .to(
        middlelineRef.current,
        {
          scaleX: 0,
          opacity: 0,
          duration: 0.2,
          ease: "power2.inOut",
        },
        "<",
      )
      .to(
        bottomlineref.current,
        {
          rotate: 45,
          y: -8,
          duration: 0.3,
          ease: "power2.inOut",
        },
        "<",
      );
  }, []);

  // Background-aware contrast detection: smoothly flips hamburger between
  // Black bg + White 3 lines (over light sections) and White bg + Black 3 lines (over dark sections/marquees).
  // Syncs natively with GSAP ScrollSmoother & pinned ContactSummary with zero idle CPU cost.
  useEffect(() => {
    if (!isLoaded) return;

    const darkEls = Array.from(
      document.querySelectorAll('[data-burger-theme="dark"]'),
    );
    if (!darkEls.length) return;

    const checkContrast = () => {
      const btn = burgerRef.current;
      if (!btn) return;
      const cy = btn.offsetTop + btn.offsetHeight * 0.5;
      const cx = btn.offsetLeft + btn.offsetWidth * 0.5;
      let overDark = false;
      for (let i = 0; i < darkEls.length; i++) {
        const rect = darkEls[i].getBoundingClientRect();
        if (
          rect.top <= cy &&
          rect.bottom >= cy &&
          rect.left <= cx &&
          rect.right >= cx
        ) {
          overDark = true;
          break;
        }
      }
      if (overDark !== isOverDarkRef.current) {
        isOverDarkRef.current = overDark;
        setIsOverDark(overDark);
      }
    };

    const st = ScrollTrigger.create({
      start: 0,
      end: "max",
      onUpdate: checkContrast,
    });

    ScrollTrigger.addEventListener("refresh", checkContrast);
    window.addEventListener("resize", checkContrast, { passive: true });
    checkContrast();

    return () => {
      st.kill();
      ScrollTrigger.removeEventListener("refresh", checkContrast);
      window.removeEventListener("resize", checkContrast);
    };
  }, [isLoaded]);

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
      <div
        ref={burgerRef}
        id="nav-hamburger-btn"
        data-contrast-mode={isOpen || isOverDark ? "light" : "dark"}
        role="button"
        tabIndex={isLoaded ? 0 : -1}
        aria-label={isOpen ? "Close navigation menu" : "Open navigation menu"}
        className={`fixed z-[65] flex flex-col items-center justify-center gap-1.5 w-14 h-14 rounded-full md:w-18 md:h-18 lg:w-20 lg:h-20 top-4 md:top-6 right-5 md:right-10 lg:right-12 shadow-[0_4px_20px_rgba(0,0,0,0.18)] transition-[transform,opacity,background-color] duration-300 ease-out will-change-transform ${
          isOpen || isOverDark ? "bg-white" : "bg-black"
        } ${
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
        <span
          ref={toplineRef}
          className={`h-0.5 w-7 md:w-9 lg:w-10 rounded-full transition-colors duration-300 ease-out ${
            isOpen || isOverDark ? "bg-black" : "bg-white"
          }`}
        />
        <span
          ref={middlelineRef}
          className={`h-0.5 w-7 md:w-9 lg:w-10 rounded-full transition-colors duration-300 ease-out ${
            isOpen || isOverDark ? "bg-black" : "bg-white"
          }`}
        />
        <span
          ref={bottomlineref}
          className={`h-0.5 w-7 md:w-9 lg:w-10 rounded-full transition-colors duration-300 ease-out ${
            isOpen || isOverDark ? "bg-black" : "bg-white"
          }`}
        />
      </div>
    </>
  );
};

export default Navbar;
