import { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import soundManager from "../../utils/soundManager";
import { AUDIO_PROMPT_LOCKED } from "./introPresets";
import { SkipIntroButton } from "./SkipIntroButton";

/**
 * ENTER butonu (Varyant 5 — Çapraz Kesim & Dönen Yıldızlar + 3D Harf Rotasyonu)
 * DNA'sının sıcak kağıt (#e5e5e0) Loading ekranına uyarlanmış kompakt sürümü.
 * - Tek bir paused GSAP timeline (tl.play() / tl.reverse()) -> sıfır yeni tween & sıfır GC yükü
 * - Unmount anında gsap.context().revert() tüm bellek referanslarını temizler.
 */
export const LoaderChoiceButton = ({
  id,
  label,
  onClick,
  disabled = false,
  className = "",
}) => {
  const buttonRef = useRef(null);
  const fillRef = useRef(null);
  const leftStarRef = useRef(null);
  const rightStarRef = useRef(null);
  const topCharsRef = useRef([]);
  const bottomCharsRef = useRef([]);
  const tlRef = useRef(null);

  const chars = useMemo(() => label.split(""), [label]);
  const charStagger = useMemo(
    () => Math.min(0.024, 0.16 / Math.max(1, chars.length)),
    [chars.length],
  );

  useEffect(() => {
    const btn = buttonRef.current;
    const fill = fillRef.current;
    const leftStar = leftStarRef.current;
    const rightStar = rightStarRef.current;
    const topChars = topCharsRef.current.slice(0, chars.length).filter(Boolean);
    const bottomChars = bottomCharsRef.current
      .slice(0, chars.length)
      .filter(Boolean);

    if (!btn || !fill) return;

    const ctx = gsap.context(() => {
      gsap.set(fill, {
        clipPath: "polygon(0% 0%, 0% 0%, -18% 100%, -18% 100%)",
      });
      gsap.set(topChars, {
        yPercent: 0,
        rotateX: 0,
        rotateZ: 0,
        opacity: 1,
        transformOrigin: "50% 0%",
        force3D: true,
      });
      gsap.set(bottomChars, {
        yPercent: 125,
        rotateX: -78,
        rotateZ: 12,
        opacity: 0,
        transformOrigin: "50% 100%",
        force3D: true,
      });
      if (leftStar)
        gsap.set(leftStar, { rotation: 0, color: "#cfa355", scale: 1 });
      if (rightStar)
        gsap.set(rightStar, { rotation: 0, color: "#cfa355", scale: 1 });

      const tl = gsap.timeline({
        paused: true,
        defaults: { overwrite: "auto" },
      });

      tl.to(
        fill,
        {
          clipPath: "polygon(0% 0%, 118% 0%, 100% 100%, 0% 100%)",
          duration: 0.5,
          ease: "power3.inOut",
        },
        0,
      )
        .to(
          btn,
          {
            borderColor: "#cfa355",
            boxShadow: "0 8px 22px rgba(207, 163, 85, 0.24)",
            duration: 0.4,
            ease: "power2.out",
          },
          0.02,
        )
        .to(
          topChars,
          {
            yPercent: -125,
            rotateX: 78,
            rotateZ: -12,
            opacity: 0,
            duration: 0.38,
            stagger: charStagger,
            ease: "power2.in",
            force3D: true,
          },
          0.02,
        )
        .to(
          bottomChars,
          {
            yPercent: 0,
            rotateX: 0,
            rotateZ: 0,
            opacity: 1,
            duration: 0.44,
            stagger: charStagger,
            ease: "power3.out",
            force3D: true,
          },
          0.07,
        );

      if (leftStar && rightStar) {
        tl.to(
          leftStar,
          {
            rotation: 180,
            color: "#cfa355",
            scale: 1.18,
            duration: 0.48,
            ease: "power3.inOut",
            force3D: true,
          },
          0.04,
        ).to(
          rightStar,
          {
            rotation: -180,
            color: "#cfa355",
            scale: 1.18,
            duration: 0.48,
            ease: "power3.inOut",
            force3D: true,
          },
          0.04,
        );
      }

      tlRef.current = tl;
    }, buttonRef);

    return () => {
      tlRef.current = null;
      ctx.revert();
    };
  }, [chars.length, charStagger]);

  const handlePointerEnter = (e) => {
    if (disabled || e.pointerType === "touch") return;
    tlRef.current?.play();
    soundManager.playButtonHover();
  };

  const handlePointerLeave = () => {
    tlRef.current?.reverse();
  };

  const handleFocus = () => {
    if (disabled) return;
    tlRef.current?.play();
  };

  const handleBlur = () => {
    tlRef.current?.reverse();
  };

  return (
    <button
      ref={buttonRef}
      id={id}
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      onFocus={handleFocus}
      onBlur={handleBlur}
      className={`relative isolate inline-flex items-center justify-center overflow-hidden rounded-full border border-black/25 bg-black/[0.03] font-amiamie select-none cursor-pointer active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/80 focus-visible:ring-offset-2 focus-visible:ring-offset-primary min-h-[38px] sm:min-h-[40px] md:min-h-[42px] px-4 sm:px-5 md:px-6 py-2 text-[11px] sm:text-xs tracking-[0.06em] sm:tracking-[0.08em] transition-transform duration-200 will-change-transform ${
        disabled ? "pointer-events-none opacity-60" : "pointer-events-auto"
      } ${className}`}
      style={{ WebkitTapHighlightColor: "transparent" }}
    >
      <span className="sr-only">{label}</span>

      {/* Diagonal obsidian clip-path wipe layer */}
      <span
        ref={fillRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 bg-[#0a0a09] will-change-[clip-path]"
      />

      {/* Compact editorial ✦ stars + dual-slot 3D kinetic rolling characters */}
      <span
        aria-hidden="true"
        className="relative z-10 inline-flex items-center justify-center gap-1.5 sm:gap-2"
      >
        <span
          ref={leftStarRef}
          className="inline-block text-[8px] sm:text-[9px] leading-none text-gold shrink-0 will-change-transform"
        >
          ✦
        </span>

        <span
          className="inline-flex items-center justify-center"
          style={{ perspective: "280px" }}
        >
          {chars.map((char, idx) => (
            <span
              key={idx}
              className={`relative inline-block overflow-hidden h-[1.4em] leading-[1.4em] ${
                char === " " ? "w-[0.34em]" : "px-[0.015em]"
              }`}
            >
              <span
                ref={(el) => {
                  topCharsRef.current[idx] = el;
                }}
                className="block font-normal text-[#141413] will-change-transform"
              >
                {char === " " ? "\u00A0" : char}
              </span>
              <span
                ref={(el) => {
                  bottomCharsRef.current[idx] = el;
                }}
                className="absolute inset-0 flex items-center justify-center font-normal text-primary will-change-transform"
              >
                {char === " " ? "\u00A0" : char}
              </span>
            </span>
          ))}
        </span>

        <span
          ref={rightStarRef}
          className="inline-block text-[8px] sm:text-[9px] leading-none text-gold shrink-0 will-change-transform"
        >
          ✦
        </span>
      </span>
    </button>
  );
};

const SUBTITLE_WORDS = "Crafting Interactive Space".split(" ");
const QUESTION_WORDS = "You wanna hear something?".split(" ");

/**
 * Kilitlenen Varyant 1 (Akıcı & Sinematik) Loading %100 -> Ses İzni akışı:
 * 1) "Crafting Interactive Space" harf harf yukarı pozisyon + scale küçülerek çıkar ve DOM/bellekten unmount edilir.
 * 2) Aynı noktaya "You wanna hear something?" harf harf aşağıdan pozisyon + scale büyüyerek girer.
 * 3) Tam altında eşit genişlikte iki ENTER tarzı buton: "Yeah, sure!" (sesli) ve "Enter muted" (sessiz).
 * 4) İki butonun tam altında, ortalı ve arka plansız "Skip Intro →" bağlantısı belirir.
 */
export const LoaderSubtitlePrompt = ({
  readyForPrompt = false,
  disabled = false,
  onSelect,
  onSelectMuted,
  onSkip,
}) => {
  const rootRef = useRef(null);
  const subtitleCharsRef = useRef([]);
  const questionCharsRef = useRef([]);
  const buttonWrapsRef = useRef([]);
  const quickActionsRef = useRef(null);

  const [subtitleMounted, setSubtitleMounted] = useState(true);
  const [promptMounted, setPromptMounted] = useState(false);

  // Mount question & buttons right when readyForPrompt flips true
  useEffect(() => {
    if (readyForPrompt) {
      setPromptMounted(true);
    }
  }, [readyForPrompt]);

  // Choreographed GSAP exit (with real DOM unmount cleanup) + entrance sequence
  useEffect(() => {
    if (!readyForPrompt || !promptMounted) return;

    const preset = AUDIO_PROMPT_LOCKED;
    const subChars = subtitleCharsRef.current.filter(Boolean);
      const qChars = questionCharsRef.current.filter(Boolean);
      const btnWraps = buttonWrapsRef.current.filter(Boolean);
      const quickBar = quickActionsRef.current;

      const ctx = gsap.context(() => {
        gsap.set(qChars, {
          y: preset.enter.y,
          scale: preset.enter.scale,
          opacity: 0,
          transformOrigin: "50% 100%",
          force3D: true,
        });
        gsap.set(btnWraps, {
          y: preset.buttons.y,
          scale: preset.buttons.scale,
          opacity: 0,
          transformOrigin: "50% 50%",
          force3D: true,
        });
        if (quickBar) {
          gsap.set(quickBar, { y: 10, opacity: 0, force3D: true });
        }

        const tl = gsap.timeline();

        // 1) "Crafting Interactive Space" -> harf harf yukarı pozisyon + scale ile çıkış -> bellek & DOM temizliği
        if (subChars.length > 0) {
          tl.to(
            subChars,
            {
              y: preset.exit.y,
              scale: preset.exit.scale,
              opacity: 0,
              duration: preset.exit.duration,
              stagger: preset.exit.stagger,
              ease: preset.exit.ease,
              transformOrigin: "50% 0%",
              force3D: true,
              onComplete: () => {
                subtitleCharsRef.current = [];
                setSubtitleMounted(false);
              },
            },
            0,
          );
        }

        // 2) "You wanna hear something?" -> harf harf aşağıdan pozisyon + scale ile giriş
        tl.to(
          qChars,
          {
            y: 0,
            scale: 1,
            opacity: 1,
            duration: preset.enter.duration,
            stagger: preset.enter.stagger,
            ease: preset.enter.ease,
            force3D: true,
          },
          preset.questionEnterDelay,
        );

        // 3) Tam altında ortalı "Yeah, sure!" & "Definitely yes :)" butonları
        tl.to(
          btnWraps,
          {
            y: 0,
            scale: 1,
            opacity: 1,
            duration: preset.buttons.duration,
            stagger: preset.buttons.stagger,
            ease: preset.buttons.ease,
            force3D: true,
          },
          preset.buttonsDelay,
        );

        // 4) İnce sessiz giriş / direkt atlama satırı
        if (quickBar) {
          tl.to(
            quickBar,
            {
              y: 0,
              opacity: 1,
              duration: 0.42,
              ease: "power2.out",
              force3D: true,
            },
            preset.buttonsDelay + 0.14,
          );
        }
      }, rootRef);

    return () => {
      ctx.revert();
    };
  }, [readyForPrompt, promptMounted]);

  let subCharIdx = 0;
  let qCharIdx = 0;

  return (
    <div
      ref={rootRef}
      className="relative flex flex-col items-center justify-start w-full max-w-[92vw] sm:max-w-lg min-h-[92px] sm:min-h-[100px]"
    >
      {/* Shared text slot so the question lands at the exact spot of "Crafting Interactive Space" */}
      <div className="relative flex items-center justify-center w-full min-h-[28px] sm:min-h-[32px]">
        {subtitleMounted && (
          <p
            data-subtitle-node="crafting"
            aria-label="Crafting Interactive Space"
            className="text-[10px] min-[400px]:text-[11px] sm:text-xs tracking-[0.26em] sm:tracking-[0.32em] uppercase text-black/55 font-light text-center flex flex-wrap items-center justify-center gap-x-[0.55em] gap-y-1"
          >
            {SUBTITLE_WORDS.map((word, wIdx) => (
              <span key={wIdx} className="inline-flex items-center">
                {word.split("").map((ch, cIdx) => {
                  const idx = subCharIdx++;
                  return (
                    <span
                      key={cIdx}
                      ref={(el) => {
                        subtitleCharsRef.current[idx] = el;
                      }}
                      className="inline-block will-change-transform"
                    >
                      {ch}
                    </span>
                  );
                })}
              </span>
            ))}
          </p>
        )}

        {promptMounted && (
          <p
            data-question-node="audio-question"
            aria-label="You wanna hear something?"
            className="absolute inset-x-0 top-1/2 -translate-y-1/2 text-xs min-[400px]:text-[13px] sm:text-sm tracking-[0.12em] sm:tracking-[0.16em] text-black/80 font-normal text-center flex flex-wrap items-center justify-center gap-x-[0.38em] gap-y-1"
          >
            {QUESTION_WORDS.map((word, wIdx) => (
              <span key={wIdx} className="inline-flex items-center">
                {word.split("").map((ch, cIdx) => {
                  const idx = qCharIdx++;
                  return (
                    <span
                      key={cIdx}
                      ref={(el) => {
                        questionCharsRef.current[idx] = el;
                      }}
                      className="inline-block opacity-0 will-change-transform"
                    >
                      {ch}
                    </span>
                  );
                })}
              </span>
            ))}
          </p>
        )}
      </div>

      {/* Directly below & centered: equal-width positive ("Yeah, sure!") & muted ("Enter muted") buttons + centered Skip Intro */}
      {promptMounted && (
        <>
          <div className="mt-4 sm:mt-5 grid grid-cols-2 items-center justify-items-center gap-2.5 sm:gap-3.5 w-full max-w-[316px] sm:max-w-[364px] md:max-w-[388px]">
            <div
              ref={(el) => {
                buttonWrapsRef.current[0] = el;
              }}
              className="w-full opacity-0 will-change-transform"
            >
              <LoaderChoiceButton
                id="audio-choice-yeah"
                label="Yeah, sure!"
                disabled={disabled}
                onClick={() => onSelect && onSelect()}
                className="w-full"
              />
            </div>
            <div
              ref={(el) => {
                buttonWrapsRef.current[1] = el;
              }}
              className="w-full opacity-0 will-change-transform"
            >
              <LoaderChoiceButton
                id="audio-choice-muted"
                label="Enter muted"
                disabled={disabled}
                onClick={() => onSelectMuted && onSelectMuted()}
                className="w-full"
              />
            </div>
          </div>

          <div
            ref={quickActionsRef}
            className="mt-3.5 flex items-center justify-center w-full opacity-0 will-change-transform"
          >
            <SkipIntroButton
              id="loader-skip-intro"
              disabled={disabled}
              onClick={() => onSkip && onSkip()}
            />
          </div>
        </>
      )}
    </div>
  );
};

export default LoaderSubtitlePrompt;
