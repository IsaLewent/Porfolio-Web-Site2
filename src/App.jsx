import { useContext, useEffect, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ScrollSmoother } from "gsap/ScrollSmoother";
import { useGSAP } from "@gsap/react";
import { useProgress } from "@react-three/drei";

import Navbar from "./sections/Navbar";
import Hero from "./sections/Hero";
import ServicesSummary from "./sections/ServicesSummary";
import Services from "./sections/Services";
import Works from "./sections/Works";
import ContactSummary from "./sections/ContactSummary";
import Contact from "./sections/Contact";
import { LoadingContext, LoadingProvider } from "./components/LoadingContext";
import StatsMonitor from "./components/StatsMonitor";

gsap.registerPlugin(ScrollTrigger, ScrollSmoother);
ScrollTrigger.config({ ignoreMobileResize: true });

const LoaderOverlay = ({ onReady }) => {
  const { progress, active } = useProgress();
  const { setIsLoaded } = useContext(LoadingContext);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (progress === 100 || (!active && progress > 0)) {
      setIsLoaded(true);
      onReady();
      setVisible(false);
    }
  }, [progress, active, setIsLoaded, onReady]);

  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black text-white transition-opacity duration-700 font-light">
      <p className="mb-4 text-xl tracking-widest animate-pulse">
        Loading {Math.floor(progress)}%
      </p>
      <div className="relative h-1 overflow-hidden rounded-2xl w-60 bg-white/20">
        <div
          className="absolute top-0 left-0 h-full transition-all duration-300 bg-white"
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
};

const App = () => {
  const [isReady, setIsReady] = useState(false);

  useGSAP(() => {
    // Use native hardware-composited touch scrolling on mobile/touch devices to prevent touch-scroll jank;
    // enable GSAP ScrollSmoother only on desktop pointer devices without unused data-speed effects scanning.
    const isTouchDevice =
      ScrollTrigger.isTouch === 1 ||
      window.matchMedia("(pointer: coarse)").matches;

    if (!isTouchDevice) {
      ScrollSmoother.create({
        wrapper: "#smooth-wrapper",
        content: "#smooth-content",
        smooth: 1.4,
        effects: false,
        smoothTouch: false,
      });
    }
  }, []);

  return (
    <LoadingProvider>
      <StatsMonitor />
      <LoaderOverlay onReady={() => setIsReady(true)} />

      <div
        className={`${
          isReady ? "opacity-100" : "opacity-0"
        } transition-opacity duration-100`}
      >
        <Navbar />
        <div id="smooth-wrapper">
          <div id="smooth-content">
            <Hero />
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
