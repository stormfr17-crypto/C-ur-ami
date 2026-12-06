import type { AppView } from '../types/heart';

interface TopBarProps {
  activeView: AppView;
  publicCount: number;
  onSelectView: (view: AppView) => void;
  onReplayIntro: () => void;
  onResetNew: () => void;
}

export function TopBar({
  activeView,
  publicCount,
  onSelectView,
  onReplayIntro,
  onResetNew,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#070709]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2.5 sm:gap-8 px-3 sm:px-8">
        {/* Zone 1: Single-element brand wordmark */}
        <button
          type="button"
          onClick={() => onSelectView('wizard')}
          className="font-display text-lg sm:text-xl font-medium tracking-tight text-[#F5F5F7] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Pulsation
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Navigation principale"
          className="flex items-center gap-3 sm:gap-7 text-[11px] sm:text-sm font-medium overflow-x-auto"
        >
          <button
            type="button"
            onClick={() => onSelectView('wizard')}
            className={`relative py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeView === 'wizard'
                ? 'text-[#F5F5F7]'
                : 'text-[#9DA3B0] hover:text-[#F5F5F7]'
            }`}
          >
            Questionnaire
            {activeView === 'wizard' && (
              <span className="absolute inset-x-0 -bottom-0.5 h-px bg-[#F5F5F7]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onSelectView('public')}
            className={`relative py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
              activeView === 'public'
                ? 'text-[#F5F5F7]'
                : 'text-[#9DA3B0] hover:text-[#F5F5F7]'
            }`}
          >
            Mur public{publicCount > 0 ? ` (${publicCount})` : ''}
            {activeView === 'public' && (
              <span className="absolute inset-x-0 -bottom-0.5 h-px bg-[#F5F5F7]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onSelectView('lab')}
            className={`relative py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeView === 'lab'
                ? 'text-[#F5F5F7]'
                : 'text-[#9DA3B0] hover:text-[#F5F5F7]'
            }`}
          >
            Nuancier
            {activeView === 'lab' && (
              <span className="absolute inset-x-0 -bottom-0.5 h-px bg-[#F5F5F7]" />
            )}
          </button>

          <button
            type="button"
            onClick={onReplayIntro}
            className="hidden sm:inline-block py-1 text-[#9DA3B0] hover:text-[#F5F5F7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Intro
          </button>
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onResetNew}
            className="rounded-lg bg-[#F5F5F7] px-3.5 sm:px-4 py-2 text-xs font-semibold text-[#070709] hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Participer
          </button>
        </div>
      </div>
    </header>
  );
}
