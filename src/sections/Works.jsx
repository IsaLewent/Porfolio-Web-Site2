import { projects } from "../constants";
import { Icon } from "@iconify/react";
import { useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useMediaQuery } from "react-responsive";

gsap.registerPlugin(ScrollTrigger, SplitText);

const Works = () => {
  const isMobile = useMediaQuery({ maxWidth: "768px" });
  // Only use cursor-floating hover mode on desktop screens that actually have a fine pointer/mouse
  const isDesktopHoverMode = useMediaQuery({
    query: "(min-width: 1024px) and (hover: hover) and (pointer: fine)",
  });

  const text = isMobile
    ? "Projects built with passion for meaningful impact"
    : `Featured projects that have been 
  meticulously crafted with passion 
  to drive results and impact`;

  const sectionRef = useRef(null);
  const overlaysRef = useRef([]);
  const mouse = useRef({ x: 0, y: 0 });
  const moveX = useRef(null);
  const moveY = useRef(null);
  const [currentIndex, setCurrentIndex] = useState(null);
  const previewRef = useRef(null);
  const contextRef = useRef(null);
  const headerRef = useRef(null);
  const containerRef = useRef(null);
  const lines = text.split("\n").filter((line) => line.trim() !== "");

  useGSAP(
    (_, contextSafe) => {
      let isCancelled = false;
      let msgSplit = null;

      if (previewRef.current) {
        gsap.set(previewRef.current, {
          xPercent: -50,
          yPercent: -50,
          force3D: true,
        });

        moveX.current = gsap.quickTo(previewRef.current, "x", {
          duration: 1.5,
          ease: "power3.out",
        });

        moveY.current = gsap.quickTo(previewRef.current, "y", {
          duration: 2,
          ease: "power3.out",
        });
      }

      gsap.from(".project-item", {
        y: 80,
        opacity: 0,
        delay: 0.1,
        stagger: 0.15,
        ease: "back.out",
        force3D: true,
        scrollTrigger: {
          trigger: ".projects-list",
          start: "top 82%",
          once: true,
        },
      });

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: sectionRef.current,
          start: "top 88%",
          once: true,
        },
      });

      tl.from(contextRef.current, {
        x: "100vw",
        duration: 0.85,
        ease: "circ.out",
        force3D: true,
      });

      tl.from(
        headerRef.current,
        {
          duration: 0.85,
          x: 250,
          ease: "power2.out",
          opacity: 0,
          force3D: true,
        },
        "<+0.1",
      );

      const setupSplit = contextSafe(() => {
        if (isCancelled || !containerRef.current) return;
        const targets = containerRef.current.querySelectorAll(".first-message");
        if (!targets.length) return;

        msgSplit = new SplitText(targets, {
          type: "lines, words",
          linesClass: "split-line",
        });

        gsap.set(msgSplit.words, {
          yPercent: 100,
          opacity: 0,
          force3D: true,
        });

        const tL = gsap.timeline({
          scrollTrigger: {
            trigger: containerRef.current,
            start: "top 85%",
            once: true,
          },
          onComplete: () => {
            if (msgSplit) {
              msgSplit.revert();
              msgSplit = null;
            }
          },
        });

        tL.to(msgSplit.words, {
          yPercent: 0,
          delay: 0.2,
          opacity: 1,
          ease: "circ.out",
          duration: 0.6,
          force3D: true,
          stagger: {
            each: 0.04,
            from: "start",
          },
        });
      });

      document.fonts.ready.then(setupSplit);

      return () => {
        isCancelled = true;
        if (msgSplit) msgSplit.revert();
      };
    },
    { scope: sectionRef, dependencies: [isMobile, isDesktopHoverMode] },
  );

  const handleMouseEnter = (index) => {
    if (!isDesktopHoverMode) return;
    setCurrentIndex(index);

    const el = overlaysRef.current[index];
    if (!el) return;

    gsap.killTweensOf(el);
    gsap.fromTo(
      el,
      {
        clipPath: "polygon(0% 100%, 100% 100%, 100% 100%, 0% 100%)",
      },
      {
        clipPath: "polygon(0% 100%, 100% 100%, 100% 0%, 0% 0%)",
        ease: "power2.out",
        duration: 0.15,
      },
    );

    if (previewRef.current) {
      gsap.to(previewRef.current, {
        opacity: 1,
        scale: 1,
        duration: 0.4,
        ease: "power2.out",
        overwrite: "auto",
      });
    }
  };

  const handleMouseLeave = (index) => {
    if (!isDesktopHoverMode) return;
    setCurrentIndex(null);

    const el = overlaysRef.current[index];
    if (!el) return;

    gsap.to(el, {
      clipPath: "polygon(0 100%, 100% 100%, 100% 100%, 0 100%)",
      ease: "power2.out",
      duration: 0.15,
    });

    if (previewRef.current) {
      gsap.to(previewRef.current, {
        opacity: 0,
        scale: 0.95,
        duration: 0.35,
        ease: "power2.out",
        overwrite: "auto",
      });
    }
  };

  const handleMouseMove = (e) => {
    if (!isDesktopHoverMode || !moveX.current || !moveY.current) return;

    const rect = e.currentTarget.getBoundingClientRect();
    mouse.current.x = e.clientX - rect.left;
    mouse.current.y = e.clientY - rect.top;
    moveX.current(mouse.current.x);
    moveY.current(mouse.current.y);
  };

  return (
    <section
      id="Work"
      ref={sectionRef}
      className="flex flex-col min-h-[80vh] pb-12 md:pb-20 lg:pb-24 overflow-x-clip"
    >
      <div>
        <div ref={contextRef} className="will-change-transform">
          <div
            ref={headerRef}
            className="flex flex-col justify-center items-start header-gap header-pt"
          >
            <p className="text-xs md:text-sm font-light tracking-[0.25rem] md:tracking-[0.35rem] uppercase text-balance section-px text-black">
              Logic meets Aesthetics, Seamlessly
            </p>
            <div className="section-px header-mb">
              <h1 className="flex flex-col flex-wrap text-black uppercase banner-text-responsive md:block">
                Works
              </h1>
            </div>
          </div>
          <div className="text-black border-t-2" />
        </div>

        <div className="relative w-full section-px">
          <div className="desc-py text-balance overflow-hidden font-light uppercase value-text-responsive text-start">
            <div
              ref={containerRef}
              className="message-content flex flex-col justify-start items-start"
            >
              {lines.map((line, index) => (
                <span
                  key={index}
                  className="block text-base min-[400px]:text-lg sm:text-xl md:text-2xl leading-relaxed first-message"
                >
                  {line}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div
        className={`projects-list relative flex flex-col ${
          isDesktopHoverMode ? "gap-2" : "gap-0"
        } font-extralight`}
        onMouseMove={handleMouseMove}
      >
        {projects.map((project, index) => (
          <div
            onMouseEnter={() => handleMouseEnter(index)}
            onMouseLeave={() => handleMouseLeave(index)}
            key={project.id}
            className={`project-item relative flex flex-col cursor-pointer group ${
              isDesktopHoverMode ? "py-5" : ""
            }`}
            onClick={() => {
              if (!project.disabled && project.href) {
                window.open(project.href, "_blank", "noopener,noreferrer");
              }
            }}
            style={{
              cursor: project.disabled ? "not-allowed" : "pointer",
            }}
          >
            {isDesktopHoverMode ? (
              <>
                <div
                  ref={(el) => {
                    overlaysRef.current[index] = el;
                  }}
                  className="absolute inset-0 block duration-200 bg-black -z-10 clip-path"
                />

                <div className="text-[32px] leading-snug flex justify-between items-center gap-3 section-px group-hover:text-white group-hover:pl-16 group-hover:pr-14 duration-500 transition-all">
                  <h2>{project.name}</h2>
                  <Icon
                    icon="jam:arrow-square-up-right-f"
                    className="size-8 shrink-0"
                  />
                </div>

                <div className="w-full h-0.5 bg-black/80 my-2" />

                <div className="flex flex-wrap justify-start section-px py-1 gap-x-5 gap-y-1 text-sm leading-relaxed uppercase transition-all duration-500 group-hover:px-16">
                  {project.frameworks.map((framework) => (
                    <p
                      key={framework.id}
                      className="whitespace-nowrap transition-colors duration-500 group-hover:text-white"
                    >
                      {framework.name}
                    </p>
                  ))}
                </div>
              </>
            ) : (
              /* Mobile (<640px) stacked card & Tablet / Touch (>=640px) 2-column editorial split showcase */
              <div className="flex flex-col">
                <div className="w-full h-0.5 bg-black/80" />
                <div className="section-px py-6 md:py-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5 md:gap-8">
                  <div className="flex flex-col justify-between flex-1 min-w-0 gap-3">
                    <div className="flex items-start justify-between gap-3">
                      <h2 className="text-[20px] sm:text-[26px] md:text-[30px] leading-snug font-light">
                        {project.name}
                      </h2>
                      <Icon
                        icon="jam:arrow-square-up-right-f"
                        className={`size-6 sm:size-7 shrink-0 mt-1 transition-transform duration-300 ${
                          project.disabled
                            ? "opacity-35"
                            : "group-active:translate-x-0.5 group-active:-translate-y-0.5"
                        }`}
                      />
                    </div>

                    <p className="hidden sm:line-clamp-3 text-sm md:text-base text-black/70 leading-relaxed font-light">
                      {project.description}
                    </p>

                    <div className="flex flex-wrap justify-start gap-x-4 gap-y-1 text-xs md:text-sm leading-relaxed uppercase text-black/85">
                      {project.frameworks.map((framework) => (
                        <p key={framework.id} className="whitespace-nowrap">
                          {framework.name}
                        </p>
                      ))}
                    </div>
                  </div>

                  {/* Always-visible 16:9 project artwork on Phones (full width) & Tablets (editorial side card) */}
                  <div className="w-full sm:w-[270px] md:w-[340px] lg:w-[400px] shrink-0">
                    <div className="w-full aspect-video overflow-hidden rounded-xl border border-black/15 shadow-sm bg-black/5">
                      <img
                        src={project.image}
                        alt={project.name}
                        loading="lazy"
                        decoding="async"
                        className="object-cover object-top w-full h-full brightness-95 transition-transform duration-500 group-active:scale-[1.02]"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        ))}

        {/* Desktop floating preview image (only mounted on mouse/hover desktops) */}
        {isDesktopHoverMode && (
          <div
            ref={previewRef}
            className="absolute top-0 left-0 z-30 overflow-hidden lg:w-[560px] xl:w-[720px] aspect-video rounded-2xl border border-black/15 shadow-2xl pointer-events-none block opacity-0 scale-0 will-change-transform"
          >
            {projects.map((project, idx) => (
              <img
                key={project.id}
                src={project.image}
                alt={project.name}
                loading="lazy"
                decoding="async"
                className={`object-cover w-full h-full ${
                  currentIndex === idx ? "block" : "hidden"
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

export default Works;
