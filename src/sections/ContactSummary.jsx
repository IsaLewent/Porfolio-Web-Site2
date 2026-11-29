import { useContext, useRef } from "react";
import Marquee from "../components/Marquee";
import gsap from "gsap";
import { SplitText } from "gsap/SplitText";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { LoadingContext } from "../components/LoadingContext";
import { useGSAP } from "@gsap/react";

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
  const { isLoaded } = useContext(LoadingContext);

  useGSAP(
    (_, contextSafe) => {
      if (!isLoaded) return;

      let isCancelled = false;
      let split = null;

      const setup = contextSafe(() => {
        if (isCancelled || !containerRef.current || !paragraphRef.current) {
          return;
        }

        ScrollTrigger.create({
          trigger: containerRef.current,
          start: "center center",
          end: "+=800",
          pin: true,
          pinSpacing: true,
        });

        split = new SplitText(paragraphRef.current, { type: "chars" });

        gsap.from(split.chars, {
          y: 100,
          opacity: 0,
          rotate: 5,
          duration: 0.6,
          stagger: 0.02,
          ease: "power2.out",
          force3D: true,
          scrollTrigger: {
            trigger: paragraphRef.current,
            start: "top center",
            end: "bottom center",
            scrub: 1,
          },
        });

        ScrollTrigger.refresh();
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
      dependencies: [isLoaded],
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
