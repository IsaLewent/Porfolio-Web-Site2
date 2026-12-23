import { useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ScrollSmoother } from "gsap/ScrollSmoother";
import { useGSAP } from "@gsap/react";

import Navbar from "./sections/Navbar";
import Hero from "./sections/Hero";
import ServicesSummary from "./sections/ServicesSummary";
import Services from "./sections/Services";
import Works from "./sections/Works";
import ContactSummary from "./sections/ContactSummary";
import Contact from "./sections/Contact";
import { LoadingProvider } from "./components/LoadingContext";
import StatsMonitor from "./components/StatsMonitor";
import IntroExperience from "./components/intro/IntroExperience";
import ScrollStabilizer from "./components/ScrollStabilizer";
import HeroConceptLab from "./components/HeroConceptLab";
import soundManager from "./utils/soundManager";

gsap.registerPlugin(ScrollTrigger, ScrollSmoother);
ScrollTrigger.config({ ignoreMobileResize: true });

const App = () => {
  const isHeroLab =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).has("hero-lab");

  // Bind global Web Audio unlock on first gesture + preload tiny 4KB locked buttonHover MP3
  useEffect(() => {
    soundManager.bindAutoUnlock();
    soundManager.preload("buttonHover");
  }, []);

  useGSAP(() => {
    if (isHeroLab) return;
    const isTouchDevice =
      ScrollTrigger.isTouch === 1 ||
      window.matchMedia("(pointer: coarse)").matches;

    if (!isTouchDevice) {
      const smoother = ScrollSmoother.create({
        wrapper: "#smooth-wrapper",
        content: "#smooth-content",
        smooth: 1.05,
        effects: false,
        smoothTouch: false,
      });
      // Immediately pause ScrollSmoother until IntroExperience completes so scroll never leaks during intro
      smoother.scrollTop(0);
      smoother.paused(true);
    }
  }, [isHeroLab]);

  if (isHeroLab) {
    return <HeroConceptLab />;
  }

  return (
    <LoadingProvider>
      <StatsMonitor />
      <ScrollStabilizer />
      <IntroExperience portalPresetId={1} />

      <div>
        <Navbar />
        <div id="smooth-wrapper" className="relative z-0">
          <div id="smooth-content">
            <Hero autoStartHero={false} />
            <ServicesSummary />
            <Services />
            <Works />
            <ContactSummary />
            <Contact />
          </div>
        </div>
      </div>
    </LoadingProvider>
  );
};

export default App;
