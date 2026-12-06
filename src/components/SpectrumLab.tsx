import { Volume2, VolumeX } from 'lucide-react';
import { clampPercent, computeHeartVisualState } from '../utils/heartMath';
import { BeatingHeart } from './BeatingHeart';

interface SpectrumLabProps {
  percent: number;
  soundEnabled: boolean;
  onChangePercent: (value: number) => void;
  onToggleSound: () => void;
}

const PRESET_STOPS = [
  { value: 0, label: '0 % · Glacial' },
  { value: 25, label: '25 % · Frais' },
  { value: 50, label: '50 % · Nuancé' },
  { value: 75, label: '75 % · Chaleureux' },
  { value: 100, label: '100 % · Fusionnel' },
];

export function SpectrumLab({
  percent,
  soundEnabled,
  onChangePercent,
  onToggleSound,
}: SpectrumLabProps) {
  const visual = computeHeartVisualState(percent);

  return (
    <section className="animate-panel-enter mx-auto max-w-7xl px-4 sm:px-8 py-10 lg:py-14">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
        {/* Left: Controls & thermal specs */}
        <div className="lg:col-span-5 flex flex-col justify-between py-2">
          <div className="space-y-6">
            <div className="space-y-3">
              <p className="text-xs font-medium text-[#9DA3B0]">Exploration libre</p>
              <h1 className="font-display text-4xl sm:text-5xl font-medium leading-[1.08] tracking-tight text-[#F5F5F7]">
                Nuancier du cœur
              </h1>
              <p className="text-[15px] leading-relaxed text-[#9DA3B0]">
                Fais glisser le curseur pour voir le cœur passer du bleu pur à 0 % jusqu’au rouge
                le plus intense à 100 %, tandis que son rythme s’accélère.
              </p>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#0B0C10] p-6 space-y-5">
              <div className="flex items-baseline justify-between gap-4">
                <label htmlFor="lab-slider" className="text-sm font-medium text-[#F5F5F7]">
                  Intensité
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    id="lab-percent-number"
                    type="number"
                    min={0}
                    max={100}
                    aria-label="Pourcentage exact du nuancier"
                    value={percent}
                    onChange={(e) => {
                      const val = e.target.value === '' ? 0 : Number(e.target.value);
                      if (!Number.isNaN(val)) onChangePercent(clampPercent(val));
                    }}
                    className="w-16 rounded-lg border border-white/[0.12] bg-[#070709] px-2 py-1 text-right font-mono text-sm font-semibold text-[#F5F5F7] tabular-nums focus:border-white/40 focus:outline-none"
                  />
                  <span className="font-mono text-sm text-[#9DA3B0]">%</span>
                </div>
              </div>

              <input
                id="lab-slider"
                type="range"
                min={0}
                max={100}
                value={percent}
                onChange={(e) => onChangePercent(clampPercent(Number(e.target.value)))}
                style={{ ['--thumb-accent' as string]: visual.baseHex }}
                className="spectrum-slider"
              />

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
                {PRESET_STOPS.map((stop) => {
                  const active = percent === stop.value;
                  return (
                    <button
                      key={stop.value}
                      type="button"
                      onClick={() => onChangePercent(stop.value)}
                      className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                        active
                          ? 'border-white/40 bg-[#1B1D26] text-[#F5F5F7]'
                          : 'border-white/[0.08] bg-[#070709] text-[#9DA3B0] hover:border-white/20 hover:text-white'
                      }`}
                    >
                      {stop.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Clean unboxed reading specs */}
            <dl className="grid grid-cols-3 gap-4 border-t border-white/[0.08] pt-6 tabular-nums">
              <div>
                <dt className="text-xs text-[#7D8392]">État</dt>
                <dd className="mt-1 text-base font-medium text-[#F5F5F7]">{visual.label}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#7D8392]">Rythme</dt>
                <dd className="mt-1 font-mono text-base font-medium text-[#F5F5F7]">
                  {visual.bpm} BPM
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#7D8392]">Teinte</dt>
                <dd className="mt-1 flex items-center gap-2 font-mono text-sm font-medium text-[#F5F5F7] uppercase">
                  <span
                    className="h-3 w-3 rounded-sm border border-white/20 shrink-0"
                    style={{ backgroundColor: visual.baseHex }}
                    aria-hidden="true"
                  />
                  <span>{visual.baseHex}</span>
                </dd>
              </div>
            </dl>
            <p className="text-sm leading-relaxed text-[#9DA3B0]">{visual.description}</p>
          </div>
        </div>

        {/* Right: Monumental interactive heart */}
        <div className="lg:col-span-7 flex">
          <div className="obsidian-grain relative flex w-full flex-col items-center justify-between rounded-3xl border border-white/[0.08] bg-[#0B0C10] p-6 sm:p-10 min-h-[480px] lg:min-h-[580px]">
            <div className="flex w-full items-center justify-between gap-4">
              <span className="text-xs font-mono text-[#7D8392] tabular-nums">
                RGB({visual.rgb.r}, {visual.rgb.g}, {visual.rgb.b})
              </span>
              <button
                type="button"
                onClick={onToggleSound}
                aria-pressed={soundEnabled}
                aria-label={soundEnabled ? 'Couper le son du battement' : 'Activer le son du battement'}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.10] bg-[#070709]/80 px-3 py-1.5 text-xs font-medium text-[#C9CDD8] hover:border-white/25 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                {soundEnabled ? (
                  <>
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Son actif</span>
                  </>
                ) : (
                  <>
                    <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Son muet</span>
                  </>
                )}
              </button>
            </div>

            <BeatingHeart testId="lab-heart" percent={percent} size="lg" />

            <div className="w-full max-w-md flex items-center justify-between text-[11px] font-mono text-[#7D8392] tabular-nums">
              <span>#1464F6 · 0 %</span>
              <span>#7E3AD6 · 50 %</span>
              <span>#E51538 · 100 %</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
