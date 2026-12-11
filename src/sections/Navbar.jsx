import { useContext, useEffect, useRef, useState } from "react";
import { socials } from "../constants";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollSmoother } from "gsap/ScrollSmoother";
import { LoadingContext } from "../components/LoadingContext";

const Navbar = () => {
  const { isLoaded } = useContext(LoadingContext);
  const navRef = useRef(null);
  const linksRef = useRef([]);
  const contactRef = useRef(null);
  const toplineRef = useRef(null);
  const bottomlineref = useRef(null);
  const tl = useRef(null);
  const iconTl = useRef(null);
  const [isOpen, setIsopen] = useState(false);
  const [showBurger, setShowBurger] = useState(true);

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
        y: 3.3,
        duration: 0.3,
        ease: "power2.inOut",
      })
      .to(
        bottomlineref.current,
        {
          rotate: 45,
          y: -3.3,
          duration: 0.3,
          ease: "power2.out",
        },
        "<",
      );
  }, []);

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
    return () => window.removeEventListener("scroll", handleScroll);
  }, [isLoaded]);

  const toggleMenu = () => {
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
        className={`fixed inset-0 top-0 left-0 z-[60] flex flex-col justify-between w-full h-dvh section-px bg-black uppercase text-white/80 py-20 sm:py-24 md:py-28 gap-y-8 md:w-3/5 md:left-2/5 lg:w-1/2 lg:left-1/2 overflow-y-auto overflow-x-hidden overscroll-contain will-change-transform ${
          isOpen ? "pointer-events-auto" : "pointer-events-none"
        }`}
      >
        <div className="flex flex-col text-4xl sm:text-5xl gap-y-4 md:text-6xl lg:text-7xl xl:text-8xl">
          {["Home", "Services", "Work", "Contact"].map((section, index) => (
            <div key={section} ref={(el) => (linksRef.current[index] = el)}>
              <button
                type="button"
                onClick={() => handleNavClick(section)}
                className="uppercase text-left transition-colors duration-300 cursor-pointer hover:text-white"
              >
                {section}
              </button>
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
            <p className="text-base sm:text-xl lg:text-2xl lowercase text-white tracking-wider sm:tracking-widest cursor-pointer mt-2 break-all">
              isalevent1242@gmail.com
            </p>
          </div>
          <div className="font-light">
            <p className="tracking-wider text-white/50 text-sm sm:text-base">
              Social Media
            </p>
            <div className="flex flex-wrap gap-x-4 gap-y-2 mt-2">
              {socials.map((social) => (
                <a
                  target="_blank"
                  rel="noreferrer"
                  href={social.href}
                  key={social.name}
                  className="cursor-pointer hover:text-white text-sm sm:text-base lg:text-xl uppercase tracking-widest transition-colors duration-200"
                >
                  {social.name}
                </a>
              ))}
            </div>
          </div>
        </div>
      </nav>
      <div
        role="button"
        tabIndex={isLoaded ? 0 : -1}
        aria-label={isOpen ? "Close navigation menu" : "Open navigation menu"}
        className={`fixed z-[65] flex flex-col items-center justify-center gap-1 w-14 h-14 bg-black rounded-full md:w-18 md:h-18 lg:w-20 lg:h-20 top-4 md:top-6 right-5 md:right-10 lg:right-12 transition-[clip-path] duration-300 ${
          isLoaded ? "cursor-pointer pointer-events-auto" : "pointer-events-none"
        }`}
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
            ? { clipPath: "circle(50% at 50% 50%)" }
            : { clipPath: "circle(0% at 50% 50%)" }
        }
      >
        <span
          ref={toplineRef}
          className="h-0.5 w-10 md:w-12 bg-white rounded-full"
        />
        <span
          ref={bottomlineref}
          className="h-0.5 w-10 md:w-12 bg-white rounded-full"
        />
      </div>
    </>
  );
};

export default Navbar;
