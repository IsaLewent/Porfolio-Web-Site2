import { useGSAP } from "@gsap/react";
import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { socials } from "../constants";
import Marquee from "../components/Marquee";
import { useMediaQuery } from "react-responsive";

gsap.registerPlugin(ScrollTrigger, SplitText);

const marqueeItems = [
  "Just imagin , I code",
  "Just imagin , I code",
  "Just imagin , I code",
  "Just imagin , I code",
  "Just imagin , I code",
  "Just imagin , I code",
];

const Contact = () => {
  const sectionRef = useRef(null);
  const contextRef = useRef(null);
  const headerRef = useRef(null);
  const containerRef = useRef(null);
  const borderRef = useRef(null);
  const isMobile = useMediaQuery({ maxWidth: "768px" });
  const text = isMobile
    ? `Got a questions,\n how or project Idea ?
  we'd love to hear from 
  you and discuss further!`
    : `Got a questions, how or project Idea ?
  we'd love to hear from 
  you and discuss further!`;

  const lines = text.split("\n").filter((line) => line.trim() !== "");

  useGSAP(
    (_, contextSafe) => {
      let isCancelled = false;
      let msgSplit = null;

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

        gsap.set(msgSplit.words, { yPercent: 100, opacity: 0, force3D: true });

        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: containerRef.current,
            start: "top 80%",
            end: "bottom center",
            once: true,
          },
          onComplete: () => {
            if (msgSplit) {
              msgSplit.revert();
              msgSplit = null;
            }
          },
        });

        tl.to(msgSplit.words, {
          yPercent: 0,
          delay: 0.25,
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

      gsap.from(".social-link", {
        y: 100,
        opacity: 0,
        ease: "back.inOut",
        stagger: 0.2,
        duration: 0.9,
        force3D: true,
        scrollTrigger: {
          trigger: ".social-link",
          start: "top 80%",
          once: true,
        },
      });

      gsap.fromTo(
        borderRef.current,
        {
          opacity: 0,
          clipPath: "polygon(100% 0%, 100% 0%, 100% 100%, 100% 100%)",
        },
        {
          opacity: 1,
          duration: 1,
          delay: 0.1,
          ease: "circ.inOut",
          clipPath: "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)",
          scrollTrigger: {
            trigger: containerRef.current,
            start: "top 80%",
            once: true,
          },
        },
      );

      return () => {
        isCancelled = true;
        if (msgSplit) msgSplit.revert();
      };
    },
    { scope: sectionRef, dependencies: [isMobile] },
  );

  return (
    <section
      id="Contact"
      ref={sectionRef}
      className="flex flex-col bg-black justify-center overflow-hidden"
    >
      <div className="First-Section">
        <div ref={contextRef} className="will-change-transform">
          <div style={{ clipPath: "polygon(0 0, 100% 0%, 100% 100%, 0% 100%)" }}>
            <div
              ref={headerRef}
              className="flex flex-col justify-center text-center header-gap header-pt text-balance"
            >
              <p className="text-xs md:text-sm font-light tracking-[0.25rem] md:tracking-[0.35rem] uppercase text-balance section-px text-white">
                You Dream it , I Code it
              </p>
              <div className="section-px header-mb">
                <h1 className="flex flex-col flex-wrap text-white uppercase banner-text-responsive md:block">
                  Contact
                </h1>
              </div>
            </div>
          </div>
          <div className="relative border-t-2 text-white" />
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
          <div ref={borderRef} className="relative border-t-2 text-white w-full" />
        </div>
      </div>

      <div className="flex flex-col mt-10 md:mt-14 lg:mt-20 font-light text-white uppercase text-[22px] md:text-[26px] lg:text-[32px] leading-none mb-6 md:mb-8 Second-Section">
        <div className="flex flex-col w-full gap-8 md:gap-10 lg:gap-12 section-px">
          <div className="social-link">
            <h2>E-mail</h2>
            <div className="w-full h-px my-2.5 bg-white/30" />
            <p className="text-base min-[400px]:text-lg sm:text-xl tracking-wider sm:tracking-widest lowercase md:text-2xl lg:text-3xl break-all sm:break-normal">
              isalevent1242@gmail.com
            </p>
          </div>
          <div className="social-link">
            <h2>Phone</h2>
            <div className="w-full h-px my-2.5 bg-white/30" />
            <p className="text-lg sm:text-xl lowercase md:text-2xl lg:text-3xl">
              +905332953823
            </p>
          </div>
          <div className="social-link">
            <h2>Social Media</h2>
            <div className="w-full h-px my-2.5 bg-white/30" />
            <div className="flex flex-wrap gap-4 sm:gap-6 md:gap-10">
              {socials.map((social) => (
                <a
                  target="_blank"
                  rel="noreferrer"
                  key={social.name}
                  href={social.href}
                  className="text-sm leading-loose tracking-widest uppercase md:text-base hover:text-white/30 transition-all duration-200"
                >
                  {social.name}
                </a>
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
