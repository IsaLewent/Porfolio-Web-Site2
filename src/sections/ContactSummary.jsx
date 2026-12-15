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

        ScrollTrigger.refresh();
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
      className="relative flex flex-col items-center justify-between h-dvh min-h-[560px] gap-y-6 md:gap-y-10 lg:gap-y-14 py-8 md:py-12 lg:py-16 overflow-hidden"
    >
      <Marquee items={items} reverse={false} />

      <div
        ref={paragraphRef}
        className="overflow-hidden flex flex-col justify-center font-extralight text-center contact-text-responsive section-px"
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
        className="text-black bg-transparent border-y-2"
        iconClassname="stroke-gold stroke-2 text-primary"
      />
    </section>
  );
};

export default ContactSummary;
