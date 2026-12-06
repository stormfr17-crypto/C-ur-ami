import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Volume2, VolumeX } from 'lucide-react';
import type { ActiveFocus, HeartDraft, ValidationErrors, WizardStep } from '../types/heart';
import { clampPercent, computeHeartVisualState } from '../utils/heartMath';
import { BeatingHeart } from './BeatingHeart';

interface WizardFlowProps {
  step: Exclude<WizardStep, 'result'>;
  draft: HeartDraft;
  errors: ValidationErrors;
  activeFocus: ActiveFocus;
  soundEnabled: boolean;
  isSubmitting: boolean;
  isEditing: boolean;
  submitError: string | null;
  onChangeDraft: (patch: Partial<HeartDraft>) => void;
  onChangeFocus: (focus: ActiveFocus) => void;
  onToggleSound: () => void;
  onNext: () => void;
  onBack: () => void;
  onJumpStep: (target: Exclude<WizardStep, 'result'>) => void;
}

const STEP_LIST: { id: Exclude<WizardStep, 'result'>; number: string; label: string }[] = [
  { id: 'name', number: '01', label: 'Prénom' },
  { id: 'people', number: '02', label: 'Pourcentages' },
  { id: 'reasons', number: '03', label: 'Pourquoi' },
];

export function WizardFlow({
  step,
  draft,
  errors,
  activeFocus,
  soundEnabled,
  isSubmitting,
  isEditing,
  submitError,
  onChangeDraft,
  onChangeFocus,
  onToggleSound,
  onNext,
  onBack,
  onJumpStep,
}: WizardFlowProps) {
  // On step 1 (before percentages are entered), gently sweep a preview pulse from blue to red
  const [ambientPercent, setAmbientPercent] = useState(72);

  useEffect(() => {
    if (step !== 'name') return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setAmbientPercent(75);
      return;
    }

    let rafId = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const elapsedSec = (now - start) / 1000;
      // Smooth slow cosine oscillation spanning 0% (pure blue) to 100% (pure red)
      const wave = (Math.sin(elapsedSec * 0.55) + 1) * 0.5;
      setAmbientPercent(Math.round(wave * 100));
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [step]);

  const currentStepIndex = STEP_LIST.findIndex((item) => item.id === step);

  const stagePercent =
    step === 'name'
      ? ambientPercent
      : activeFocus === 'loved'
        ? draft.lovedPercent
        : draft.leastPercent;

  const stageLabel =
    step === 'name'
      ? 'Aperçu en direct · 0 % bleu à 100 % rouge'
      : activeFocus === 'loved'
        ? 'La personne que tu aimes le plus'
        : 'La personne que tu aimes le moins';

  const stageName =
    step === 'name'
      ? draft.userName.trim()
        ? `Cœur de ${draft.userName.trim()}`
        : 'En attente de ton prénom'
      : activeFocus === 'loved'
        ? draft.lovedName.trim() || 'Sans prénom'
        : draft.leastName.trim() || 'Sans prénom';

  const lovedVisual = computeHeartVisualState(draft.lovedPercent);
  const leastVisual = computeHeartVisualState(draft.leastPercent);
  const stageVisual = computeHeartVisualState(stagePercent);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    onNext();
  };

  const handlePercentInput = (field: 'lovedPercent' | 'leastPercent', raw: string) => {
    if (raw === '') {
      onChangeDraft({ [field]: 0 });
      return;
    }
    const parsed = Number(raw);
    if (!Number.isNaN(parsed)) {
      onChangeDraft({ [field]: clampPercent(parsed) });
    }
  };

  return (
    <section className="mx-auto max-w-7xl px-4 sm:px-8 py-5 lg:py-7">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-stretch min-h-[calc(100vh-120px)]">
        {/* Left column: Editorial form progression */}
        <div className="lg:col-span-6 flex flex-col justify-between py-1 lg:py-3">
          <div>
            {/* Clean unboxed editorial step progression */}
            <nav aria-label="Étapes du questionnaire" className="mb-6">
              <ol className="flex items-center gap-6 text-xs sm:text-sm tabular-nums">
                {STEP_LIST.map((item, idx) => {
                  const isCurrent = item.id === step;
                  const isCompleted = idx < currentStepIndex;
                  return (
                    <li key={item.id} className="flex items-center gap-2">
                      {isCompleted ? (
                        <button
                          type="button"
                          onClick={() => onJumpStep(item.id)}
                          className="flex items-center gap-1.5 text-[#C9CDD8] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <span className="font-mono text-[#9DA3B0]">{item.number}.</span>
                          <span>{item.label}</span>
                        </button>
                      ) : (
                        <span
                          aria-current={isCurrent ? 'step' : undefined}
                          className={`flex items-center gap-1.5 whitespace-nowrap ${
                            isCurrent ? 'text-[#F5F5F7] font-medium' : 'text-[#636877]'
                          }`}
                        >
                          <span className="font-mono">{item.number}.</span>
                          <span>{item.label}</span>
                        </span>
                      )}
                      {idx < STEP_LIST.length - 1 && (
                        <span className="text-white/15 ml-2" aria-hidden="true">
                          /
                        </span>
                      )}
                    </li>
                  );
                })}
              </ol>
              <div className="mt-4 h-px w-full bg-white/[0.08] overflow-hidden">
                <div
                  className="h-full transition-transform duration-500 ease-out origin-left"
                  style={{
                    transform: `scaleX(${(currentStepIndex + 1) / STEP_LIST.length})`,
                    background: `linear-gradient(90deg, #1464F6 0%, ${stageVisual.baseHex} 100%)`,
                  }}
                />
              </div>
            </nav>

            <form onSubmit={handleSubmit} noValidate>
              {step === 'name' && (
                <div key="step-name" className="animate-panel-enter space-y-8">
                    <div className="space-y-4">
                      <p className="text-xs font-medium tracking-wide text-[#9DA3B0]">
                        Étape 1 sur 3
                      </p>
                      <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.35rem] font-medium leading-[1.06] tracking-tight text-[#F5F5F7]">
                        Entre ton prénom pour lancer la pulsation.
                      </h1>
                      <p className="max-w-lg text-[15px] leading-relaxed text-[#9DA3B0]">
                        Tu vas ensuite choisir la personne que tu aimes le plus et celle que tu
                        aimes le moins, doser leur pourcentage et expliquer pourquoi. Le cœur passe
                        du bleu glacial à 0 % au rouge ardent à 100 %.
                      </p>
                    </div>

                    <div className="max-w-md space-y-2.5 pt-2">
                      <label
                        htmlFor="user-name-input"
                        className="block text-sm font-medium text-[#E4E6EC]"
                      >
                        Ton prénom
                      </label>
                      <input
                        id="user-name-input"
                        type="text"
                        autoComplete="given-name"
                        autoFocus
                        maxLength={40}
                        placeholder="Ex. Clara, Yanis, Inès…"
                        value={draft.userName}
                        onChange={(e) => onChangeDraft({ userName: e.target.value })}
                        aria-invalid={Boolean(errors.userName)}
                        aria-describedby={errors.userName ? 'user-name-error' : undefined}
                        className="w-full rounded-xl border border-white/[0.12] bg-[#0F1014] px-4 py-4 text-lg font-medium text-[#F5F5F7] placeholder:text-[#5C6170] focus:border-white/50 focus:outline-none transition-colors"
                      />
                      {errors.userName && (
                        <p
                          id="user-name-error"
                          role="alert"
                          className="text-sm text-[#FF7A8A]"
                        >
                          {errors.userName}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-4 pt-2">
                      <button
                        type="submit"
                        className="inline-flex items-center gap-2.5 rounded-xl bg-[#F5F5F7] px-6 py-3.5 text-sm font-semibold text-[#070709] hover:bg-white transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <span>Continuer</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                </div>
              )}

              {step === 'people' && (
                <div key="step-people" className="animate-panel-enter space-y-4">
                    <div className="space-y-2">
                      <p className="text-xs font-medium tracking-wide text-[#9DA3B0]">
                        Étape 2 sur 3 · {draft.userName.trim()}
                      </p>
                      <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.5rem] font-medium leading-[1.08] tracking-tight text-[#F5F5F7]">
                        Qui fait battre ton cœur, {draft.userName.trim()} ?
                      </h1>
                      <p className="max-w-lg text-sm leading-relaxed text-[#9DA3B0]">
                        Règle librement chaque pourcentage de 0 % à 100 %. Touche une section pour
                        observer son battement en direct.
                      </p>
                    </div>

                    {/* Person loved most */}
                    <div
                      onMouseDown={() => onChangeFocus('loved')}
                      className={`rounded-2xl border p-4 sm:p-5 transition-colors ${
                        activeFocus === 'loved'
                          ? 'border-white/25 bg-[#121319]'
                          : 'border-white/[0.08] bg-[#0C0D11] hover:border-white/[0.15]'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-4 mb-3">
                        <label
                          htmlFor="loved-name-input"
                          className="text-sm font-medium text-[#F5F5F7]"
                        >
                          La personne que tu aimes le plus
                        </label>
                        <span
                          className="font-mono text-xs font-medium tabular-nums"
                          style={{ color: lovedVisual.highlightHex }}
                        >
                          {lovedVisual.label} · {lovedVisual.bpm} BPM
                        </span>
                      </div>

                      <input
                        id="loved-name-input"
                        type="text"
                        maxLength={48}
                        placeholder="Ex. Camille, Maman, Léo…"
                        value={draft.lovedName}
                        onFocus={() => onChangeFocus('loved')}
                        onChange={(e) => {
                          onChangeFocus('loved');
                          onChangeDraft({ lovedName: e.target.value });
                        }}
                        aria-invalid={Boolean(errors.lovedName)}
                        className="w-full rounded-xl border border-white/[0.10] bg-[#070709] px-4 py-3 text-base text-[#F5F5F7] placeholder:text-[#5C6170] focus:border-white/40 focus:outline-none transition-colors"
                      />
                      {errors.lovedName && (
                        <p role="alert" className="mt-2 text-xs text-[#FF7A8A]">
                          {errors.lovedName}
                        </p>
                      )}

                      <div className="mt-5 space-y-2.5">
                        <div className="flex items-center justify-between gap-4">
                          <label
                            htmlFor="loved-percent-range"
                            className="text-xs text-[#9DA3B0]"
                          >
                            Pourcentage d’amour
                          </label>
                          <div className="flex items-center gap-1.5">
                            <input
                              id="loved-percent-number"
                              type="number"
                              min={0}
                              max={100}
                              aria-label="Pourcentage exact pour la personne aimée le plus"
                              value={draft.lovedPercent}
                              onFocus={() => onChangeFocus('loved')}
                              onChange={(e) => {
                                onChangeFocus('loved');
                                handlePercentInput('lovedPercent', e.target.value);
                              }}
                              className="w-16 rounded-lg border border-white/[0.12] bg-[#070709] px-2 py-1 text-right font-mono text-sm font-semibold text-[#F5F5F7] tabular-nums focus:border-white/40 focus:outline-none"
                            />
                            <span className="font-mono text-sm text-[#9DA3B0]">%</span>
                          </div>
                        </div>
                        <input
                          id="loved-percent-range"
                          type="range"
                          min={0}
                          max={100}
                          value={draft.lovedPercent}
                          onFocus={() => onChangeFocus('loved')}
                          onChange={(e) => {
                            onChangeFocus('loved');
                            onChangeDraft({ lovedPercent: clampPercent(Number(e.target.value)) });
                          }}
                          style={{ ['--thumb-accent' as string]: lovedVisual.baseHex }}
                          className="spectrum-slider"
                        />
                        <div className="flex items-center justify-between text-[11px] font-mono text-[#7D8392] tabular-nums">
                          <span>0 % bleu</span>
                          <span>50 %</span>
                          <span>100 % rouge</span>
                        </div>
                      </div>
                    </div>

                    {/* Person loved least */}
                    <div
                      onMouseDown={() => onChangeFocus('least')}
                      className={`rounded-2xl border p-4 sm:p-5 transition-colors ${
                        activeFocus === 'least'
                          ? 'border-white/25 bg-[#121319]'
                          : 'border-white/[0.08] bg-[#0C0D11] hover:border-white/[0.15]'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-4 mb-3">
                        <label
                          htmlFor="least-name-input"
                          className="text-sm font-medium text-[#F5F5F7]"
                        >
                          La personne que tu aimes le moins
                        </label>
                        <span
                          className="font-mono text-xs font-medium tabular-nums"
                          style={{ color: leastVisual.highlightHex }}
                        >
                          {leastVisual.label} · {leastVisual.bpm} BPM
                        </span>
                      </div>

                      <input
                        id="least-name-input"
                        type="text"
                        maxLength={48}
                        placeholder="Ex. Lucas, mon voisin, mon ex…"
                        value={draft.leastName}
                        onFocus={() => onChangeFocus('least')}
                        onChange={(e) => {
                          onChangeFocus('least');
                          onChangeDraft({ leastName: e.target.value });
                        }}
                        aria-invalid={Boolean(errors.leastName)}
                        className="w-full rounded-xl border border-white/[0.10] bg-[#070709] px-4 py-3 text-base text-[#F5F5F7] placeholder:text-[#5C6170] focus:border-white/40 focus:outline-none transition-colors"
                      />
                      {errors.leastName && (
                        <p role="alert" className="mt-2 text-xs text-[#FF7A8A]">
                          {errors.leastName}
                        </p>
                      )}

                      <div className="mt-5 space-y-2.5">
                        <div className="flex items-center justify-between gap-4">
                          <label
                            htmlFor="least-percent-range"
                            className="text-xs text-[#9DA3B0]"
                          >
                            Pourcentage d’amour
                          </label>
                          <div className="flex items-center gap-1.5">
                            <input
                              id="least-percent-number"
                              type="number"
                              min={0}
                              max={100}
                              aria-label="Pourcentage exact pour la personne aimée le moins"
                              value={draft.leastPercent}
                              onFocus={() => onChangeFocus('least')}
                              onChange={(e) => {
                                onChangeFocus('least');
                                handlePercentInput('leastPercent', e.target.value);
                              }}
                              className="w-16 rounded-lg border border-white/[0.12] bg-[#070709] px-2 py-1 text-right font-mono text-sm font-semibold text-[#F5F5F7] tabular-nums focus:border-white/40 focus:outline-none"
                            />
                            <span className="font-mono text-sm text-[#9DA3B0]">%</span>
                          </div>
                        </div>
                        <input
                          id="least-percent-range"
                          type="range"
                          min={0}
                          max={100}
                          value={draft.leastPercent}
                          onFocus={() => onChangeFocus('least')}
                          onChange={(e) => {
                            onChangeFocus('least');
                            onChangeDraft({ leastPercent: clampPercent(Number(e.target.value)) });
                          }}
                          style={{ ['--thumb-accent' as string]: leastVisual.baseHex }}
                          className="spectrum-slider"
                        />
                        <div className="flex items-center justify-between text-[11px] font-mono text-[#7D8392] tabular-nums">
                          <span>0 % bleu</span>
                          <span>50 %</span>
                          <span>100 % rouge</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-4 pt-1">
                      <button
                        type="button"
                        onClick={onBack}
                        className="inline-flex items-center gap-2 rounded-xl border border-white/[0.12] px-5 py-3 text-sm font-medium text-[#E4E6EC] hover:border-white/30 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                        <span>Retour</span>
                      </button>

                      <button
                        type="submit"
                        className="inline-flex items-center gap-2.5 rounded-xl bg-[#F5F5F7] px-6 py-3 text-sm font-semibold text-[#070709] hover:bg-white transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <span>Continuer</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                </div>
              )}

              {step === 'reasons' && (
                <div key="step-reasons" className="animate-panel-enter space-y-5">
                    <div className="space-y-2">
                      <p className="text-xs font-medium tracking-wide text-[#9DA3B0]">
                        Étape 3 sur 3 · {draft.userName.trim()}
                      </p>
                      <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.5rem] font-medium leading-[1.08] tracking-tight text-[#F5F5F7]">
                        Confirme ton duo et explique pourquoi.
                      </h1>
                      <p className="max-w-lg text-[15px] leading-relaxed text-[#9DA3B0]">
                        Tes mots apparaîtront sous chaque cœur battant dans le bilan final.
                      </p>
                    </div>

                    {/* Loved person confirmation + Why */}
                    <div
                      onMouseDown={() => onChangeFocus('loved')}
                      className={`rounded-2xl border p-5 sm:p-6 transition-colors ${
                        activeFocus === 'loved'
                          ? 'border-white/25 bg-[#121319]'
                          : 'border-white/[0.08] bg-[#0C0D11] hover:border-white/[0.15]'
                      }`}
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
                        <span className="text-xs text-[#9DA3B0]">
                          Plus aimé(e) ·{' '}
                          <span className="font-semibold text-[#F5F5F7]">
                            {draft.lovedName.trim()}
                          </span>
                        </span>
                        <span
                          className="font-mono text-xs font-semibold tabular-nums"
                          style={{ color: lovedVisual.highlightHex }}
                        >
                          {draft.lovedPercent} % · {lovedVisual.label}
                        </span>
                      </div>

                      <label
                        htmlFor="loved-reason-textarea"
                        className="block text-sm font-medium text-[#F5F5F7] mb-2"
                      >
                        Pourquoi aimes-tu le plus {draft.lovedName.trim()} ?
                      </label>
                      <textarea
                        id="loved-reason-textarea"
                        rows={3}
                        maxLength={240}
                        placeholder="Parce que sa présence illumine chaque journée…"
                        value={draft.lovedReason}
                        onFocus={() => onChangeFocus('loved')}
                        onChange={(e) => {
                          onChangeFocus('loved');
                          onChangeDraft({ lovedReason: e.target.value });
                        }}
                        aria-invalid={Boolean(errors.lovedReason)}
                        className="w-full resize-none rounded-xl border border-white/[0.10] bg-[#070709] px-4 py-3 text-sm leading-relaxed text-[#F5F5F7] placeholder:text-[#5C6170] focus:border-white/40 focus:outline-none transition-colors"
                      />
                      <div className="mt-1.5 flex items-center justify-between gap-4">
                        {errors.lovedReason ? (
                          <p role="alert" className="text-xs text-[#FF7A8A]">
                            {errors.lovedReason}
                          </p>
                        ) : (
                          <span />
                        )}
                        <span className="font-mono text-[11px] text-[#6E7483] tabular-nums">
                          {draft.lovedReason.length}/240
                        </span>
                      </div>
                    </div>

                    {/* Least-loved person confirmation + Why */}
                    <div
                      onMouseDown={() => onChangeFocus('least')}
                      className={`rounded-2xl border p-5 sm:p-6 transition-colors ${
                        activeFocus === 'least'
                          ? 'border-white/25 bg-[#121319]'
                          : 'border-white/[0.08] bg-[#0C0D11] hover:border-white/[0.15]'
                      }`}
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
                        <span className="text-xs text-[#9DA3B0]">
                          Moins aimé(e) ·{' '}
                          <span className="font-semibold text-[#F5F5F7]">
                            {draft.leastName.trim()}
                          </span>
                        </span>
                        <span
                          className="font-mono text-xs font-semibold tabular-nums"
                          style={{ color: leastVisual.highlightHex }}
                        >
                          {draft.leastPercent} % · {leastVisual.label}
                        </span>
                      </div>

                      <label
                        htmlFor="least-reason-textarea"
                        className="block text-sm font-medium text-[#F5F5F7] mb-2"
                      >
                        Pourquoi aimes-tu le moins {draft.leastName.trim()} ?
                      </label>
                      <textarea
                        id="least-reason-textarea"
                        rows={3}
                        maxLength={240}
                        placeholder="Parce que je ne me sens jamais écouté(e)…"
                        value={draft.leastReason}
                        onFocus={() => onChangeFocus('least')}
                        onChange={(e) => {
                          onChangeFocus('least');
                          onChangeDraft({ leastReason: e.target.value });
                        }}
                        aria-invalid={Boolean(errors.leastReason)}
                        className="w-full resize-none rounded-xl border border-white/[0.10] bg-[#070709] px-4 py-3 text-sm leading-relaxed text-[#F5F5F7] placeholder:text-[#5C6170] focus:border-white/40 focus:outline-none transition-colors"
                      />
                      <div className="mt-1.5 flex items-center justify-between gap-4">
                        {errors.leastReason ? (
                          <p role="alert" className="text-xs text-[#FF7A8A]">
                            {errors.leastReason}
                          </p>
                        ) : (
                          <span />
                        )}
                        <span className="font-mono text-[11px] text-[#6E7483] tabular-nums">
                          {draft.leastReason.length}/240
                        </span>
                      </div>
                    </div>

                    {submitError && (
                      <p
                        role="alert"
                        className="rounded-xl border border-[#FF7A8A]/35 bg-[#2A1016]/60 px-4 py-2.5 text-xs text-[#FFB4BD]"
                      >
                        {submitError}
                      </p>
                    )}

                    <div className="flex items-center justify-between gap-4 pt-1">
                      <button
                        type="button"
                        onClick={onBack}
                        disabled={isSubmitting}
                        className="inline-flex items-center gap-2 rounded-xl border border-white/[0.12] px-5 py-3 text-sm font-medium text-[#E4E6EC] hover:border-white/30 hover:text-white disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                        <span>Retour</span>
                      </button>

                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="inline-flex items-center gap-2.5 rounded-xl bg-[#F5F5F7] px-6 py-3 text-sm font-semibold text-[#070709] hover:bg-white disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <span>
                          {isSubmitting
                            ? 'Enregistrement…'
                            : isEditing
                              ? 'Enregistrer les modifications'
                              : 'Révéler mon bilan'}
                        </span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                </div>
              )}
            </form>
          </div>

          <p className="mt-6 pt-4 border-t border-white/[0.06] text-xs text-[#6E7483]">
            Fonctionne 100 % sans serveur : enregistre ton bilan et partage son lien avec tes amis pour les réunir sur le mur.
          </p>
        </div>

        {/* Right column: Monumental live beating heart stage */}
        <div className="lg:col-span-6 flex">
          <div className="obsidian-grain relative flex w-full flex-col items-center justify-between rounded-3xl border border-white/[0.08] bg-[#0B0C10] p-6 sm:p-8 min-h-[440px] lg:min-h-[560px]">
            {/* Top utility bar inside stage: quiet audio toggle */}
            <div className="flex w-full items-center justify-between gap-4">
              <span className="text-xs text-[#7D8392] tabular-nums">
                {step === 'name'
                  ? 'Échelle 0 % – 100 %'
                  : activeFocus === 'loved'
                    ? 'Pouls 1 / 2'
                    : 'Pouls 2 / 2'}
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

            {/* The Living Beating Heart */}
            <div className="my-4 w-full flex justify-center">
              <BeatingHeart
                testId="stage-heart"
                percent={stagePercent}
                size="lg"
                subjectLabel={stageLabel}
                subjectName={stageName}
              />
            </div>

            {/* Bottom contextual stage control */}
            <div className="w-full max-w-sm">
              {step === 'name' ? (
                <div className="space-y-2">
                  <div className="h-1.5 w-full rounded-full bg-gradient-to-r from-[#1464F6] via-[#7E3AD6] to-[#E51538] relative">
                    <span
                      className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-3.5 w-3.5 rounded-full bg-[#F5F5F7] shadow"
                      style={{ left: `${stagePercent}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono text-[#7D8392] tabular-nums">
                    <span>0 % · Bleu glacial</span>
                    <span>100 % · Rouge ardent</span>
                  </div>
                </div>
              ) : (
                <div
                  role="tablist"
                  aria-label="Choisir le cœur affiché"
                  className="grid grid-cols-2 gap-1 rounded-xl bg-[#070709] p-1 border border-white/[0.08]"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeFocus === 'loved'}
                    onClick={() => onChangeFocus('loved')}
                    className={`rounded-lg px-3 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap truncate tabular-nums ${
                      activeFocus === 'loved'
                        ? 'bg-[#1A1C24] text-[#F5F5F7]'
                        : 'text-[#8C92A1] hover:text-[#F5F5F7]'
                    }`}
                  >
                    Plus aimé · {draft.lovedPercent} %
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeFocus === 'least'}
                    onClick={() => onChangeFocus('least')}
                    className={`rounded-lg px-3 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap truncate tabular-nums ${
                      activeFocus === 'least'
                        ? 'bg-[#1A1C24] text-[#F5F5F7]'
                        : 'text-[#8C92A1] hover:text-[#F5F5F7]'
                    }`}
                  >
                    Moins aimé · {draft.leastPercent} %
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
