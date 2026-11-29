import { useEffect, useRef } from "react";
import Stats from "stats.js";
import gsap from "gsap";

const StatsMonitor = () => {
  const telemetryRef = useRef(null);
  const resetFnRef = useRef(null);

  const hasQueryFlag =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).has("stats");
  const isEnabled = import.meta.env.DEV || hasQueryFlag;

  useEffect(() => {
    if (!isEnabled) return;

    // Show standard clickable stats.js widget in dev, or all 3 panels (FPS/MS/MB) when ?stats=1 is set
    const panelIndices = hasQueryFlag ? [0, 1, 2] : [0];
    const panels = panelIndices.map((panelIndex, idx) => {
      const s = new Stats();
      s.showPanel(panelIndex);
      s.dom.style.position = "fixed";
      s.dom.style.top = "12px";
      s.dom.style.left = `${12 + idx * 84}px`;
      s.dom.style.zIndex = "9999";
      s.dom.style.pointerEvents = "auto";
      document.body.appendChild(s.dom);
      return s;
    });

    let rafId;
    let lastTime = performance.now();
    let frameTimes = [];
    let fpsBuckets = [];
    let bucketFrames = 0;
    let bucketStart = lastTime;
    let peakHeap = 0;
    let longTasks = [];

    const resetMetrics = () => {
      const now = performance.now();
      frameTimes = [];
      fpsBuckets = [];
      longTasks = [];
      bucketFrames = 0;
      lastTime = now;
      bucketStart = now;
      peakHeap = performance.memory
        ? performance.memory.usedJSHeapSize / 1048576
        : 0;
      updateTelemetryAttr();
    };
    resetFnRef.current = resetMetrics;

    let longTaskObserver;
    if (typeof PerformanceObserver !== "undefined") {
      try {
        longTaskObserver = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            longTasks.push(entry.duration);
          }
        });
        longTaskObserver.observe({ entryTypes: ["longtask"] });
      } catch {
        // Ignore if unsupported
      }
    }

    const computeSummary = () => {
      const sortedMs = [...frameTimes].sort((a, b) => a - b);
      const count = frameTimes.length || 1;
      const totalMs = frameTimes.reduce((acc, v) => acc + v, 0);
      const avgMs = totalMs / count;
      const avgFps = totalMs > 0 ? (count * 1000) / totalMs : 0;
      const p95Ms =
        sortedMs[
          Math.min(sortedMs.length - 1, Math.floor(sortedMs.length * 0.95))
        ] || 0;
      const maxMs = sortedMs[sortedMs.length - 1] || 0;
      const minFps = fpsBuckets.length
        ? Math.min(...fpsBuckets)
        : maxMs > 0
          ? Math.min(60, 1000 / maxMs)
          : 0;
      const currentHeap = performance.memory
        ? performance.memory.usedJSHeapSize / 1048576
        : 0;
      const allGsap = gsap.globalTimeline.getChildren(true, true, true);

      return {
        frames: frameTimes.length,
        avgFps: Number(avgFps.toFixed(1)),
        minFps: Number(minFps.toFixed(1)),
        avgMs: Number(avgMs.toFixed(2)),
        p95Ms: Number(p95Ms.toFixed(2)),
        maxMs: Number(maxMs.toFixed(2)),
        jankOver20ms: frameTimes.filter((t) => t > 20).length,
        dropsOver33ms: frameTimes.filter((t) => t > 33.3).length,
        longTasks: longTasks.length,
        tbtMs: Number(
          longTasks.reduce((acc, d) => acc + Math.max(0, d - 50), 0).toFixed(1),
        ),
        usedHeapMB: Number(currentHeap.toFixed(1)),
        peakHeapMB: Number(Math.max(peakHeap, currentHeap).toFixed(1)),
        domNodes: document.getElementsByTagName("*").length,
        activeGsap: allGsap.filter((a) => a.isActive()).length,
        totalGsap: allGsap.length,
      };
    };

    const updateTelemetryAttr = () => {
      const jsonStr = JSON.stringify(computeSummary());
      if (telemetryRef.current) {
        telemetryRef.current.setAttribute("aria-label", `STATS:${jsonStr}`);
      }
    };

    const loop = () => {
      for (const p of panels) p.begin();
      const now = performance.now();
      const dt = now - lastTime;
      lastTime = now;

      if (dt > 0 && dt < 2000) {
        frameTimes.push(dt);
        bucketFrames++;
        if (now - bucketStart >= 400) {
          fpsBuckets.push((bucketFrames * 1000) / (now - bucketStart));
          bucketFrames = 0;
          bucketStart = now;
          if (performance.memory) {
            const mb = performance.memory.usedJSHeapSize / 1048576;
            if (mb > peakHeap) peakHeap = mb;
          }
          updateTelemetryAttr();
        }
      }

      for (const p of panels) p.end();
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      if (longTaskObserver) longTaskObserver.disconnect();
      for (const p of panels) {
        if (p.dom && p.dom.parentNode) {
          p.dom.parentNode.removeChild(p.dom);
        }
      }
    };
  }, [isEnabled, hasQueryFlag]);

  if (!isEnabled) return null;

  return (
    <button
      id="stats-reset"
      ref={telemetryRef}
      type="button"
      aria-label="STATS:{}"
      onClick={() => resetFnRef.current && resetFnRef.current()}
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: "4px",
        height: "4px",
        opacity: 0.01,
        zIndex: 10000,
        padding: 0,
        border: "none",
        background: "transparent",
      }}
    />
  );
};

export default StatsMonitor;
