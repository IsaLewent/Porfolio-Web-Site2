import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useRef } from "react";
import { useMediaQuery } from "react-responsive";

gsap.registerPlugin(ScrollTrigger);

const ServicesSummary = () => {
  const sectionRef = useRef(null);
  const isCompact = useMediaQuery({ maxWidth: 1023 });

  useGSAP(
    () => {
      const shiftPos = isCompact ? 6 : 22;
      const shiftNeg = isCompact ? -6 : -22;

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: sectionRef.current,
          start: "top 90%",
          end: "bottom 10%",
          scrub: 0.5,
        },
        defaults: {
          duration: 1,
          ease: "none",
          force3D: true,
        },
      });

      tl.fromTo("#title-services-1", { xPercent: -shiftPos }, { xPercent: shiftPos }, 0)
        .fromTo("#title-services-2", { xPercent: -shiftNeg }, { xPercent: shiftNeg }, 0)
        .fromTo("#title-services-3", { xPercent: -shiftPos * 0.6 }, { xPercent: shiftPos * 0.6 }, 0)
        .fromTo("#title-services-4", { xPercent: -shiftNeg }, { xPercent: shiftNeg }, 0);
    },
    { scope: sectionRef, dependencies: [isCompact] },
  );

  return (
    <section
      id="all-services"
      ref={sectionRef}
      className="my-16 md:my-24 lg:my-32 overflow-hidden flex flex-col justify-center items-center font-extralight leading-snug text-center contact-text-responsive w-full section-px gap-y-2 md:gap-y-3 lg:gap-y-4"
    >
      <div id="title-services-1" className="will-change-transform">
        <p className="italic">Architecture</p>
      </div>
      <div
        id="title-services-2"
        className="flex items-center justify-center gap-2 sm:gap-3 md:gap-4 will-change-transform whitespace-nowrap"
      >
        <p className="font-normal">Development</p>
        <div className="w-6 sm:w-12 md:w-20 lg:w-32 h-1 md:h-1.5 bg-gold rounded-full shrink-0" />
        <p className="text-gold/90 italic">Deployment</p>
      </div>

      <div
        id="title-services-3"
        className="flex items-center justify-center gap-1.5 sm:gap-3 md:gap-4 will-change-transform whitespace-nowrap"
      >
        <p className="text-gold italic">API's</p>
        <div className="w-5 sm:w-10 md:w-16 lg:w-28 h-1 md:h-1.5 bg-black rounded-full shrink-0" />
        <p className="italic">Frontends</p>
        <div className="w-5 sm:w-10 md:w-16 lg:w-28 h-1 md:h-1.5 bg-black rounded-full shrink-0" />
        <p className="text-gold italic">Scalability</p>
      </div>
      <div id="title-services-4" className="will-change-transform">
        <p className="italic">Database</p>
      </div>
    </section>
  );
};

export default ServicesSummary;
