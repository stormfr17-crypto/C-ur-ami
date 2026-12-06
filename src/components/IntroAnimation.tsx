import { useEffect, useState } from 'react';
import { computeHeartVisualState } from '../utils/heartMath';

interface IntroAnimationProps {
  onComplete: () => void;
}

export function IntroAnimation({ onComplete }: IntroAnimationProps) {
  const [percent, setPercent] = useState(0);
  const [phase, setPhase] = useState<'ecg' | 'bloom' | 'title' | 'exit'>('ecg');

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      const quick = window.setTimeout(onComplete, 450);
      return () => window.clearTimeout(quick);
    }

    const tBloom = window.setTimeout(() => setPhase('bloom'), 480);
    const tTitle = window.setTimeout(() => setPhase('title'), 1050);
    const tExit = window.setTimeout(() => setPhase('exit'), 2550);
    const tDone = window.setTimeout(onComplete, 3050);

    // Smoothly sweep the intro heart from 0% (pure blue) to 100% (intense red)
    let rafId = 0;
    const start = performance.now() + 450;
    const duration = 1750;
    const tick = (now: number) => {
      const elapsed = now - start;
      if (elapsed >= 0) {
        const progress = Math.min(1, elapsed / duration);
        const eased =
          progress < 0.5
            ? 4 * progress * progress * progress
            : 1 - Math.pow(-2 * progress + 2, 3) / 2;
        setPercent(Math.round(eased * 100));
      }
      if (elapsed < duration) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.clearTimeout(tBloom);
      window.clearTimeout(tTitle);
      window.clearTimeout(tExit);
      window.clearTimeout(tDone);
      window.cancelAnimationFrame(rafId);
    };
  }, [onComplete]);

  const visual = computeHeartVisualState(percent);
  const showHeart = phase !== 'ecg';
  const showTitle = phase === 'title' || phase === 'exit';

  return (
    <div
      data-testid="intro-overlay"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#070709] px-6 overflow-hidden transition-opacity duration-500 ease-out ${
        phase === 'exit' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Dynamic subtle background halo shifting from glacial blue to crimson */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(circle at 50% 45%, rgba(${visual.rgb.r}, ${visual.rgb.g}, ${visual.rgb.b}, 0.24) 0%, rgba(7,7,9,0) 56%)`,
        }}
      />

      {/* Skip control always immediately reachable */}
      <button
        type="button"
        onClick={onComplete}
        className="absolute top-6 right-6 z-20 rounded-lg border border-white/[0.12] px-4 py-2 text-xs font-medium text-[#C9CDD8] hover:border-white/30 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
      >
        Passer
      </button>

      {/* Center cinematic ECG sweep line */}
      <svg
        viewBox="0 0 1200 180"
        className="pointer-events-none absolute w-full max-w-5xl h-36 opacity-85"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="intro-ecg-grad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#1464F6" stopOpacity="0" />
            <stop offset="22%" stopColor="#1464F6" />
            <stop offset="52%" stopColor="#7E3AD6" />
            <stop offset="80%" stopColor="#E51538" />
            <stop offset="100%" stopColor="#E51538" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M0 90 L355 90 L378 76 L396 90 L432 90 L446 112 L468 20 L492 152 L512 90 L552 90 L574 68 L600 90 L664 90 L682 78 L698 90 L724 90 L738 110 L758 28 L780 144 L798 90 L842 90 L862 72 L886 90 L1200 90"
          fill="none"
          stroke="url(#intro-ecg-grad)"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="intro-ecg-path"
        />
      </svg>

      {/* Blooming Heart morphing from 0% blue to 100% red */}
      <div className="relative z-10 flex flex-col items-center">
        <div
          className={`relative flex items-center justify-center w-36 h-36 sm:w-44 sm:h-44 ${
            showHeart ? 'animate-intro-heart' : 'opacity-0 scale-50'
          }`}
        >
          <div
            className="pointer-events-none absolute inset-0 rounded-full border"
            style={{
              borderColor: `rgba(${visual.rgb.r}, ${visual.rgb.g}, ${visual.rgb.b}, 0.36)`,
            }}
          />
          <svg
            viewBox="0 0 240 220"
            className="w-28 h-28 sm:w-36 sm:h-36 overflow-visible"
            style={{
              filter: `drop-shadow(0 16px 34px rgba(${visual.rgb.r}, ${visual.rgb.g}, ${visual.rgb.b}, 0.48))`,
            }}
            aria-hidden="true"
          >
            <defs>
              <radialGradient id="intro-heart-grad" cx="35%" cy="28%" r="72%">
                <stop offset="0%" stopColor={visual.highlightHex} />
                <stop offset="50%" stopColor={visual.baseHex} />
                <stop offset="100%" stopColor={visual.deepHex} />
              </radialGradient>
              <linearGradient id="intro-heart-gloss" x1="0%" y1="0%" x2="80%" y2="100%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.48" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path
              d="M120 202 C102 184, 18 132, 18 72 C18 33, 49 10, 84 10 C105 10, 116 23, 120 35 C124 23, 135 10, 156 10 C191 10, 222 33, 222 72 C222 132, 138 184, 120 202 Z"
              fill="url(#intro-heart-grad)"
              stroke={visual.rimHex}
              strokeOpacity="0.7"
              strokeWidth="2"
            />
            <path
              d="M42 74 C40 46, 61 28, 86 28 C96 28, 104 32, 110 39 C96 37, 81 42, 68 55 C57 66, 51 82, 50 96 C45 89, 43 82, 42 74 Z"
              fill="url(#intro-heart-gloss)"
            />
          </svg>
        </div>

        {/* Wordmark reveal */}
        <div
          className={`mt-6 text-center transition-all duration-500 ease-out ${
            showTitle ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
          }`}
        >
          <h1 className="font-display text-5xl sm:text-6xl font-medium tracking-tight text-[#F5F5F7]">
            Pulsation
          </h1>
          <p className="mt-3 flex items-center justify-center gap-2.5 text-xs sm:text-sm text-[#9DA3B0] tabular-nums">
            <span className="text-[#6AC8FF]">0 % bleu</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono font-medium text-[#F5F5F7]">{percent} %</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#FF6876]">100 % rouge</span>
          </p>
        </div>
      </div>
    </div>
  );
}
