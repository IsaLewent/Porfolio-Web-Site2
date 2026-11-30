import { useRef } from "react";
import Marquee from "../components/Marquee";
import gsap from "gsap";
import { SplitText } from "gsap/SplitText";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { useMediaQuery } from "react-responsive";

gsap.registerPlugin(ScrollTrigger, SplitText);

const items = [
  "Inovation",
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
  const isMobile = useMediaQuery({ maxWidth: 768 });

  useGSAP(
    (_, contextSafe) => {
      if (!containerRef.current || !paragraphRef.current) return;

      let isCancelled = false;
      let split = null;

      // Create the pinned ScrollTrigger synchronously in DOM mount order so #Contact below
      // gets exact scroll offsets immediately without needing a layout-thrashing refresh during Hero intro!
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: containerRef.current,
          start: "center center",
          end: isMobile ? "+=420" : "+=650",
          pin: true,
          pinSpacing: true,
          scrub: 0.7,
        },
      });

      const setup = contextSafe(() => {
        if (isCancelled || !paragraphRef.current) return;

        split = new SplitText(paragraphRef.current, { type: "words, chars" });

        tl.from(split.chars, {
          y: 70,
          opacity: 0,
          rotate: 4,
          duration: 0.6,
          stagger: 0.02,
          ease: "power2.out",
          force3D: true,
        }).to({}, { duration: 0.2 });
      });

      document.fonts.ready.then(setup);

      return () => {
        isCancelled = true;
        if (split) {
          split.revert();
        }
      };
    },
    {
      dependencies: [isMobile],
      scope: containerRef,
    },
  );

  return (
    <section
      ref={containerRef}
      className="flex flex-col items-center justify-center min-h-screen gap-y-12 md:gap-y-16 lg:gap-y-24 py-12 md:py-16 lg:py-20 overflow-hidden"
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
