import { useEffect, useId, useMemo, useRef } from 'react';
import { computeHeartVisualState, sampleEcgWave } from '../utils/heartMath';

interface BeatingHeartProps {
  percent: number;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  subjectLabel?: string;
  subjectName?: string;
  showEcg?: boolean;
  showReadout?: boolean;
  testId?: string;
  className?: string;
}

const PARTICLES = [
  { id: 0, left: '22%', top: '46%', size: 4, delay: '0s', duration: '3.6s', drift: '-12px' },
  { id: 1, left: '34%', top: '62%', size: 3, delay: '0.9s', duration: '4.2s', drift: '10px' },
  { id: 2, left: '50%', top: '34%', size: 4, delay: '1.6s', duration: '3.4s', drift: '-6px' },
  { id: 3, left: '66%', top: '58%', size: 3, delay: '0.4s', duration: '4.6s', drift: '14px' },
  { id: 4, left: '78%', top: '44%', size: 4, delay: '2.1s', duration: '3.8s', drift: '8px' },
  { id: 5, left: '44%', top: '70%', size: 2.5, delay: '2.7s', duration: '4.0s', drift: '-10px' },
  { id: 6, left: '58%', top: '66%', size: 2.5, delay: '1.2s', duration: '3.9s', drift: '12px' },
];

const SIZE_MAP = {
  xs: { box: 'w-24 h-24', svg: 'w-16 h-16', ring: 'w-20 h-20', ecgHeight: 28 },
  sm: { box: 'w-44 h-44', svg: 'w-32 h-32', ring: 'w-36 h-36', ecgHeight: 42 },
  md: { box: 'w-60 h-60 sm:w-64 sm:h-64', svg: 'w-44 h-44 sm:w-48 sm:h-48', ring: 'w-52 h-52 sm:w-56 sm:h-56', ecgHeight: 48 },
  lg: { box: 'w-72 h-72 sm:w-88 sm:h-88', svg: 'w-52 h-52 sm:w-64 sm:h-64', ring: 'w-64 h-64 sm:w-76 sm:h-76', ecgHeight: 54 },
};

