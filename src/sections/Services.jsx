import { useContext, useEffect, useRef, useState } from "react";
import { servicesData } from "../constants";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useMediaQuery } from "react-responsive";
import { LoadingContext } from "../components/LoadingContext";

gsap.registerPlugin(ScrollTrigger, SplitText);

const Services = () => {
  const { isLoaded } = useContext(LoadingContext);
  const [isNearViewport, setIsNearViewport] = useState(false);
  const isMobile = useMediaQuery({ maxWidth: "768px" });
  const text = isMobile
    ? "Secure & Performant Full-Stack Web Apps | Smooth UX"
    : `I build secure, high-performance \n full-stack web apps with smooth UX \n to drive growth, not headaches`;

  const sectionRef = useRef(null);
  const servicesRefs = useRef([]);
  const contextRef = useRef(null);
  const headerBorderRef = useRef(null);
  const subtitleRef = useRef(null);
  const mainTitleRef = useRef(null);
  const containerRef = useRef(null);
  const lines = text.split("\n").filter((line) => line.trim() !== "");

  // Pre-arm Services SplitText during post-Hero idle (2.4s after Hero wake, or 500px ahead if user scrolls early)
  // so SplitText NEVER fires right as the user scrolls onto Services on iPhone 7 / Android Tablet!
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
        { rootMargin: "500px 0px" },
      );
      io.observe(sectionRef.current);
    }

    const idleTimer = setTimeout(scheduleIdle, 4700);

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

      gsap.set(headerBorderRef.current, {
        scaleX: 0,
        transformOrigin: "left center",
      });

      const setupAnimations = contextSafe(() => {
        if (isCancelled || !sectionRef.current) return;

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

        // 1. Bölüm Ana Başlığı: Alt cümle kelime kelime, "Service" başlığı HARF HARF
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

          bindOnceTrigger(contextRef.current, "top 82%", () =>
            headerTl.play(0),
          );
        }

        // 2. Bölüm Açıklama Cümlesi: KELİME KELİME
        if (containerRef.current) {
          const msgTargets =
            containerRef.current.querySelectorAll(".first-message");
          if (msgTargets.length) {
            const msgSplit = new SplitText(msgTargets, {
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

            const descTl = gsap.timeline({
              paused: true,
              onComplete: () => msgSplit.revert(),
            });

            descTl.to(msgSplit.words, {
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

            bindOnceTrigger(containerRef.current, "top 82%", () =>
              descTl.play(0),
            );
          }
        }

        // 3. 3 Ana Servis Bölümü: Trigger doğrudan her bölümün kendisine (el) bağlı!
        // Her bölüme gelindiğinde o bölümün içindeki başlıklar HARF HARF, uzun paragraflar KELİME KELİME oynar.
        servicesRefs.current.forEach((el) => {
          if (!el) return;
          const q = gsap.utils.selector(el);

          const border = q(".services-border");
          const titleSplit = new SplitText(q(".services-title"), {
            type: "chars",
            aria: "none",
          });
          const descSplit = new SplitText(q(".services-description"), {
            type: "words",
            aria: "none",
          });
          const numSplits = q(".services-number").map(
            (n) => new SplitText(n, { type: "chars", aria: "none" }),
          );
          const itemTitleSplits = q(".services-number-title").map(
            (t) => new SplitText(t, { type: "chars", aria: "none" }),
          );

          splits.push(
            titleSplit,
            descSplit,
            ...numSplits,
            ...itemTitleSplits,
          );

          gsap.set(border, { scaleX: 0, transformOrigin: "left center" });
          gsap.set(titleSplit.chars, { y: 45, opacity: 0, force3D: true });
          gsap.set(descSplit.words, { y: 20, opacity: 0, force3D: true });
          numSplits.forEach((s) =>
            gsap.set(s.chars, { x: -24, opacity: 0, force3D: true }),
          );
          itemTitleSplits.forEach((s) =>
            gsap.set(s.chars, { y: 24, opacity: 0, force3D: true }),
          );

          const tlServices = gsap.timeline({
            paused: true,
            onComplete: () => {
              titleSplit.revert();
              descSplit.revert();
              numSplits.forEach((s) => s.revert());
              itemTitleSplits.forEach((s) => s.revert());
            },
          });

          // 3.1 Bölüm üst çizgisi
          tlServices
            .to(border, {
              scaleX: 1,
              duration: 0.65,
              ease: "expo.out",
              force3D: true,
            })
            // 3.2 Bölüm Başlığı (HARF HARF)
            .to(
              titleSplit.chars,
              {
                y: 0,
                opacity: 1,
                duration: 0.55,
                stagger: 0.02,
                ease: "back.out(1.5)",
                force3D: true,
              },
              "-=0.4",
            )
            // 3.3 Uzun Açıklama Paragrafı (KELİME KELİME)
            .to(
              descSplit.words,
              {
                y: 0,
                opacity: 1,
                duration: 0.5,
                stagger: 0.012,
                ease: "power2.out",
                force3D: true,
              },
              "-=0.35",
            );

          // 3.4 Alt Başlık Maddeleri (01, 02, 03 — aynı bölüm trigger'ı içinde sırayla HARF HARF)
          itemTitleSplits.forEach((itemSplit, idx) => {
            const numSplit = numSplits[idx];
            const pos = idx === 0 ? "-=0.25" : "-=0.32";

            if (numSplit) {
              tlServices.to(
                numSplit.chars,
                {
                  x: 0,
                  opacity: 1,
                  duration: 0.4,
                  stagger: 0.03,
                  ease: "power3.out",
                  force3D: true,
                },
                pos,
              );
            }

            tlServices.to(
              itemSplit.chars,
              {
                y: 0,
                opacity: 1,
                duration: 0.45,
                stagger: 0.015,
                ease: "power3.out",
                force3D: true,
              },
              "<+0.05",
            );
          });

          bindOnceTrigger(el, "top 78%", () => tlServices.play(0));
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
    { scope: sectionRef, dependencies: [isNearViewport, isMobile] },
  );

  return (
    <section
      id="Services"
      ref={sectionRef}
      data-burger-theme="dark"
      className="min-h-screen bg-black rounded-t-2xl md:rounded-t-4xl z-50 overflow-hidden pb-4 md:pb-8 lg:pb-10"
    >
      <div>
        <div ref={contextRef}>
          <div className="overflow-hidden">
            <div className="flex flex-col justify-center items-start header-gap header-pt">
              <p
                ref={subtitleRef}
                className="text-xs md:text-sm font-light tracking-[0.25rem] md:tracking-[0.35rem] uppercase text-balance section-px text-white"
              >
                Behind the scenes, beyond the screen
              </p>
              <div className="section-px header-mb overflow-hidden">
                <h1
                  ref={mainTitleRef}
                  className="block text-white uppercase banner-text-responsive"
                >
                  Service
                </h1>
              </div>
            </div>
          </div>
          <div
            ref={headerBorderRef}
            className="relative border-t-2 text-white border-white will-change-transform"
          />
        </div>

        <div className="text-white relative w-full section-px">
          <div className="desc-py text-balance flex-wrap overflow-hidden font-light uppercase value-text-responsive text-start">
            <div
              ref={containerRef}
              className="text-base min-[400px]:text-lg sm:text-xl md:text-2xl"
            >
              {lines.map((line, index) => (
                <span
                  key={index}
                  className="block leading-relaxed tracking-wide first-message"
                >
                  {line}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {servicesData.map((service, index) => (
        <div
          ref={(el) => (servicesRefs.current[index] = el)}
          key={service.title}
          id={`serviceSection-${index}`}
          className="text-white bg-black"
        >
          <div className="services-border border-t-2 border-white w-full" />
          <div className="flex items-center justify-between section-px py-8 md:py-10 lg:py-12 gap-4 font-light">
            <div className="flex flex-col gap-4 md:gap-5 lg:gap-6 w-full">
              <h2 className="services-title text-2xl md:text-3xl lg:text-4xl overflow-hidden">
                {service.title}
              </h2>
              <p className="services-description text-sm md:text-lg lg:text-xl leading-relaxed tracking-wider lg:tracking-widest text-white/75 text-pretty">
                {service.description}
              </p>
              <div className="flex flex-col gap-2 md:gap-3 lg:gap-4 text-white/85 pt-1">
                {service.items.map((item, itemIndex) => (
                  <div
                    key={`item-${index}-${itemIndex}`}
                    className="service-item-row overflow-hidden"
                  >
                    <h3 className="flex items-baseline">
                      <span className="services-number mr-5 md:mr-8 lg:mr-12 text-lg md:text-xl lg:text-2xl text-white/40 shrink-0">
                        0{itemIndex + 1}
                      </span>
                      <p className="services-number-title text-lg md:text-xl lg:text-2xl">
                        {item.title}
                      </p>
                    </h3>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      ))}
    </section>
  );
};

export default Services;
