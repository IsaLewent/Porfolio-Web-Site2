import { useRef } from "react";
import { servicesData } from "../constants";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useMediaQuery } from "react-responsive";

gsap.registerPlugin(ScrollTrigger, SplitText);

const Services = () => {
  const isMobile = useMediaQuery({ maxWidth: "768px" });
  const text = isMobile
    ? "Secure & Performant Full-Stack Web | Smooth UX "
    : `I build secure, high performance \n full-stack webs with smoothUX \n to drive growth not headacahes`;

  const sectionRef = useRef(null);
  const servicesRefs = useRef([]);
  const contextRef = useRef(null);
  const headerRef = useRef(null);
  const containerRef = useRef(null);
  const lines = text.split("\n").filter((line) => line.trim() !== "");

  useGSAP(
    (_, contextSafe) => {
      let isCancelled = false;
      const splits = [];

      const tL = gsap.timeline({
        scrollTrigger: {
          trigger: sectionRef.current,
          start: "top 88%",
          once: true,
        },
      });

      tL.from(contextRef.current, {
        x: "100vw",
        duration: 0.85,
        ease: "circ.out",
        force3D: true,
      });

      tL.from(
        headerRef.current,
        {
          duration: 0.85,
          x: "40vw",
          ease: "power3.out",
          opacity: 0,
          force3D: true,
        },
        "<+0.1",
      );

      const setupSplitAnimations = contextSafe(() => {
        if (isCancelled || !containerRef.current) return;

        const msgTargets =
          containerRef.current.querySelectorAll(".first-message");
        if (msgTargets.length) {
          const msgSplit = new SplitText(msgTargets, {
            type: "lines, words",
            linesClass: "split-line",
          });
          splits.push(msgSplit);

          gsap.set(msgSplit.words, {
            yPercent: 100,
            opacity: 0,
            force3D: true,
          });

          const tl = gsap.timeline({
            scrollTrigger: {
              trigger: containerRef.current,
              start: "top 80%",
              once: true,
            },
            onComplete: () => msgSplit.revert(),
          });

          tl.to(msgSplit.words, {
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
        }

        servicesRefs.current.forEach((el) => {
          if (!el) return;

          const q = gsap.utils.selector(el);

          const titleSplit = new SplitText(q(".services-title"), {
            type: "chars",
          });
          const descSplit = new SplitText(q(".services-description"), {
            type: "words",
          });
          const numSplit = new SplitText(q(".services-number"), {
            type: "chars",
          });
          const numTitleSplit = new SplitText(q(".services-number-title"), {
            type: "chars",
          });
          splits.push(titleSplit, descSplit, numSplit, numTitleSplit);

          const border = q(".services-border");

          gsap.set(
            [
              titleSplit.chars,
              descSplit.words,
              numSplit.chars,
              numTitleSplit.chars,
            ],
            {
              opacity: 0,
              force3D: true,
            },
          );

          const tlServices = gsap.timeline({
            scrollTrigger: {
              trigger: el,
              start: "top 75%",
              once: true,
            },
            onComplete: () => {
              titleSplit.revert();
              descSplit.revert();
              numSplit.revert();
              numTitleSplit.revert();
            },
          });

          tlServices
            .fromTo(
              border,
              { clipPath: "polygon(0% 0%, 0% 0%, 0% 100%, 0% 100%)" },
              {
                clipPath: "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)",
                duration: 0.8,
                ease: "power2.inOut",
              },
              "-=0.2",
            )
            .fromTo(
              titleSplit.chars,
              { y: 50, opacity: 0 },
              {
                y: 0,
                opacity: 1,
                duration: 0.6,
                stagger: 0.02,
                ease: "back.out(1.5)",
                force3D: true,
              },
              "-=0.4",
            )
            .fromTo(
              descSplit.words,
              { y: 20, opacity: 0 },
              {
                y: 0,
                opacity: 1,
                duration: 0.5,
                stagger: 0.01,
                ease: "power2.out",
                force3D: true,
              },
              "-=0.4",
            )
            .fromTo(
              numSplit.chars,
              { x: -30, opacity: 0 },
              {
                x: 0,
                opacity: 1,
                duration: 0.5,
                stagger: 0.03,
                ease: "power3.out",
                force3D: true,
              },
              "-=0.4",
            )
            .fromTo(
              numTitleSplit.chars,
              { x: 30, opacity: 0 },
              {
                x: 0,
                opacity: 1,
                duration: 0.5,
                stagger: 0.01,
                ease: "power3.out",
                force3D: true,
              },
              "-=0.4",
            );
        });
      });

      document.fonts.ready.then(setupSplitAnimations);

      return () => {
        isCancelled = true;
        splits.forEach((s) => s.revert());
      };
    },
    { scope: sectionRef, dependencies: [isMobile] },
  );

  return (
    <section
      id="Services"
      ref={sectionRef}
      className="min-h-screen bg-black rounded-t-2xl md:rounded-t-4xl z-50 overflow-hidden pb-4 md:pb-8 lg:pb-10"
    >
      <div>
        <div ref={contextRef} className="will-change-transform">
          <div style={{ clipPath: "polygon(0 0, 100% 0%, 100% 100%, 0% 100%)" }}>
            <div
              ref={headerRef}
              className="flex flex-col justify-center items-start header-gap header-pt"
            >
              <p className="text-xs md:text-sm font-light tracking-[0.25rem] md:tracking-[0.35rem] uppercase text-balance section-px text-white">
                {isMobile
                  ? "behind the scene i beyond the screen"
                  : "Behind the scene , i beyond the screen"}
              </p>
              <div className="section-px header-mb">
                <h1 className="flex flex-col flex-wrap text-white uppercase banner-text-responsive md:block">
                  Service
                </h1>
              </div>
            </div>
          </div>
          <div className="relative border-t-2 text-white border-white" />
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
          <div
            className="services-border border-t-2 border-white w-full"
            style={{ clipPath: "polygon(0% 0%, 0% 0%, 0% 100%, 0% 100%)" }}
          />
          <div className="flex items-center justify-between section-px py-8 md:py-10 lg:py-12 gap-4 font-light">
            <div className="flex flex-col gap-4 md:gap-5 lg:gap-6">
              <h2 className="services-title text-2xl md:text-3xl lg:text-4xl opacity-100">
                {service.title}
              </h2>
              <p className="services-description text-sm md:text-lg lg:text-xl leading-relaxed tracking-wider lg:tracking-widest text-white/75 text-pretty">
                {service.description}
              </p>
              <div className="flex flex-col gap-2 md:gap-3 lg:gap-4 text-white/85 pt-1">
                {service.items.map((item, itemIndex) => (
                  <div key={`item-${index}-${itemIndex}`}>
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
