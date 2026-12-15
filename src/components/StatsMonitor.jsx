import { useEffect, useRef } from "react";
import Stats from "stats.js";
import gsap from "gsap";

const StatsMonitor = () => {
  const telemetryRef = useRef(null);
  const resetFnRef = useRef(null);

  const params =
    typeof window !== "undefined"
      ? new URLSearchParams(window.location.search)
      : new URLSearchParams();
  const hasQueryFlag = params.has("stats");
  const isBenchMode = params.has("bench");
  const isEnabled = import.meta.env.DEV || hasQueryFlag || isBenchMode;

  useEffect(() => {
    if (!isEnabled) return;

    // Default to Panel 1 (MS - frame render duration) as requested; ?stats=all shows FPS/MS/MB
    const panelIndices = hasQueryFlag ? [1, 0, 2] : [1];
    const panels = panelIndices.map((panelIndex, idx) => {
      const s = new Stats();
      s.showPanel(panelIndex);
      s.dom.style.position = "fixed";
      s.dom.style.top = "48px";
      s.dom.style.left = `${12 + idx * 84}px`;
      s.dom.style.zIndex = "9999";
      s.dom.style.pointerEvents = "auto";
      document.body.appendChild(s.dom);
      return s;
    });

    // Prime stats.js panels so p.update() measures genuine full frame-to-frame MS (JS + GSAP + WebGL + Paint)
    for (const p of panels) p.begin();

    // Lightweight production/dev path: ONLY update stats.js widget (0 array growth, 0 .sort(),
    // 0 getElementsByTagName("*"), 0 gsap tree walk, 0 JSON.stringify GC pauses every 350ms!).
    if (!isBenchMode) {
      let lightRafId;
      const lightLoop = () => {
        for (const p of panels) p.update();
        lightRafId = requestAnimationFrame(lightLoop);
      };
      lightRafId = requestAnimationFrame(lightLoop);

      return () => {
        cancelAnimationFrame(lightRafId);
        for (const p of panels) {
          if (p.dom && p.dom.parentNode) {
            p.dom.parentNode.removeChild(p.dom);
          }
        }
      };
    }

    let rafId;
    let lastTime = performance.now();
    let frameTimes = [];
    let phaseFrameTimes = {};
    let fpsBuckets = [];
    let bucketFrames = 0;
    let bucketStart = lastTime;
    let peakHeap = 0;
    let longTasks = [];

    const resetMetrics = () => {
      const now = performance.now();
      frameTimes = [];
      phaseFrameTimes = {};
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

    const summarizeList = (list) => {
      if (!list.length) return null;
      const sorted = [...list].sort((a, b) => a - b);
      const total = list.reduce((acc, v) => acc + v, 0);
      return {
        frames: list.length,
        avgMs: Number((total / list.length).toFixed(2)),
        p95Ms: Number(
          sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))].toFixed(2),
        ),
        maxMs: Number(sorted[sorted.length - 1].toFixed(2)),
        over20ms: list.filter((t) => t > 20).length,
        over33ms: list.filter((t) => t > 33.3).length,
      };
    };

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
      const phases = {};
      for (const [k, v] of Object.entries(phaseFrameTimes)) {
        const s = summarizeList(v);
        if (s) phases[k] = s;
      }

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
        phases,
      };
    };

    const updateTelemetryAttr = () => {
      const jsonStr = JSON.stringify(computeSummary());
      if (telemetryRef.current) {
        telemetryRef.current.textContent = jsonStr;
      }
    };

    const loop = () => {
      for (const p of panels) p.update();
      const now = performance.now();
      const dt = now - lastTime;
      lastTime = now;

      if (dt > 0 && dt < 2000) {
        frameTimes.push(dt);
        const phase = document.documentElement.dataset.introPhase || "hero";
        if (!phaseFrameTimes[phase]) phaseFrameTimes[phase] = [];
        phaseFrameTimes[phase].push(dt);

        bucketFrames++;
        if (now - bucketStart >= 350) {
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
  }, [isEnabled, hasQueryFlag, isBenchMode]);

  if (!isEnabled) return null;

  return (
    <>
      <button
        id="stats-reset"
        type="button"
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
      {isBenchMode && (
        <pre
          id="stats-telemetry"
          ref={telemetryRef}
          style={{
            position: "fixed",
            bottom: "4px",
            left: "4px",
            maxWidth: "96vw",
            padding: "4px 6px",
            background: "rgba(0,0,0,0.85)",
            color: "#0f0",
            fontSize: "9px",
            lineHeight: "1.2",
            whiteSpace: "pre-wrap",
            wordBreak: "break-all",
            pointerEvents: "none",
            zIndex: 9998,
          }}
        >
          {"{}"}
        </pre>
      )}
    </>
  );
};

export default StatsMonitor;
