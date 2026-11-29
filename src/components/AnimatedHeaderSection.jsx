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

  const contextRef = useRef(null);
  const headerRef = useRef(null);

  useGSAP(
    () => {
      if (!isLoaded) return;

      const tl = gsap.timeline({
        delay: 0.1,
        scrollTrigger: undefined,
      });

      tl.from(contextRef.current, {
        x: "100vw",
        duration: 1,
        ease: "circ.inOut",
        force3D: true,
      });

      tl.from(
        headerRef.current,
        {
          duration: 1,
          x: 350,
          ease: "power1.inOut",
          opacity: 0,
          force3D: true,
        },
        "<+0.2",
      );
    },
    { dependencies: [isLoaded], scope: contextRef },
  );

  return (
    <div>
      <div ref={contextRef} className="will-change-transform">
        <div style={{ clipPath: "polygon(0 0, 100% 0%, 100% 100%, 0% 100%)" }}>
          <div
            ref={headerRef}
            className={
              withScrollTrigger
                ? ""
                : "flex flex-col justify-center header-gap pt-20 md:pt-24 lg:pt-28 text-balance"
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
        <div className={`relative text-black border-t-2 ${textColor}`} />
      </div>

      <div className="relative w-full section-px">
        <div className="desc-py text-balance flex-wrap overflow-hidden font-light uppercase value-text-responsive text-end">
          <AnimateText text={text} />
        </div>
      </div>
    </div>
  );
};

export default AnimatedHeaderSection;
