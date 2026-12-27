import { useRef } from "react";
import Marquee from "../components/Marquee";
import gsap from "gsap";
import { SplitText } from "gsap/SplitText";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { useMediaQuery } from "react-responsive";

gsap.registerPlugin(ScrollTrigger, SplitText);

const items = [
  "Innovation",
  "Precision",
  "Trust",
  "Creativity",
  "Excellence",
  "Collaboration",
];

const items2 = [
  "Passion",
  "Dedication",
  "Expertise",
  "Quality",
  "Integrity",
  "Vision",
  "Commitment",
];

const ContactSummary = () => {
  const containerRef = useRef(null);
  const paragraphRef = useRef(null);
  const isCompact = useMediaQuery({ maxWidth: 1023 });

  // Eagerly register pinned ScrollTrigger on mount (NOT mid-scroll!) so ScrollSmoother and pinSpacing
  // stay 100% pixel-accurate. On phone/tablet (<1024px), animate words (9 layers vs 58 chars) to eliminate
  // mobile GPU compositing stutter during pinned touch scroll on iPhone 7 & Android Tablets!
  useGSAP(
    (_, contextSafe) => {
      if (!containerRef.current || !paragraphRef.current) return;

      let isCancelled = false;
      let split = null;

      const setup = contextSafe(() => {
        if (isCancelled || !containerRef.current || !paragraphRef.current)
          return;

        split = new SplitText(paragraphRef.current, {
          type: isCompact ? "words" : "words, chars",
        });
        const targets = isCompact ? split.words : split.chars;

        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: containerRef.current,
            start: "top top",
            end: isCompact ? "+=420" : "+=640",
            pin: true,
            pinSpacing: true,
            anticipatePin: 1,
            scrub: isCompact ? 0.45 : 0.65,
            invalidateOnRefresh: true,
          },
        });

        tl.from(targets, {
          y: isCompact ? 42 : 64,
          opacity: 0,
          rotate: isCompact ? 2 : 3.5,
          duration: 0.65,
          stagger: isCompact ? 0.06 : 0.018,
          ease: "power2.out",
          force3D: true,
        }).to({}, { duration: 0.25 });

        requestAnimationFrame(() => {
          if (!isCancelled) {
            ScrollTrigger.sort();
            ScrollTrigger.refresh();
          }
        });
      });

      document.fonts.ready.then(setup);

      return () => {
        isCancelled = true;
        if (split) split.revert();
      };
    },
    {
      dependencies: [isCompact],
      scope: containerRef,
    },
  );

  return (
    <section
      id="contact-summary"
      ref={containerRef}
      className="relative flex flex-col items-center justify-between h-dvh gap-y-3 sm:gap-y-5 lg:gap-y-8 py-4 sm:py-6 lg:py-10 overflow-hidden"
    >
      <Marquee
        items={items}
        reverse={false}
        className="text-white bg-black"
        data-burger-theme="dark"
      />

      <div
        ref={paragraphRef}
        className="shrink-0 flex flex-col justify-center font-extralight text-center section-px py-2 sm:py-3 text-[clamp(1.25rem,min(5.8vw,7.4dvh),5.5rem)] leading-[1.16]"
      >
        <p>
          " Let's build a <br />
          <span className="font-bold italic">memorable</span> &{" "}
          <span className="font-bold italic"> inspiring </span>
          <br />
          <span>web application</span>{" "}
          <span className="text-gold">together "</span>
        </p>
      </div>
      <Marquee
        items={items2}
        reverse={false}
        icon="material-symbols-light:square"
        className="shrink-0 text-black bg-transparent border-y-2"
        iconClassname="stroke-gold stroke-2 text-primary"
      />
    </section>
  );
};

export default ContactSummary;