export function BeatingHeart({
  percent,
  size = 'lg',
  subjectLabel,
  subjectName,
  showEcg = true,
  showReadout = true,
  testId,
  className = '',
}: BeatingHeartProps) {
  const uid = useId().replace(/:/g, '');
  const visual = useMemo(() => computeHeartVisualState(percent), [percent]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const visualRef = useRef(visual);
  visualRef.current = visual;

  // Live scrolling ECG waveform canvas (throttled smoothly, respects reduced motion)
  useEffect(() => {
    if (!showEcg) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let lastTime = performance.now();
    let phaseCursor = 0;

    const draw = (now: number) => {
      const dt = Math.min(0.08, (now - lastTime) / 1000);
      lastTime = now;

      const v = visualRef.current;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(120, Math.round(rect.width));
      const height = Math.max(36, Math.round(rect.height));

      if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
        canvas.width = width * dpr;
        canvas.height = height * dpr;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      const beatsPerSecond = v.bpm / 60;
      if (!prefersReduced) {
        phaseCursor = (phaseCursor + dt * beatsPerSecond * 0.72) % 1000;
      }

      const midY = height * 0.56;
      const maxAmp = height * 0.41;

      // Quiet baseline reference rule
      ctx.beginPath();
      ctx.moveTo(0, midY);
      ctx.lineTo(width, midY);
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Waveform with soft horizontal fade edges
      const lineGrad = ctx.createLinearGradient(0, 0, width, 0);
      lineGrad.addColorStop(0, `rgba(${v.rgb.r}, ${v.rgb.g}, ${v.rgb.b}, 0)`);
      lineGrad.addColorStop(0.18, `rgba(${v.rgb.r}, ${v.rgb.g}, ${v.rgb.b}, 0.55)`);
      lineGrad.addColorStop(0.84, v.highlightHex);
      lineGrad.addColorStop(1, `rgba(${v.rgb.r}, ${v.rgb.g}, ${v.rgb.b}, 0)`);

      ctx.beginPath();
      const cyclesAcross = 2.4;
      const step = 2;
      for (let x = 0; x <= width; x += step) {
        const normX = x / width;
        const sample = sampleEcgWave(normX * cyclesAcross - phaseCursor, v.percent);
        const y = midY - sample * maxAmp;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = lineGrad;
      ctx.lineWidth = 2;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.restore();

      if (!prefersReduced) {
        rafId = window.requestAnimationFrame(draw);
      }
    };

    rafId = window.requestAnimationFrame(draw);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [showEcg]);

  const dims = SIZE_MAP[size];

  const beatVars = {
    '--beat-duration': `${visual.beatDurationMs}ms`,
    '--beat-peak-1': String(visual.beatPeakPrimary),
    '--beat-peak-2': String(visual.beatPeakSecondary),
    '--ripple-opacity': String(visual.rippleOpacity),
  } as React.CSSProperties;

  return (
    <div
      data-testid={testId}
      data-percent={visual.percent}
      data-hex={visual.baseHex}
      data-bpm={visual.bpm}
      data-tier={visual.label}
      className={`flex flex-col items-center justify-center select-none ${className}`}
    >
      {(subjectLabel || subjectName) && (
        <div className="mb-3 text-center">
          {subjectLabel && (
            <p className="text-xs font-medium tracking-wide text-[#9DA3B0]">{subjectLabel}</p>
          )}
          {subjectName && (
            <p className="mt-0.5 font-display text-xl font-medium text-[#F5F5F7] truncate max-w-[260px]">
              {subjectName}
            </p>
          )}
        </div>
      )}

      {/* Living Heart Visual Stage */}
      <div
        className={`relative flex items-center justify-center ${dims.box}`}
        style={beatVars}
        aria-label={`Cœur battant à ${visual.percent} pour cent, état ${visual.label}, ${visual.bpm} battements par minute`}
        role="img"
      >
        {/* Restrained ambient radial halo reflecting exact heart color */}
        <div
          className="pointer-events-none absolute inset-0 rounded-full transition-colors duration-300"
          style={{
            background: `radial-gradient(circle, ${visual.glowRgba} 0%, rgba(7,7,9,0) 68%)`,
          }}
        />

        {/* Delicate concentric pulse wave rings */}
        <div
          className={`heart-ripple pointer-events-none absolute rounded-full border ${dims.ring}`}
          style={{ borderColor: `rgba(${visual.rgb.r}, ${visual.rgb.g}, ${visual.rgb.b}, 0.55)` }}
        />
        <div
          className={`heart-ripple-delayed pointer-events-none absolute rounded-full border ${dims.ring}`}
          style={{ borderColor: `rgba(${visual.rgb.r}, ${visual.rgb.g}, ${visual.rgb.b}, 0.30)` }}
        />

        {/* Subtle geometric hairline calibration circle */}
        <div
          className={`pointer-events-none absolute rounded-full border border-white/[0.06] ${dims.ring}`}
        />

        {/* Drifting frost sparks (blue/cold) or rising embers (red/warm) */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-full">
          {PARTICLES.map((pt) => (
            <span
              key={pt.id}
              className="absolute rounded-full"
              style={{
                left: pt.left,
                top: pt.top,
                width: `${pt.size}px`,
                height: `${pt.size}px`,
                backgroundColor: visual.particleMode === 'frost' ? '#BAE6FD' : visual.highlightHex,
                opacity: 0,
                ['--drift-x' as string]: pt.drift,
                animation: `${
                  visual.particleMode === 'frost' ? 'particle-drift-down' : 'particle-float-up'
                } ${pt.duration} linear ${pt.delay} infinite`,
              }}
            />
          ))}
        </div>

        {/* Sculptural multi-layered volumetric heart SVG */}
        <svg
          viewBox="0 0 240 220"
          className={`heart-beating relative z-10 overflow-visible ${dims.svg}`}
          style={{
            filter: `drop-shadow(0 18px 34px rgba(${visual.rgb.r}, ${visual.rgb.g}, ${visual.rgb.b}, 0.38))`,
          }}
          aria-hidden="true"
        >
          <defs>
            {/* Primary volumetric radial gradient */}
            <radialGradient id={`heart-body-${uid}`} cx="36%" cy="28%" r="72%" fx="32%" fy="24%">
              <stop offset="0%" stopColor={visual.highlightHex} />
              <stop offset="46%" stopColor={visual.baseHex} />
              <stop offset="100%" stopColor={visual.deepHex} />
            </radialGradient>

            {/* Secondary warm/cool inner core pulse */}
            <radialGradient id={`heart-core-${uid}`} cx="50%" cy="48%" r="44%">
              <stop offset="0%" stopColor={visual.rimHex} stopOpacity="0.46" />
              <stop offset="65%" stopColor={visual.baseHex} stopOpacity="0.08" />
              <stop offset="100%" stopColor={visual.deepHex} stopOpacity="0" />
            </radialGradient>

            {/* Crisp diagonal rim lighting */}
            <linearGradient id={`heart-rim-${uid}`} x1="12%" y1="6%" x2="88%" y2="96%">
              <stop offset="0%" stopColor={visual.rimHex} stopOpacity="0.9" />
              <stop offset="42%" stopColor={visual.highlightHex} stopOpacity="0.32" />
              <stop offset="100%" stopColor={visual.deepHex} stopOpacity="0.7" />
            </linearGradient>

            {/* Sculpted glass highlight on upper-left lobe */}
            <linearGradient id={`heart-gloss-${uid}`} x1="0%" y1="0%" x2="80%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.52" />
              <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.10" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
            </linearGradient>

            {/* Soft internal lower-right facet shadow */}
            <linearGradient id={`heart-shade-${uid}`} x1="25%" y1="15%" x2="90%" y2="90%">
              <stop offset="0%" stopColor="#000000" stopOpacity="0" />
              <stop offset="100%" stopColor="#000000" stopOpacity="0.34" />
            </linearGradient>

            <clipPath id={`heart-clip-${uid}`}>
              <path d="M120 202 C102 184, 18 132, 18 72 C18 33, 49 10, 84 10 C105 10, 116 23, 120 35 C124 23, 135 10, 156 10 C191 10, 222 33, 222 72 C222 132, 138 184, 120 202 Z" />
            </clipPath>
          </defs>

          {/* Main sculpted heart silhouette */}
          <path
            d="M120 202 C102 184, 18 132, 18 72 C18 33, 49 10, 84 10 C105 10, 116 23, 120 35 C124 23, 135 10, 156 10 C191 10, 222 33, 222 72 C222 132, 138 184, 120 202 Z"
            fill={`url(#heart-body-${uid})`}
            stroke={`url(#heart-rim-${uid})`}
            strokeWidth="2.2"
          />

          <g clipPath={`url(#heart-clip-${uid})`}>
            {/* Subtle facet split down the center for sculptural jewelry depth */}
            <path
              d="M120 30 C128 84, 132 140, 120 204 L232 204 L232 0 L120 0 Z"
              fill={`url(#heart-shade-${uid})`}
            />

            {/* Inner glowing chamber */}
            <ellipse cx="120" cy="100" rx="68" ry="62" fill={`url(#heart-core-${uid})`} />

            {/* Delicate sculptural specular curve — left lobe */}
            <path
              d="M42 74 C40 46, 61 28, 86 28 C96 28, 104 32, 110 39 C96 37, 81 42, 68 55 C57 66, 51 82, 50 96 C45 89, 43 82, 42 74 Z"
              fill={`url(#heart-gloss-${uid})`}
            />

            {/* Subtle secondary rim shimmer — right lobe */}
            <path
              d="M158 26 C181 26, 200 41, 204 64 C194 48, 179 38, 160 36 C151 35, 143 38, 136 44 C142 32, 149 26, 158 26 Z"
              fill="#FFFFFF"
              fillOpacity="0.18"
            />

            {/* Delicate geometric frost facets visible when temperature is near 0% */}
            {visual.percent <= 32 && (
              <g
                stroke="#E0F2FE"
                strokeWidth="0.9"
                strokeOpacity={((32 - visual.percent) / 32) * 0.25}
                fill="none"
              >
                <path d="M120 44 L96 84 L120 124 L144 84 Z" />
                <path d="M62 76 L96 84 L82 132" />
                <path d="M178 76 L144 84 L158 132" />
                <path d="M120 124 L120 176" />
              </g>
            )}
          </g>
        </svg>
      </div>

      {/* Live scrolling ECG line */}
      {showEcg && (
        <div className="w-full max-w-[260px] mt-1">
          <canvas
            ref={canvasRef}
            className="w-full block"
            style={{ height: `${dims.ecgHeight}px` }}
            aria-hidden="true"
          />
        </div>
      )}

      {/* Clean unboxed tabular readout */}
      {showReadout && (
        <div className="mt-2 text-center">
          <div
            className="font-mono text-3xl sm:text-4xl font-semibold tracking-tight tabular-nums transition-colors duration-200"
            style={{ color: visual.highlightHex }}
          >
            {visual.percent} %
          </div>
          <div className="mt-1.5 flex items-center justify-center gap-2 text-xs text-[#9DA3B0] tabular-nums">
            <span className="text-[#E4E6EC] font-medium">{visual.label}</span>
            <span aria-hidden="true">·</span>
            <span>{visual.bpm} BPM</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono uppercase">{visual.baseHex}</span>
          </div>
        </div>
      )}
    </div>
  );
}
