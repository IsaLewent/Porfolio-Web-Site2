import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useContext, useEffect, useRef } from "react";
import { LoadingContext } from "./LoadingContext";

gsap.registerPlugin(ScrollTrigger, SplitText);

const AnimateText = ({ text, classname, withScrollTrigger = false }) => {
  const containerRef = useRef(null);
  const lines = text.split("\n").filter((line) => line.trim() !== "");
  const { isLoaded } = useContext(LoadingContext);

  useEffect(() => {
    if (!isLoaded || !containerRef.current) return;

    let isCancelled = false;
    let msgSplit = null;
    let tl = null;

    document.fonts.ready.then(() => {
      if (isCancelled || !containerRef.current) return;

      const targets = containerRef.current.querySelectorAll(".first-message");
      if (!targets.length) return;

      msgSplit = new SplitText(targets, {
        type: "lines, words",
        linesClass: "split-line overflow-hidden",
      });

      gsap.set(msgSplit.words, { yPercent: 110, opacity: 0, force3D: true });

      tl = gsap.timeline({
        scrollTrigger: withScrollTrigger
          ? {
              trigger: containerRef.current,
              start: "top 85%",
              once: true,
            }
          : undefined,
        onComplete: () => {
          if (msgSplit) {
            msgSplit.revert();
            msgSplit = null;
          }
        },
      });

      tl.to(msgSplit.words, {
        yPercent: 0,
        delay: withScrollTrigger ? 0.1 : 0.55,
        opacity: 1,
        ease: "power3.out",
        duration: 0.65,
        force3D: true,
        stagger: {
          each: 0.035,
          from: "start",
        },
      });
    });

    return () => {
      isCancelled = true;
      if (tl) tl.kill();
      if (msgSplit) msgSplit.revert();
    };
  }, [isLoaded, withScrollTrigger, text]);

  return (
    <div ref={containerRef} className={`message-content ${classname || ""}`}>
      {lines.map((line, index) => (
        <span
          key={index}
          className="block leading-relaxed tracking-wide first-message text-end text-sm min-[400px]:text-base sm:text-xl md:text-2xl"
        >
          {line}
        </span>
      ))}
    </div>
  );
};

export default AnimateText;
