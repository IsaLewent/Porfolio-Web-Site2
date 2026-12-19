import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { LoaderSubtitlePrompt } from "./LoaderAudioPrompt";
import { SkipIntroButton } from "./SkipIntroButton";

/**
 * Tek bir rakam hanesi için: eski rakam yukarıya rotasyonlu gider,
 * yeni rakam alttan yukarıya rotasyonlu gelir.
 */
const RollingDigit = ({ digit }) => {
  const [slots, setSlots] = useState({ current: digit, prev: null, key: 0 });
  const prevRef = useRef(null);
  const currRef = useRef(null);

  useEffect(() => {
    setSlots((s) =>
      s.current === digit
        ? s
        : { current: digit, prev: s.current, key: s.key + 1 },
    );
  }, [digit]);

  useEffect(() => {
    if (slots.prev === null) return;

    const tweens = [];

    if (prevRef.current) {
      tweens.push(
        gsap.fromTo(
          prevRef.current,
          {
            yPercent: 0,
            rotateX: 0,
            rotateZ: 0,
            opacity: 1,
          },
          {
            yPercent: -135,
            rotateX: 65,
            rotateZ: -10,
            opacity: 0,
            duration: 0.28,
            ease: "power2.in",
            force3D: true,
          },
        ),
      );
    }

    if (currRef.current) {
      tweens.push(
        gsap.fromTo(
          currRef.current,
          {
            yPercent: 135,
            rotateX: -65,
            rotateZ: 10,
            opacity: 0,
          },
          {
            yPercent: 0,
            rotateX: 0,
            rotateZ: 0,
            opacity: 1,
            duration: 0.34,
            ease: "power3.out",
            force3D: true,
          },
        ),
      );
    }

    return () => {
      tweens.forEach((tw) => tw.kill());
    };
  }, [slots.key, slots.prev]);

  return (
    <span
      className="relative inline-block overflow-hidden align-bottom h-[1.25em] leading-[1.25em] w-[0.68em] text-center"
      style={{ perspective: "260px" }}
    >
      {slots.prev !== null && (
        <span
          key={`prev-${slots.key}`}
          ref={prevRef}
          aria-hidden="true"
          className="absolute inset-0 flex items-center justify-center will-change-transform"
          style={{ transformOrigin: "50% 0%" }}
        >
          {slots.prev}
        </span>
      )}
      <span
        key={`curr-${slots.key}`}
        ref={currRef}
        className="absolute inset-0 flex items-center justify-center will-change-transform"
        style={{ transformOrigin: "50% 100%" }}
      >
        {slots.current}
      </span>
    </span>
  );
};

/**
 * Seçilen Aşama 1 Loading Ekranı (Örnek 2 – Warm Paper Orbital + Rotasyonlu Dönen Yüzde).
 * transparentBg=true olduğunda doğrudan 3D kağıt yanma düzleminin (#e5e5e0) üzerine oturur.
 */
const IntroLoader = ({
  progress = 0,
  promptReady = false,
  fadingOut = false,
  transparentBg = false,
  onAudioPromptAccept,
  onAudioPromptMuted,
  onSkipIntro,
}) => {
  const clamped = Math.min(100, Math.max(0, Math.round(progress)));
  const digits = String(clamped).padStart(2, "0").split("");

  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className={`fixed inset-0 z-20 flex flex-col justify-between section-px py-7 sm:py-9 md:py-10 lg:py-12 text-black select-none transition-opacity duration-500 ${
        transparentBg ? "bg-transparent" : "bg-primary"
      } ${fadingOut ? "opacity-0 pointer-events-none" : "opacity-100"}`}
    >
      {/* Top corner metadata */}
      <div className="flex items-center justify-between gap-4 text-[10px] min-[400px]:text-[11px] sm:text-xs tracking-[0.2em] sm:tracking-[0.28em] uppercase text-black/55 font-light">
        <span className="truncate">404 NO BUGS FOUND</span>
        <span className="shrink-0">VOL. 2026</span>
      </div>

      {/* Center orbital gold ring + ISA + rotating rolling digits + 100% Audio Prompt */}
      <div className="flex flex-col items-center justify-center gap-5 sm:gap-6 my-auto pt-6 sm:pt-7">
        <div className="relative flex items-center justify-center w-36 h-36 sm:w-44 sm:h-44 lg:w-48 lg:h-48">
          <svg
            className="w-full h-full -rotate-90"
            viewBox="0 0 128 128"
            aria-hidden="true"
          >
            <circle
              cx="64"
              cy="64"
              r={radius}
              fill="none"
              stroke="rgba(0,0,0,0.12)"
              strokeWidth="1.25"
            />
            <circle
              cx="64"
              cy="64"
              r={radius}
              fill="none"
              stroke="#cfa355"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              className="transition-[stroke-dashoffset] duration-150 ease-out"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-2xl sm:text-3xl font-normal tracking-[0.18em] uppercase pl-1">
              ISA
            </span>
            <div
              className="mt-1 flex items-center justify-center text-sm sm:text-base font-light tracking-[0.06em] text-black/70 tabular-nums"
              aria-label={`${clamped}%`}
            >
              {digits.map((ch, idx) => (
                <RollingDigit
                  key={digits.length - idx}
                  digit={ch}
                />
              ))}
              <span className="ml-0.5 text-xs sm:text-sm text-gold font-normal">
                %
              </span>
            </div>
          </div>
        </div>

        <LoaderSubtitlePrompt
          readyForPrompt={promptReady}
          disabled={fadingOut}
          onSelect={onAudioPromptAccept}
          onSelectMuted={onAudioPromptMuted}
          onSkip={onSkipIntro}
        />

        {!promptReady && onSkipIntro && (
          <SkipIntroButton
            id="loader-early-skip"
            disabled={fadingOut}
            onClick={onSkipIntro}
          />
        )}
      </div>

      {/* Bottom minimal line */}
      <div className="flex items-center justify-between gap-4 text-[10px] min-[400px]:text-[11px] sm:text-xs tracking-[0.18em] sm:tracking-[0.25em] uppercase text-black/50 font-light border-t border-black/15 pt-4">
        <span className="truncate">CREATIVE DEVELOPER</span>
        <span className="text-gold font-normal shrink-0">THREE.JS · GLSL</span>
      </div>
    </div>
  );
};

export default IntroLoader;
