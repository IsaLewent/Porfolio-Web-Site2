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

gsap.registerPlugin(ScrollTrigger, SplitText);

const Works = () => {
  const { isLoaded } = useContext(LoadingContext);
  const [isNearViewport, setIsNearViewport] = useState(false);
  const isMobile = useMediaQuery({ maxWidth: "768px" });
  const isDesktopHoverMode = useMediaQuery({
    query: "(min-width: 1024px) and (hover: hover) and (pointer: fine)",
  });

  const text = isMobile
    ? "Projects built with passion for meaningful impact"
    : `Featured projects that have been 
  meticulously crafted with passion 
  to drive results and impact`;

  const sectionRef = useRef(null);
  const listRef = useRef(null);
  const overlaysRef = useRef([]);
  const mouse = useRef({ x: 0, y: 0 });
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

  useGSAP(
    (_, contextSafe) => {
      if (!isNearViewport) return;
      let isCancelled = false;
      const splits = [];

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

      gsap.set(headerBorderRef.current, {
        scaleX: 0,
        transformOrigin: "left center",
      });

      const setupAnimations = contextSafe(() => {
        if (isCancelled || !sectionRef.current) return;

        // 1. Works Bölüm Başlığı: Alt cümle KELİME KELİME, "Works" ana başlığı HARF HARF
        if (subtitleRef.current && mainTitleRef.current) {
          const subSplit = new SplitText(subtitleRef.current, {
            type: "words",
          });
          const mainTitleSplit = new SplitText(mainTitleRef.current, {
            type: "chars",
          });
          splits.push(subSplit, mainTitleSplit);

          gsap.set(subSplit.words, { y: 24, opacity: 0, force3D: true });
          gsap.set(mainTitleSplit.chars, { y: 60, opacity: 0, force3D: true });

          const headerTl = gsap.timeline({
            scrollTrigger: {
              trigger: contextRef.current,
              start: "top 82%",
              once: true,
            },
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
        }

        // 2. Works Açıklama Cümlesi: KELİME KELİME
        if (containerRef.current) {
          const targets =
            containerRef.current.querySelectorAll(".first-message");
          if (targets.length) {
            const msgSplit = new SplitText(targets, {
              type: "lines, words",
              linesClass: "split-line overflow-hidden",
            });
            splits.push(msgSplit);

            gsap.set(msgSplit.words, {
              yPercent: 105,
              opacity: 0,
              force3D: true,
            });

            const tL = gsap.timeline({
              scrollTrigger: {
                trigger: containerRef.current,
                start: "top 82%",
                once: true,
              },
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
          }
        }

        // 3. Proje Kartları (Beğenilen kaydırdıkça tek tek gelen ScrollTrigger.batch korundu):
        // Proje başlıkları (h2) HARF HARF, açıklama cümleleri (varsa) KELİME KELİME!
        const q = gsap.utils.selector(sectionRef);
        const items = q(".project-item");
        const itemDataMap = new Map();

        items.forEach((item) => {
          const line = item.querySelector(".project-divider");
          const titleEl = item.querySelector(".project-title");
          const descEl = item.querySelector(".project-desc");
          const extras = item.querySelectorAll(".project-extra");

          const titleSplit = titleEl
            ? new SplitText(titleEl, { type: "chars" })
            : null;
          const descSplit =
            descEl && getComputedStyle(descEl).display !== "none"
              ? new SplitText(descEl, { type: "words" })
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

          itemDataMap.set(item, {
            line,
            titleSplit,
            descEl,
            descSplit,
            extras,
          });
        });

        ScrollTrigger.batch(items, {
          start: "top 85%",
          once: true,
          onEnter: (batch) => {
            batch.forEach((item, idx) => {
              const data = itemDataMap.get(item);
              if (!data) return;

              const itemTl = gsap.timeline({
                delay: idx * 0.16,
                onComplete: () => {
                  if (data.titleSplit) data.titleSplit.revert();
                  if (data.descSplit) data.descSplit.revert();
                },
              });

              if (data.line) {
                itemTl.to(data.line, {
                  scaleX: 1,
                  duration: 0.6,
                  ease: "expo.out",
                  force3D: true,
                });
              }

              if (data.titleSplit) {
                itemTl.to(
                  data.titleSplit.chars,
                  {
                    y: 0,
                    opacity: 1,
                    duration: 0.5,
                    stagger: 0.018,
                    ease: "back.out(1.4)",
                    force3D: true,
                  },
                  data.line ? "-=0.42" : 0,
                );
              }

              if (data.descSplit) {
                if (data.descEl) {
                  itemTl.set(data.descEl, { opacity: 1 }, "-=0.35");
                }
                itemTl.to(
                  data.descSplit.words,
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

              if (data.extras.length) {
                itemTl.to(
                  data.extras,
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
            });
          },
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
    const previewWidth = previewRef.current?.offsetWidth || 560;
    const halfW = previewWidth * 0.5;
    const margin = 24;
    if (containerWidth <= previewWidth + margin * 2) {
      return containerWidth * 0.5;
    }
    return Math.max(halfW + margin, Math.min(containerWidth - halfW - margin, rawX));
  };

  const handleMouseEnter = (index, e) => {
    if (!isDesktopHoverMode) return;
    soundManager.playButtonHover();
    const wasHidden = currentIndex === null;
    setCurrentIndex(index);

    if (wasHidden && previewRef.current && listRef.current && e) {
      const rect = listRef.current.getBoundingClientRect();
      const x = clampPreviewX(e.clientX - rect.left, rect.width);
      const y = e.clientY - rect.top;
      mouse.current.x = x;
      mouse.current.y = y;
      gsap.set(previewRef.current, { x, y });
    }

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
    mouse.current.x = clampPreviewX(e.clientX - rect.left, rect.width);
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
      >
        {projects.map((project, index) => (
          <div
            onMouseEnter={(e) => handleMouseEnter(index, e)}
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

                <div className="text-[32px] leading-snug flex justify-between items-center gap-3 section-px group-hover:text-white group-hover:pl-16 group-hover:pr-14 duration-500 transition-all overflow-hidden">
                  <h2 className="project-title">{project.name}</h2>
                  <span className="project-extra shrink-0">
                    <Icon
                      icon="jam:arrow-square-up-right-f"
                      className="size-8"
                    />
                  </span>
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
                    <div className="flex items-start justify-between gap-3 overflow-hidden">
                      <h2 className="project-title text-[20px] sm:text-[24px] md:text-[26px] leading-snug font-light break-normal">
                        {project.name}
                      </h2>
                      <span className="project-extra shrink-0 mt-1">
                        <Icon
                          icon="jam:arrow-square-up-right-f"
                          className={`size-6 sm:size-7 transition-transform duration-300 ${
                            project.disabled
                              ? "opacity-35"
                              : "group-active:translate-x-0.5 group-active:-translate-y-0.5"
                          }`}
                        />
                      </span>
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
          </div>
        ))}

        {/* Desktop floating preview image (all 5 pre-decoded WebPs kept hot via opacity layers for 0ms instant hover) */}
        {isDesktopHoverMode && (
          <div
            ref={previewRef}
            className="absolute top-0 left-0 z-30 overflow-hidden lg:w-[560px] xl:w-[720px] aspect-video rounded-2xl border border-black/15 shadow-2xl pointer-events-none block opacity-0 scale-0 bg-black will-change-transform"
          >
            {projects.map((project, idx) => (
              <img
                key={project.id}
                src={project.image}
                alt={project.name}
                loading="eager"
                decoding="sync"
                className={`absolute inset-0 object-cover w-full h-full transition-opacity duration-150 ${
                  currentIndex === idx ? "opacity-100" : "opacity-0"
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
