import { useContext, useEffect, useRef, useState } from "react";
import Marquee from "../components/Marquee";
import gsap from "gsap";
import { SplitText } from "gsap/SplitText";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { useMediaQuery } from "react-responsive";
import { LoadingContext } from "../components/LoadingContext";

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
  const { isLoaded } = useContext(LoadingContext);
  const [isNearViewport, setIsNearViewport] = useState(false);
  const containerRef = useRef(null);
  const paragraphRef = useRef(null);
  const tlRef = useRef(null);
  const isMobile = useMediaQuery({ maxWidth: 768 });

  useEffect(() => {
    if (!isLoaded || isNearViewport || !containerRef.current) return;
    if (typeof IntersectionObserver === "undefined") {
      setIsNearViewport(true);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsNearViewport(true);
          io.disconnect();
        }
      },
      { rootMargin: "240px 0px" },
    );
    io.observe(containerRef.current);
    return () => io.disconnect();
  }, [isLoaded, isNearViewport]);

  // Register pinned ScrollTrigger height cleanly with anticipatePin (zero frame-0 SplitText!)
  useGSAP(
    () => {
      if (!containerRef.current) return;

      tlRef.current = gsap.timeline({
        scrollTrigger: {
          trigger: containerRef.current,
          start: "center center",
          end: isMobile ? "+=420" : "+=650",
          pin: true,
          pinSpacing: true,
          anticipatePin: 1,
          scrub: 0.7,
        },
      });
    },
    {
      dependencies: [isMobile],
      scope: containerRef,
    },
  );

  // Lazily split characters ONLY when user scrolls within 650px of ContactSummary
  useGSAP(
    (_, contextSafe) => {
      if (!isNearViewport || !paragraphRef.current || !tlRef.current) return;

      let isCancelled = false;
      let split = null;

      const setup = contextSafe(() => {
        if (isCancelled || !paragraphRef.current || !tlRef.current) return;

        split = new SplitText(paragraphRef.current, { type: "words, chars" });

        tlRef.current.from(split.chars, {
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
        if (split) split.revert();
      };
    },
    {
      dependencies: [isNearViewport, isMobile],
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
