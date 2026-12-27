import { useGSAP } from "@gsap/react";
import { useContext, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { socials } from "../constants";
import Marquee from "../components/Marquee";
import RollingHoverLink from "../components/RollingHoverLink";
import soundManager from "../utils/soundManager";
import { useMediaQuery } from "react-responsive";
import { LoadingContext } from "../components/LoadingContext";

gsap.registerPlugin(ScrollTrigger, SplitText);

const marqueeItems = [
  "Just imagine, I code",
  "Just imagine, I code",
  "Just imagine, I code",
  "Just imagine, I code",
  "Just imagine, I code",
  "Just imagine, I code",
];

const Contact = () => {
  const { isLoaded } = useContext(LoadingContext);
  const [isNearViewport, setIsNearViewport] = useState(false);
  const sectionRef = useRef(null);
  const contextRef = useRef(null);
  const headerBorderRef = useRef(null);
  const headerRef = useRef(null);
  const containerRef = useRef(null);
  const borderRef = useRef(null);
  const isMobile = useMediaQuery({ maxWidth: "768px" });
  const text = isMobile
    ? `Got a question\n or project idea?\n We'd love to hear from\n you and discuss further!`
    : `Got a question or project idea?\n We'd love to hear from\n you and discuss further!`;

  const lines = text.split("\n").filter((line) => line.trim() !== "");

  // Pre-arm Contact SplitText during post-Hero idle (3.25s after Hero wake, or 550px ahead if user scrolls early)
  // so leaving ContactSummary never triggers a mid-scroll reflow freeze on iPhone 7 / Android Tablet!
  useEffect(() => {
    if (!isLoaded || isNearViewport || !sectionRef.current) return;

    let io = null;
    let idleId = null;
    const triggerReady = () => {
      setIsNearViewport(true);
      if (io) io.disconnect();
    };

    const scheduleIdle = () => {
      if (typeof window !== "undefined" && "requestIdleCallback" in window) {
        idleId = window.requestIdleCallback(triggerReady, { timeout: 1000 });
      } else {
        triggerReady();
      }
    };

    if (typeof IntersectionObserver !== "undefined") {
      io = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) triggerReady();
        },
        { rootMargin: "550px 0px" },
      );
      io.observe(sectionRef.current);
    }

    const idleTimer = setTimeout(scheduleIdle, 6100);

    return () => {
      clearTimeout(idleTimer);
      if (idleId && typeof window !== "undefined" && "cancelIdleCallback" in window) {
        window.cancelIdleCallback(idleId);
      }
      if (io) io.disconnect();
    };
  }, [isLoaded, isNearViewport]);

  useGSAP(
    (_, contextSafe) => {
      if (!isNearViewport) return;
      let isCancelled = false;
      let msgSplit = null;

      // Pin-safe one-shot trigger (avoids `once: true` mid-refresh `_triggers` splice crash in GSAP)
      const bindOnceTrigger = (triggerEl, start, playFn) => {
        let hasPlayed = false;
        const fire = () => {
          if (hasPlayed || isCancelled) return;
          hasPlayed = true;
          playFn();
        };
        ScrollTrigger.create({
          trigger: triggerEl,
          start,
          onEnter: fire,
          onEnterBack: fire,
        });
        if (
          triggerEl &&
          triggerEl.getBoundingClientRect().top <= window.innerHeight * 0.92
        ) {
          fire();
        }
      };

      // 1. Section Header
      gsap.set(headerBorderRef.current, {
        scaleX: 0,
        transformOrigin: "left center",
      });
      gsap.set(headerRef.current, { y: 50, opacity: 0 });

      const tL = gsap.timeline({ paused: true });

      tL.to(headerBorderRef.current, {
        scaleX: 1,
        duration: 0.75,
        ease: "expo.out",
        force3D: true,
      }).to(
        headerRef.current,
        {
          y: 0,
          opacity: 1,
          duration: 0.75,
          ease: "power3.out",
          force3D: true,
        },
        "-=0.55",
      );

      bindOnceTrigger(contextRef.current, "top 82%", () => tL.play(0));

      // 2. Second divider border
      gsap.set(borderRef.current, {
        scaleX: 0,
        transformOrigin: "left center",
      });
      const borderTween = gsap.to(borderRef.current, {
        scaleX: 1,
        duration: 0.85,
        ease: "expo.out",
        force3D: true,
        paused: true,
      });
      bindOnceTrigger(borderRef.current, "top 88%", () => borderTween.play(0));

      // 3. Contact rows (E-mail -> Phone -> Social Media) reveal sequentially as you scroll
      const q = gsap.utils.selector(sectionRef);
      const socialRows = q(".social-link");
      gsap.set(socialRows, { y: 40, opacity: 0, force3D: true });

      socialRows.forEach((row, idx) => {
        bindOnceTrigger(row, "top 90%", () => {
          gsap.to(row, {
            y: 0,
            opacity: 1,
            duration: 0.65,
            delay: idx * 0.08,
            ease: "power3.out",
            force3D: true,
            overwrite: true,
          });
        });
      });

      // 4. Description SplitText
      const setupSplit = contextSafe(() => {
        if (isCancelled || !containerRef.current) return;
        const targets = containerRef.current.querySelectorAll(".first-message");
        if (!targets.length) return;

        msgSplit = new SplitText(targets, {
          type: "lines, words",
          linesClass: "split-line overflow-hidden",
          aria: "none",
        });

        gsap.set(msgSplit.words, {
          yPercent: 105,
          opacity: 0,
          force3D: true,
        });

        const tl = gsap.timeline({
          paused: true,
          onComplete: () => {
            if (msgSplit) {
              msgSplit.revert();
              msgSplit = null;
            }
          },
        });

        tl.to(msgSplit.words, {
          yPercent: 0,
          opacity: 1,
          ease: "power3.out",
          duration: 0.6,
          force3D: true,
          stagger: {
            each: 0.035,
            from: "start",
          },
        });

        bindOnceTrigger(containerRef.current, "top 84%", () => tl.play(0));

        requestAnimationFrame(() => {
          if (!isCancelled) {
            ScrollTrigger.sort();
          }
        });
      });

      document.fonts.ready.then(() => {
        if (isCancelled) return;
        setupSplit();
      });

      return () => {
        isCancelled = true;
        if (msgSplit) msgSplit.revert();
      };
    },
    { scope: sectionRef, dependencies: [isNearViewport, isMobile] },
  );

  return (
    <section
      id="Contact"
      ref={sectionRef}
      data-burger-theme="dark"
      className="flex flex-col bg-black justify-center overflow-hidden"
    >
      <div className="First-Section">
        <div ref={contextRef}>
          <div className="overflow-hidden">
            <div
              ref={headerRef}
              className="flex flex-col justify-center text-center header-gap header-pt text-balance will-change-transform"
            >
              <p className="text-xs md:text-sm font-light tracking-[0.25rem] md:tracking-[0.35rem] uppercase text-balance section-px text-white">
                You Dream It, I Code It
              </p>
              <div className="section-px header-mb">
                <h1 className="flex flex-col flex-wrap text-white uppercase banner-text-responsive md:block">
                  Contact
                </h1>
              </div>
            </div>
          </div>
          <div
            ref={headerBorderRef}
            className="relative border-t-2 text-white will-change-transform"
          />
        </div>

        <div className="text-white text-center">
          <div className="desc-py section-px text-balance flex-wrap overflow-hidden font-light uppercase value-text-responsive text-center">
            <div ref={containerRef} className="message-content">
              {lines.map((line, index) => (
                <span
                  key={index}
                  className="block leading-relaxed tracking-wide first-message text-base min-[400px]:text-lg sm:text-xl md:text-2xl lg:text-[28px]"
                >
                  {line}
                </span>
              ))}
            </div>
          </div>
          <div
            ref={borderRef}
            className="relative border-t-2 text-white w-full will-change-transform"
          />
        </div>
      </div>

      <div className="flex flex-col mt-10 md:mt-14 lg:mt-20 font-light text-white uppercase text-[22px] md:text-[26px] lg:text-[32px] leading-none mb-6 md:mb-8 Second-Section">
        <div className="flex flex-col w-full gap-8 md:gap-10 lg:gap-12 section-px">
          <div className="social-link will-change-transform">
            <h2>E-mail</h2>
            <div className="w-full h-px my-2.5 bg-white/30" />
            <RollingHoverLink
              as="a"
              href="mailto:isalevent1242@gmail.com"
              text="isalevent1242@gmail.com"
              onHoverStart={() => soundManager.playButtonHover()}
              className="text-base min-[400px]:text-lg sm:text-xl tracking-wider sm:tracking-widest lowercase md:text-2xl lg:text-3xl text-white"
            />
          </div>
          <div className="social-link will-change-transform">
            <h2>Phone</h2>
            <div className="w-full h-px my-2.5 bg-white/30" />
            <RollingHoverLink
              as="a"
              href="tel:+905332953823"
              text="+905332953823"
              onHoverStart={() => soundManager.playButtonHover()}
              className="text-lg sm:text-xl lowercase md:text-2xl lg:text-3xl text-white"
            />
          </div>
          <div className="social-link will-change-transform">
            <h2>Social Media</h2>
            <div className="w-full h-px my-2.5 bg-white/30" />
            <div className="flex flex-wrap gap-4 sm:gap-6 md:gap-10">
              {socials.map((social) => (
                <RollingHoverLink
                  as="a"
                  target="_blank"
                  rel="noreferrer"
                  key={social.name}
                  href={social.href}
                  text={social.name}
                  onHoverStart={() => soundManager.playButtonHover()}
                  className="text-sm leading-loose tracking-widest uppercase md:text-base text-white/85"
                />
              ))}
            </div>
          </div>
        </div>
        <Marquee
          items={marqueeItems}
          className="bg-black text-white mt-10 md:mt-14 lg:mt-16"
        />
      </div>
    </section>
  );
};

export default Contact;
