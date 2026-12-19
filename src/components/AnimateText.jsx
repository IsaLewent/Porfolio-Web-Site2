import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useContext, useEffect, useRef } from "react";
import { LoadingContext } from "./LoadingContext";

gsap.registerPlugin(ScrollTrigger, SplitText);

const INITIAL_HIDDEN_STYLE = { opacity: 0 };

const AnimateText = ({ text, classname, withScrollTrigger = false }) => {
  const containerRef = useRef(null);
  const splitRef = useRef(null);
  const lines = text.split("\n").filter((line) => line.trim() !== "");
  const { isLoaded } = useContext(LoadingContext);

  // For Hero (!withScrollTrigger), pre-split the 3 short lines once while behind the Intro screen
  // so Portal -> Hero transition does ZERO DOM splitting or layout reflow!
  useEffect(() => {
    if (withScrollTrigger || !containerRef.current) return;

    let isCancelled = false;
    const preSplitTimer = setTimeout(() => {
      document.fonts.ready.then(() => {
        if (isCancelled || !containerRef.current || splitRef.current) return;
        const targets = containerRef.current.querySelectorAll(".first-message");
        if (!targets.length) return;

        const msgSplit = new SplitText(targets, {
          type: "lines, words",
          linesClass: "split-line overflow-hidden",
          aria: "none",
        });
        gsap.set(msgSplit.words, { yPercent: 110, opacity: 0, force3D: true });
        gsap.set(containerRef.current, { opacity: 1 });
        splitRef.current = msgSplit;
      });
    }, 900);

    return () => {
      isCancelled = true;
      clearTimeout(preSplitTimer);
      if (splitRef.current) {
        splitRef.current.revert();
        splitRef.current = null;
      }
    };
  }, [withScrollTrigger, text]);

  // Animate pre-split words smoothly on Hero entry (or split + animate for scroll-triggered sections)
  useEffect(() => {
    if (!isLoaded || !containerRef.current) return;

    let isCancelled = false;
    let localSplit = null;
    let tl = null;
    let st = null;
    let revertCall = null;

    const runAnimation = () => {
      if (isCancelled || !containerRef.current) return;

      let activeSplit = splitRef.current;
      if (!activeSplit) {
        const targets = containerRef.current.querySelectorAll(".first-message");
        if (!targets.length) return;

        activeSplit = new SplitText(targets, {
          type: "lines, words",
          linesClass: "split-line overflow-hidden",
          aria: "none",
        });
        gsap.set(activeSplit.words, { yPercent: 110, opacity: 0, force3D: true });
        if (!withScrollTrigger) {
          gsap.set(containerRef.current, { opacity: 1 });
        }
        localSplit = activeSplit;
      }

      const doRevert = () => {
        if (activeSplit) {
          activeSplit.revert();
          if (splitRef.current === activeSplit) splitRef.current = null;
          if (localSplit === activeSplit) localSplit = null;
        }
      };

      tl = gsap.timeline({
        paused: withScrollTrigger,
        onComplete: () => {
          // For Hero, defer SplitText DOM revert until after the 2.2s Planet drop & Intro unmount (zero mid-drop reflow!)
          if (!withScrollTrigger) {
            revertCall = gsap.delayedCall(2.0, doRevert);
          } else {
            doRevert();
          }
        },
      });

      tl.to(activeSplit.words, {
        yPercent: 0,
        delay: withScrollTrigger ? 0.1 : 0.45,
        opacity: 1,
        ease: "power3.out",
        duration: 0.65,
        force3D: true,
        stagger: {
          each: 0.035,
          from: "start",
        },
      });

      if (withScrollTrigger) {
        let hasPlayed = false;
        const fire = () => {
          if (hasPlayed || isCancelled) return;
          hasPlayed = true;
          tl.play(0);
        };
        st = ScrollTrigger.create({
          trigger: containerRef.current,
          start: "top 85%",
          onEnter: fire,
          onEnterBack: fire,
        });
        if (
          containerRef.current.getBoundingClientRect().top <=
          window.innerHeight * 0.92
        ) {
          fire();
        }
      }
    };

    if (splitRef.current) {
      runAnimation();
    } else {
      document.fonts.ready.then(runAnimation);
    }

    return () => {
      isCancelled = true;
      if (revertCall) revertCall.kill();
      if (st) st.kill();
      if (tl) tl.kill();
      if (localSplit) localSplit.revert();
    };
  }, [isLoaded, withScrollTrigger, text]);

  return (
    <div
      ref={containerRef}
      style={!withScrollTrigger ? INITIAL_HIDDEN_STYLE : undefined}
      className={`message-content ${classname || ""}`}
    >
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
