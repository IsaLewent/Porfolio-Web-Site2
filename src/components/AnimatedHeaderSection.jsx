import { useContext, useRef } from "react";
import AnimateText from "../components/AnimateText";
import gsap from "gsap";
import { LoadingContext } from "./LoadingContext";
import { useGSAP } from "@gsap/react";

const AnimatedHeaderSection = ({
  subtitle,
  title,
  text,
  textColor,
  withScrollTrigger,
}) => {
  const { isLoaded } = useContext(LoadingContext);

  const scopeRef = useRef(null);
  const borderRef = useRef(null);
  const headerRef = useRef(null);

  useGSAP(
    () => {
      if (!isLoaded) return;

      const tl = gsap.timeline({
        delay: 0.15,
      });

      tl.fromTo(
        borderRef.current,
        { scaleX: 0, transformOrigin: "left center" },
        {
          scaleX: 1,
          duration: 0.85,
          ease: "expo.out",
          force3D: true,
        },
      );

      tl.fromTo(
        headerRef.current,
        { y: 60, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.85,
          ease: "power3.out",
          force3D: true,
        },
        "<+0.1",
      );
    },
    { dependencies: [isLoaded], scope: scopeRef },
  );

  return (
    <div ref={scopeRef}>
      <div>
        <div className="overflow-hidden">
          <div
            ref={headerRef}
            style={{ opacity: 0 }}
            className={
              withScrollTrigger
                ? ""
                : "flex flex-col justify-center header-gap pt-20 md:pt-24 lg:pt-28 text-balance will-change-transform"
            }
          >
            <p
              className={`text-xs md:text-sm font-light tracking-[0.25rem] md:tracking-[0.35rem] uppercase text-balance section-px ${textColor}`}
            >
              {subtitle}
            </p>
            <div className="section-px header-mb">
              <h1
                className={`flex flex-col flex-wrap ${textColor} uppercase banner-text-responsive md:block`}
              >
                {title}
              </h1>
            </div>
          </div>
        </div>
        <div
          ref={borderRef}
          style={{ transform: "scaleX(0)", transformOrigin: "left center" }}
          className={`relative text-black border-t-2 will-change-transform ${textColor}`}
        />
      </div>

      <div className="relative w-full section-px">
        <div className="desc-py text-balance flex-wrap overflow-hidden font-light uppercase value-text-responsive text-end">
          <AnimateText text={text} withScrollTrigger={withScrollTrigger} />
        </div>
      </div>
    </div>
  );
};

export default AnimatedHeaderSection;
