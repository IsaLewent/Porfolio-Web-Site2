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

const LoaderOverlay = () => {
  const { progress } = useProgress();
  const { isLoaded } = useContext(LoadingContext);
  const [unmounted, setUnmounted] = useState(false);

  useEffect(() => {
    if (!isLoaded) return;
    const t = setTimeout(() => setUnmounted(true), 450);
    return () => clearTimeout(t);
  }, [isLoaded]);

  if (unmounted) return null;

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-black text-white transition-opacity duration-400 font-light ${
        isLoaded ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
    >
      <p className="mb-4 text-xl tracking-widest animate-pulse">
        Loading {Math.min(100, Math.floor(progress))}%
      </p>
      <div className="relative h-1 overflow-hidden rounded-2xl w-60 bg-white/20">
        <div
          className="absolute top-0 left-0 h-full transition-all duration-300 bg-white"
          style={{ width: `${Math.min(100, progress)}%` }}
        />
      </div>
    </div>
  );
};

const App = () => {
  useGSAP(() => {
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
      {/* <StatsMonitor /> */}
      <LoaderOverlay />

      <div>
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
