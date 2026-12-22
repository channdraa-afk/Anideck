import React, { useCallback, useEffect, useRef } from 'react';

interface IntroSplashProps {
  onRevealStart: () => void;
  onDone: () => void;
}

const REVEAL_START_MS = 2700;
const DONE_MS = 3480;

export const IntroSplash: React.FC<IntroSplashProps> = ({ onRevealStart, onDone }) => {
  const revealedRef = useRef(false);
  const doneRef = useRef(false);

  const triggerReveal = useCallback(() => {
    if (revealedRef.current) return;
    revealedRef.current = true;
    onRevealStart();
  }, [onRevealStart]);

  const finishIntro = useCallback(() => {
    triggerReveal();
    if (doneRef.current) return;
    doneRef.current = true;
    onDone();
  }, [triggerReveal, onDone]);

  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      finishIntro();
      return;
    }

    const revealTimer = window.setTimeout(triggerReveal, REVEAL_START_MS);
    const doneTimer = window.setTimeout(finishIntro, DONE_MS);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        finishIntro();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearTimeout(revealTimer);
      window.clearTimeout(doneTimer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [triggerReveal, finishIntro]);

  return (
    <div
      role="dialog"
      aria-label="Anideck intro animation"
      onClick={finishIntro}
      className="intro-stage-exit fixed inset-0 z-[100] bg-[#0D0D0D] flex flex-col items-center justify-center overflow-hidden cursor-pointer select-none"
    >
      {/* Subtle Crimson Cinema Spotlight Aura */}
      <div
        aria-hidden="true"
        className="intro-aura pointer-events-none absolute w-[520px] h-[520px] rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(229, 9, 20, 0.22) 0%, rgba(229, 9, 20, 0.06) 42%, transparent 72%)',
        }}
      />

      {/* Center Monogram + Wordmark Lockup */}
      <div className="relative flex flex-col items-center gap-5 px-6">
        <div className="intro-mark-pop w-20 h-20 sm:w-24 sm:h-24 flex items-center justify-center">
          <svg
            viewBox="0 0 80 80"
            className="w-full h-full drop-shadow-[0_0_24px_rgba(229,9,20,0.28)]"
            fill="none"
            aria-hidden="true"
          >
            {/* Geometric A Outer Frame */}
            <path
              d="M15 67L40 13L65 67"
              stroke="#FFFFFF"
              strokeWidth="6.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="intro-stroke-draw"
            />
            {/* Crimson Diagonal Ribbon */}
            <path
              d="M23 50L57 42"
              stroke="#E50914"
              strokeWidth="6.5"
              strokeLinecap="round"
              className="intro-ribbon-draw"
            />
          </svg>
        </div>

        {/* Slit-Unfold Wordmark */}
        <div className="flex flex-col items-center gap-2.5">
          <h1 className="intro-slit-reveal text-5xl sm:text-6xl font-black tracking-[-0.04em] leading-none text-white">
            Ani<span className="text-[#E50914]">deck</span>
          </h1>

          {/* Razor 2px Horizontal Beam Sweep */}
          <div className="relative w-52 sm:w-64 h-[2px] bg-white/10 rounded-full overflow-hidden">
            <div className="intro-beam-sweep absolute inset-0 bg-[#E50914] rounded-full" />
            <div
              className="intro-beam-glint absolute inset-y-0 w-16"
              style={{
                background:
                  'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.95) 50%, transparent 100%)',
              }}
            />
          </div>

          <p className="intro-tagline text-[10px] sm:text-[11px] font-black uppercase tracking-[0.28em] text-[#9E9E9E] pt-0.5">
            Local Anime · MPV Cockpit
          </p>
        </div>
      </div>

      {/* Subtle Skip Hint */}
      <span className="intro-skip-hint absolute bottom-8 text-[10px] font-bold uppercase tracking-[0.18em] text-[#5C5C5C]">
        Click or press Esc / Space to skip
      </span>
    </div>
  );
};
