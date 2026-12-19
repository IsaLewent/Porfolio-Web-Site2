import { projects } from "../constants";
import { Icon } from "@iconify/react";
import { useContext, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useMediaQuery } from "react-responsive";
import { LoadingContext } from "../components/LoadingContext";
import soundManager from "../utils/soundManager";
import WorksDistortionPreview from "../components/WorksDistortionPreview";
import { computeBroomSweepOrigin } from "../components/worksDistortionPresets";

gsap.registerPlugin(ScrollTrigger, SplitText);

const Works = () => {
  const { isLoaded } = useContext(LoadingContext);
  const [isNearViewport, setIsNearViewport] = useState(false);
  const isMobile = useMediaQuery({ maxWidth: "768px" });
  const isDesktopHoverMode = useMediaQuery({
    query: "(min-width: 1024px) and (hover: hover) and (pointer: fine)",
  });
  const isXlDesktop = useMediaQuery({ minWidth: 1280 });
  const previewCardW = isXlDesktop ? 580 : 500;
  const previewCardH = Math.round((previewCardW * 9) / 16);

  const text = isMobile
    ? "Projects built with passion for meaningful impact"
    : `Featured projects that have been 
  meticulously crafted with passion 
  to drive results and impact`;

  const sectionRef = useRef(null);
  const listRef = useRef(null);
  const overlaysRef = useRef([]);
  const mouse = useRef({ x: 0, y: 0 });
  const lastClientMouseRef = useRef({ x: 0, y: 0 });
  const velocityRef = useRef({ x: 0, y: 0 });
  const sweepOriginRef = useRef(0);
  const previewApiRef = useRef(null);
  const moveX = useRef(null);
  const moveY = useRef(null);
  const [currentIndex, setCurrentIndex] = useState(null);
  const previewRef = useRef(null);
  const contextRef = useRef(null);
  const headerBorderRef = useRef(null);
  const subtitleRef = useRef(null);
  const mainTitleRef = useRef(null);
  const containerRef = useRef(null);
  const lines = text.split("\n").filter((line) => line.trim() !== "");

  // Pre-arm Works SplitText during post-Hero idle (2.85s after Hero wake, or 550px ahead if user scrolls early)
  // so scrolling into Works never hits a synchronous SplitText + ScrollTrigger.refresh freeze on mobile/tablet!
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

    const idleTimer = setTimeout(scheduleIdle, 5400);

    return () => {
      clearTimeout(idleTimer);
      if (idleId && typeof window !== "undefined" && "cancelIdleCallback" in window) {
        window.cancelIdleCallback(idleId);
      }
      if (io) io.disconnect();
    };
  }, [isLoaded, isNearViewport]);

  // Bind smooth cursor tracking on the floating WebGL preview wrapper once desktop hover mode is ready
  useEffect(() => {
    if (!isDesktopHoverMode || !isNearViewport || !previewRef.current) return;
    gsap.set(previewRef.current, {
      xPercent: -50,
      yPercent: -50,
      force3D: true,
    });
    moveX.current = gsap.quickTo(previewRef.current, "x", {
      duration: 0.72,
      ease: "power3.out",
    });
    moveY.current = gsap.quickTo(previewRef.current, "y", {
      duration: 0.82,
      ease: "power3.out",
    });
  }, [isDesktopHoverMode, isNearViewport]);

  useGSAP(
    (_, contextSafe) => {
      if (!isNearViewport) return;
      let isCancelled = false;
      const splits = [];

      gsap.set(headerBorderRef.current, {
        scaleX: 0,
        transformOrigin: "left center",
      });

      const setupAnimations = contextSafe(() => {
        if (isCancelled || !sectionRef.current) return;

        // Helper: create a pin-safe one-shot trigger WITHOUT `once: true` self-destruction
        // so GSAP ScrollTrigger.refresh() never splices `_triggers` mid-loop (fixes `reading 'pin'` crash!).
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

        // 1. Works Bölüm Başlığı: Alt cümle KELİME KELİME, "Works" ana başlığı HARF HARF
        if (subtitleRef.current && mainTitleRef.current) {
          const subSplit = new SplitText(subtitleRef.current, {
            type: "words",
            aria: "none",
          });
          const mainTitleSplit = new SplitText(mainTitleRef.current, {
            type: "chars",
            aria: "none",
          });
          splits.push(subSplit, mainTitleSplit);

          gsap.set(subSplit.words, { y: 24, opacity: 0, force3D: true });
          gsap.set(mainTitleSplit.chars, { y: 60, opacity: 0, force3D: true });

          const headerTl = gsap.timeline({
            paused: true,
            onComplete: () => {
              subSplit.revert();
              mainTitleSplit.revert();
            },
          });

          headerTl
            .to(headerBorderRef.current, {
              scaleX: 1,
              duration: 0.75,
              ease: "expo.out",
              force3D: true,
            })
            .to(
              subSplit.words,
              {
                y: 0,
                opacity: 1,
                duration: 0.5,
                stagger: 0.04,
                ease: "power2.out",
                force3D: true,
              },
              "-=0.55",
            )
            .to(
              mainTitleSplit.chars,
              {
                y: 0,
                opacity: 1,
                duration: 0.6,
                stagger: 0.03,
                ease: "back.out(1.5)",
                force3D: true,
              },
              "-=0.4",
            );

          bindOnceTrigger(contextRef.current, "top 85%", () =>
            headerTl.play(0),
          );
        }

        // 2. Works Açıklama Cümlesi: KELİME KELİME
        if (containerRef.current) {
          const targets =
            containerRef.current.querySelectorAll(".first-message");
          if (targets.length) {
            const msgSplit = new SplitText(targets, {
              type: "lines, words",
              linesClass: "split-line overflow-hidden",
              aria: "none",
            });
            splits.push(msgSplit);

            gsap.set(msgSplit.words, {
              yPercent: 105,
              opacity: 0,
              force3D: true,
            });

            const tL = gsap.timeline({
              paused: true,
              onComplete: () => msgSplit.revert(),
            });

            tL.to(msgSplit.words, {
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

            bindOnceTrigger(containerRef.current, "top 85%", () => tL.play(0));
          }
        }

        // 3. Proje Kartları (Kaydırdıkça tek tek gelen pin-safe ScrollTrigger):
        // Proje başlıkları (h2) HARF HARF, açıklama cümleleri (varsa) KELİME KELİME!
        const q = gsap.utils.selector(sectionRef);
        const items = q(".project-item");

        items.forEach((item) => {
          const line = item.querySelector(".project-divider");
          const titleEl = item.querySelector(".project-title");
          const descEl = item.querySelector(".project-desc");
          const extras = item.querySelectorAll(".project-extra");

          const titleSplit = titleEl
            ? new SplitText(titleEl, { type: "chars", aria: "none" })
            : null;
          const descSplit =
            descEl && getComputedStyle(descEl).display !== "none"
              ? new SplitText(descEl, { type: "words", aria: "none" })
              : null;

          if (titleSplit) splits.push(titleSplit);
          if (descSplit) splits.push(descSplit);

          if (line) {
            gsap.set(line, { scaleX: 0, transformOrigin: "left center" });
          }
          if (titleSplit) {
            gsap.set(titleSplit.chars, { y: 36, opacity: 0, force3D: true });
          }
          if (descSplit && descEl) {
            gsap.set(descEl, { opacity: 0 });
            gsap.set(descSplit.words, { y: 18, opacity: 0, force3D: true });
          }
          if (extras.length) {
            gsap.set(extras, { y: 24, opacity: 0, force3D: true });
          }

          const itemTl = gsap.timeline({
            paused: true,
            onComplete: () => {
              if (titleSplit) titleSplit.revert();
              if (descSplit) descSplit.revert();
            },
          });

          if (line) {
            itemTl.to(line, {
              scaleX: 1,
              duration: 0.6,
              ease: "expo.out",
              force3D: true,
            });
          }

          if (titleSplit) {
            itemTl.to(
              titleSplit.chars,
              {
                y: 0,
                opacity: 1,
                duration: 0.5,
                stagger: 0.018,
                ease: "back.out(1.4)",
                force3D: true,
              },
              line ? "-=0.42" : 0,
            );
          }

          if (descSplit) {
            if (descEl) {
              itemTl.set(descEl, { opacity: 1 }, "-=0.35");
            }
            itemTl.to(
              descSplit.words,
              {
                y: 0,
                opacity: 1,
                duration: 0.45,
                stagger: 0.012,
                ease: "power2.out",
                force3D: true,
              },
              "-=0.35",
            );
          }

          if (extras.length) {
            itemTl.to(
              extras,
              {
                y: 0,
                opacity: 1,
                duration: 0.55,
                stagger: 0.08,
                ease: "power3.out",
                force3D: true,
              },
              "-=0.35",
            );
          }

          bindOnceTrigger(item, "top 88%", () => itemTl.play(0));
        });

        requestAnimationFrame(() => {
          if (!isCancelled) {
            ScrollTrigger.sort();
          }
        });
      });

      document.fonts.ready.then(() => {
        if (isCancelled) return;
        setupAnimations();
      });

      return () => {
        isCancelled = true;
        splits.forEach((s) => s.revert());
      };
    },
    { scope: sectionRef, dependencies: [isNearViewport, isMobile, isDesktopHoverMode] },
  );

  const clampPreviewX = (rawX, containerWidth) => {
    const halfW = previewCardW * 0.5;
    const margin = 28;
    if (containerWidth <= previewCardW + margin * 2) {
      return containerWidth * 0.5;
    }
    return Math.max(halfW + margin, Math.min(containerWidth - halfW - margin, rawX));
  };

  const handleMouseEnter = (index, e) => {
    if (!isDesktopHoverMode) return;
    soundManager.playButtonHover();
    const wasHidden = currentIndex === null;

    if (previewRef.current && listRef.current && e) {
      const rect = listRef.current.getBoundingClientRect();
      const rawX = e.clientX - rect.left;
      const x = clampPreviewX(rawX, rect.width);
      const y = e.clientY - rect.top;
      const normX = (rawX / Math.max(1, rect.width)) * 2 - 1;
      sweepOriginRef.current = computeBroomSweepOrigin(normX);
      lastClientMouseRef.current = { x: e.clientX, y: e.clientY };

      mouse.current.x = x;
      mouse.current.y = y;
      if (wasHidden) {
        gsap.set(previewRef.current, { x, y });
      } else {
        moveX.current?.(x);
        moveY.current?.(y);
      }
    }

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
  };

  const handleMouseLeave = (index) => {
    if (!isDesktopHoverMode) return;

    const el = overlaysRef.current[index];
    if (!el) return;

    gsap.to(el, {
      clipPath: "polygon(0 100%, 100% 100%, 100% 100%, 0 100%)",
      ease: "power2.out",
      duration: 0.15,
    });
  };

  const handleListMouseLeave = () => {
    if (!isDesktopHoverMode) return;
    setCurrentIndex(null);
  };

  const handleMouseMove = (e) => {
    if (!isDesktopHoverMode || !moveX.current || !moveY.current) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const rawX = e.clientX - rect.left;
    const normX = (rawX / Math.max(1, rect.width)) * 2 - 1;
    sweepOriginRef.current = computeBroomSweepOrigin(normX);

    const dx = e.clientX - lastClientMouseRef.current.x;
    const dy = e.clientY - lastClientMouseRef.current.y;
    lastClientMouseRef.current = { x: e.clientX, y: e.clientY };
    if (Math.abs(dx) > 0.2 || Math.abs(dy) > 0.2) {
      velocityRef.current.x = Math.max(-1.2, Math.min(1.2, dx * 0.042));
      velocityRef.current.y = Math.max(-1.2, Math.min(1.2, -dy * 0.042));
      previewApiRef.current?.wake();
    }

    mouse.current.x = clampPreviewX(rawX, rect.width);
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
        <div ref={contextRef}>
          <div className="overflow-hidden">
            <div className="flex flex-col justify-center items-start header-gap header-pt">
              <p
                ref={subtitleRef}
                className="text-xs md:text-sm font-light tracking-[0.25rem] md:tracking-[0.35rem] uppercase text-balance section-px text-black"
              >
                Logic meets Aesthetics, Seamlessly
              </p>
              <div className="section-px header-mb overflow-hidden">
                <h1
                  ref={mainTitleRef}
                  className="block text-black uppercase banner-text-responsive"
                >
                  Works
                </h1>
              </div>
            </div>
          </div>
          <div
            ref={headerBorderRef}
            className="text-black border-t-2 will-change-transform"
          />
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
        ref={listRef}
        className={`projects-list relative flex flex-col ${
          isDesktopHoverMode ? "gap-2" : "gap-0"
        } font-extralight`}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleListMouseLeave}
      >
        {projects.map((project, index) => (
          <article
            onMouseEnter={(e) => handleMouseEnter(index, e)}
            onMouseLeave={() => handleMouseLeave(index)}
            key={project.id}
            className={`project-item relative flex flex-col cursor-pointer group ${
              isDesktopHoverMode ? "py-5" : ""
            }`}
          >
            {isDesktopHoverMode ? (
              <>
                <div
                  ref={(el) => {
                    overlaysRef.current[index] = el;
                  }}
                  className="absolute inset-0 block duration-200 bg-black -z-10 clip-path"
                />

                <div className="text-[32px] leading-snug flex justify-between items-center gap-4 section-px group-hover:text-white group-hover:pl-16 group-hover:pr-14 duration-500 transition-all">
                  <a
                    href={project.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${project.name} — ${project.isRepoOnly ? "View on GitHub" : "Open live project"}`}
                    className="flex-1 min-w-0 focus-visible:outline-none focus-visible:underline after:absolute after:inset-0 after:z-10"
                  >
                    <h2 className="project-title overflow-hidden">{project.name}</h2>
                  </a>
                  <div className="project-extra relative z-20 flex items-center gap-3 shrink-0">
                    {project.github && !project.isRepoOnly && (
                      <a
                        href={project.github}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        onMouseEnter={() => soundManager.playButtonHover()}
                        aria-label={`${project.name} GitHub repository`}
                        className="inline-flex items-center gap-1.5 rounded-full border border-black/25 px-3 py-1 text-xs uppercase tracking-[0.16em] text-black/80 transition-colors duration-300 group-hover:border-white/35 group-hover:text-white/90 hover:!border-gold hover:!text-gold"
                      >
                        <Icon icon="mdi:github" className="size-4" />
                        <span>GitHub</span>
                      </a>
                    )}
                    <span aria-hidden="true">
                      <Icon
                        icon={
                          project.isRepoOnly
                            ? "mdi:github"
                            : "jam:arrow-square-up-right-f"
                        }
                        className="size-8"
                      />
                    </span>
                  </div>
                </div>

                <div className="project-divider w-full h-0.5 bg-black/80 my-2" />

                <div className="project-extra flex flex-wrap justify-start section-px py-1 gap-x-5 gap-y-1 text-sm leading-relaxed uppercase transition-all duration-500 group-hover:px-16">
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
                <div className="project-divider w-full h-0.5 bg-black/80" />
                <div className="section-px py-6 md:py-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5 md:gap-8">
                  <div className="flex flex-col justify-between flex-1 min-w-0 gap-3">
                    <div className="flex items-start justify-between gap-3">
                      <a
                        href={project.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`${project.name} — ${project.isRepoOnly ? "View on GitHub" : "Open live project"}`}
                        className="flex-1 min-w-0 focus-visible:outline-none focus-visible:underline after:absolute after:inset-0 after:z-10"
                      >
                        <h2 className="project-title overflow-hidden text-[20px] sm:text-[24px] md:text-[26px] leading-snug font-light break-normal">
                          {project.name}
                        </h2>
                      </a>
                      <div className="project-extra relative z-20 flex items-center gap-2 shrink-0 mt-0.5">
                        {project.github && !project.isRepoOnly && (
                          <a
                            href={project.github}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            aria-label={`${project.name} GitHub repository`}
                            className="inline-flex items-center gap-1 rounded-full border border-black/25 px-2.5 py-1 text-[11px] uppercase tracking-[0.12em] text-black/80 active:border-gold active:text-gold"
                          >
                            <Icon icon="mdi:github" className="size-3.5" />
                            <span>GitHub</span>
                          </a>
                        )}
                        <span aria-hidden="true">
                          <Icon
                            icon={
                              project.isRepoOnly
                                ? "mdi:github"
                                : "jam:arrow-square-up-right-f"
                            }
                            className="size-6 sm:size-7 transition-transform duration-300 group-active:translate-x-0.5 group-active:-translate-y-0.5"
                          />
                        </span>
                      </div>
                    </div>

                    <p className="project-desc hidden sm:line-clamp-3 max-h-[4.8em] overflow-hidden text-sm md:text-base text-black/70 leading-relaxed font-light">
                      {project.description}
                    </p>

                    <div className="project-extra flex flex-wrap justify-start gap-x-4 gap-y-1 text-xs md:text-sm leading-relaxed uppercase text-black/85">
                      {project.frameworks.map((framework) => (
                        <p key={framework.id} className="whitespace-nowrap">
                          {framework.name}
                        </p>
                      ))}
                    </div>
                  </div>

                  {/* Always-visible 16:9 project artwork on Phones (full width) & Tablets (editorial side card) */}
                  <div className="project-extra w-full sm:w-[270px] md:w-[340px] lg:w-[400px] shrink-0">
                    <div className="w-full aspect-video overflow-hidden rounded-xl border border-black/15 shadow-sm bg-black/5">
                      <img
                        src={project.image}
                        alt={project.name}
                        loading="eager"
                        decoding="sync"
                        className="object-cover object-top w-full h-full brightness-95 transition-transform duration-500 group-active:scale-[1.02]"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </article>
        ))}

        {/* Desktop floating WebGL Genie distortion preview (Preset 3: Sinematik İvmeli Süpürge, 0% GPU when idle!) */}
        {isDesktopHoverMode && isNearViewport && (
          <div
            ref={previewRef}
            className="absolute top-0 left-0 z-30 pointer-events-none will-change-transform"
          >
            <WorksDistortionPreview
              projects={projects}
              activeIndex={currentIndex}
              velocityRef={velocityRef}
              sweepOriginRef={sweepOriginRef}
              apiRef={previewApiRef}
              cardWidth={previewCardW}
              cardHeight={previewCardH}
            />
          </div>
        )}
      </div>
    </section>
  );
};

export default Works;
