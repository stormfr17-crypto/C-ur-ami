/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { IntroAnimation } from './components/IntroAnimation';
import { PublicWallView } from './components/PublicWallView';
import { SpectrumLab } from './components/SpectrumLab';
import { TopBar } from './components/TopBar';
import { VerdictView } from './components/VerdictView';
import { WizardFlow } from './components/WizardFlow';
import type {
  ActiveFocus,
  AppView,
  HeartDraft,
  HeartVerdict,
  ValidationErrors,
  WizardStep,
} from './types/heart';
import { heartbeatAudio } from './utils/heartbeatAudio';
import {
  clampPercent,
  getHeartbeatBpm,
  hasErrors,
  validateNameStep,
  validatePeopleStep,
  validateReasonsStep,
} from './utils/heartMath';
import { decodeShareInput, mergeVerdicts } from './utils/shareCodec';
import { loadVerdicts, persistVerdicts } from './utils/storage';

const INITIAL_DRAFT: HeartDraft = {
  userName: '',
  lovedName: '',
  lovedPercent: 90,
  lovedReason: '',
  leastName: '',
  leastPercent: 10,
  leastReason: '',
};

interface BootstrapState {
  verdicts: HeartVerdict[];
  initialView: AppView;
  skipIntro: boolean;
  banner: string | null;
}

function buildImportBanner(added: number, updated: number, totalIncoming: number): string {
  if (added > 0 && updated > 0) {
    return `${added} ajouté(s) et ${updated} mis à jour sur le mur.`;
  }
  if (added === 1) {
    return '1 nouveau bilan a été ajouté au mur.';
  }
  if (added > 1) {
    return `${added} nouveaux bilans ont été ajoutés au mur.`;
  }
  if (updated > 0) {
    return `${updated} bilan(s) mis à jour sur le mur.`;
  }
  if (totalIncoming > 0) {
    return 'Ces bilans sont déjà présents sur le mur.';
  }
  return '';
}

function computeBootstrapState(): BootstrapState {
  const stored = loadVerdicts();
  if (typeof window === 'undefined') {
    return { verdicts: stored, initialView: 'wizard', skipIntro: false, banner: null };
  }

  const params = new URLSearchParams(window.location.search);
  const hash = window.location.hash || '';
  const hasShareHash = hash.startsWith('#add=') || hash.startsWith('#wall=');

  if (hasShareHash) {
    const decoded = decodeShareInput(hash);
    if (decoded.verdicts.length > 0) {
      const { merged, addedCount, updatedCount } = mergeVerdicts(stored, decoded.verdicts);
      persistVerdicts(merged);
      const banner = buildImportBanner(addedCount, updatedCount, decoded.verdicts.length);
      return {
        verdicts: merged,
        initialView: 'public',
        skipIntro: true,
        banner: banner || null,
      };
    }
    return {
      verdicts: stored,
      initialView: 'public',
      skipIntro: true,
      banner: 'Le lien partagé semblait incomplet ou invalide.',
    };
  }

  const viewParam = params.get('view');
  const initialView: AppView =
    viewParam === 'public' ? 'public' : viewParam === 'lab' ? 'lab' : 'wizard';
  const skipIntro = params.get('autostart') === '1' || viewParam === 'public';
  return { verdicts: stored, initialView, skipIntro, banner: null };
}

export default function App() {
  const boot = useMemo(() => computeBootstrapState(), []);
  const [showIntro, setShowIntro] = useState<boolean>(() => !boot.skipIntro);
  const [activeView, setActiveView] = useState<AppView>(() => boot.initialView);
  const [step, setStep] = useState<WizardStep>('name');
  const [draft, setDraft] = useState<HeartDraft>(INITIAL_DRAFT);
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [activeFocus, setActiveFocus] = useState<ActiveFocus>('loved');
  const [currentVerdict, setCurrentVerdict] = useState<HeartVerdict | null>(null);
  const [editingVerdictId, setEditingVerdictId] = useState<string | null>(null);
  const [verdicts, setVerdicts] = useState<HeartVerdict[]>(() => boot.verdicts);
  const [bannerMessage, setBannerMessage] = useState<string | null>(() => boot.banner);
  const [labPercent, setLabPercent] = useState<number>(65);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);

  // Clean up one-time #add= hash after import while keeping #wall= shareable if desired
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.location.hash.startsWith('#add=')) {
      const url = new URL(window.location.href);
      url.hash = '';
      url.searchParams.set('view', 'public');
      window.history.replaceState({}, '', `${url.pathname}${url.search}`);
    }
  }, []);

  // Also absorb incoming #add= / #wall= links pasted into the address bar during an open session
  useEffect(() => {
    const onHashChange = () => {
      const hash = window.location.hash || '';
      if (!hash.startsWith('#add=') && !hash.startsWith('#wall=')) return;
      const decoded = decodeShareInput(hash);
      if (decoded.verdicts.length === 0) {
        setBannerMessage('Le lien partagé semblait incomplet ou invalide.');
        setActiveView('public');
        return;
      }
      setVerdicts((prev) => {
        const { merged, addedCount, updatedCount } = mergeVerdicts(prev, decoded.verdicts);
        persistVerdicts(merged);
        setBannerMessage(
          buildImportBanner(addedCount, updatedCount, decoded.verdicts.length) || null
        );
        return merged;
      });
      setShowIntro(false);
      setActiveView('public');
    };

    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const syncUrlView = useCallback((view: AppView) => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    url.hash = '';
    if (view === 'wizard') url.searchParams.delete('view');
    else url.searchParams.set('view', view);
    window.history.replaceState({}, '', `${url.pathname}${url.search}`);
  }, []);

  const handleSelectView = useCallback(
    (view: AppView) => {
      setActiveView(view);
      syncUrlView(view);
      if (view === 'wizard' && step === 'result' && !currentVerdict) {
        setStep('name');
      }
    },
    [currentVerdict, step, syncUrlView]
  );

  // Sync optional synthesized lub-dub audio with the active heart percentage
  const audioPercent =
    activeView === 'lab'
      ? labPercent
      : activeView === 'wizard' && step === 'result' && currentVerdict
        ? activeFocus === 'loved'
          ? currentVerdict.loved.percent
          : currentVerdict.least.percent
        : step === 'name'
          ? 70
          : activeFocus === 'loved'
            ? draft.lovedPercent
            : draft.leastPercent;

  useEffect(() => {
    if (!soundEnabled || showIntro) {
      heartbeatAudio.stop();
      return;
    }
    heartbeatAudio.update(getHeartbeatBpm(audioPercent), audioPercent);
  }, [audioPercent, soundEnabled, showIntro]);

  useEffect(() => {
    return () => heartbeatAudio.stop();
  }, []);

  const handleToggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      if (next) {
        heartbeatAudio.start(getHeartbeatBpm(audioPercent), audioPercent);
      } else {
        heartbeatAudio.stop();
      }
      return next;
    });
  }, [audioPercent]);

  const handleCompleteIntro = useCallback(() => {
    setShowIntro(false);
  }, []);

  const handleChangeDraft = useCallback((patch: Partial<HeartDraft>) => {
    setDraft((prev) => ({ ...prev, ...patch }));
    setErrors((prev) => {
      if (Object.keys(prev).length === 0) return prev;
      const next = { ...prev };
      for (const key of Object.keys(patch) as (keyof ValidationErrors)[]) {
        delete next[key];
      }
      return next;
    });
  }, []);

  const handleNextStep = useCallback(() => {
    if (step === 'name') {
      const validation = validateNameStep(draft.userName);
      if (hasErrors(validation)) {
        setErrors(validation);
        return;
      }
      setErrors({});
      setActiveFocus('loved');
      setStep('people');
      return;
    }

    if (step === 'people') {
      const validation = validatePeopleStep(draft);
      if (hasErrors(validation)) {
        setErrors(validation);
        return;
      }
      setErrors({});
      setActiveFocus('loved');
      setStep('reasons');
      return;
    }

    if (step === 'reasons') {
      const validation = validateReasonsStep(draft);
      if (hasErrors(validation)) {
        setErrors(validation);
        return;
      }
      setErrors({});

      const record: HeartVerdict = {
        id:
          editingVerdictId ||
          (typeof crypto !== 'undefined' && crypto.randomUUID
            ? crypto.randomUUID()
            : `v-${Date.now()}`),
        userName: draft.userName.trim(),
        createdAt: new Date().toISOString(),
        loved: {
          name: draft.lovedName.trim(),
          percent: clampPercent(draft.lovedPercent),
          reason: draft.lovedReason.trim(),
        },
        least: {
          name: draft.leastName.trim(),
          percent: clampPercent(draft.leastPercent),
          reason: draft.leastReason.trim(),
        },
      };

      setCurrentVerdict(record);
      setEditingVerdictId(record.id);
      setVerdicts((prev) => {
        const filtered = prev.filter((item) => item.id !== record.id);
        const updated = [record, ...filtered].slice(0, 30);
        persistVerdicts(updated);
        return updated;
      });
      setStep('result');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [draft, editingVerdictId, step]);

  const handleBackStep = useCallback(() => {
    setErrors({});
    if (step === 'people') setStep('name');
    else if (step === 'reasons') setStep('people');
    else if (step === 'result') setStep('reasons');
  }, [step]);

  const handleResetNew = useCallback(() => {
    setDraft(INITIAL_DRAFT);
    setErrors({});
    setCurrentVerdict(null);
    setEditingVerdictId(null);
    setActiveFocus('loved');
    setStep('name');
    setActiveView('wizard');
    syncUrlView('wizard');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [syncUrlView]);

  const handleEditVerdict = useCallback(
    (verdict: HeartVerdict) => {
      setDraft({
        userName: verdict.userName,
        lovedName: verdict.loved.name,
        lovedPercent: verdict.loved.percent,
        lovedReason: verdict.loved.reason,
        leastName: verdict.least.name,
        leastPercent: verdict.least.percent,
        leastReason: verdict.least.reason,
      });
      setCurrentVerdict(verdict);
      setEditingVerdictId(verdict.id);
      setErrors({});
      setStep('people');
      setActiveView('wizard');
      syncUrlView('wizard');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [syncUrlView]
  );

  const handleOpenVerdict = useCallback(
    (verdict: HeartVerdict) => {
      setCurrentVerdict(verdict);
      setEditingVerdictId(verdict.id);
      setActiveFocus('loved');
      setStep('result');
      setActiveView('wizard');
      syncUrlView('wizard');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [syncUrlView]
  );

  const handleDeleteVerdict = useCallback((id: string) => {
    setVerdicts((prev) => {
      const updated = prev.filter((item) => item.id !== id);
      persistVerdicts(updated);
      return updated;
    });
    setCurrentVerdict((prev) => (prev?.id === id ? null : prev));
    setEditingVerdictId((prev) => (prev === id ? null : prev));
  }, []);

  const handleImportInput = useCallback(
    (raw: string): { added: number; updated: number; invalid: number } => {
      const decoded = decodeShareInput(raw);
      if (decoded.verdicts.length === 0) {
        return { added: 0, updated: 0, invalid: decoded.invalidCount || 1 };
      }
      const { merged, addedCount, updatedCount } = mergeVerdicts(verdicts, decoded.verdicts);
      persistVerdicts(merged);
      setVerdicts(merged);
      const msg = buildImportBanner(addedCount, updatedCount, decoded.verdicts.length);
      if (msg) setBannerMessage(msg);
      return { added: addedCount, updated: updatedCount, invalid: decoded.invalidCount };
    },
    [verdicts]
  );

  const handleReplayIntro = useCallback(() => {
    setShowIntro(true);
  }, []);

  return (
    <div
      className="min-h-screen bg-[#070709] text-[#F5F5F7] flex flex-col"
      data-view={activeView}
      data-step={step}
    >
      {showIntro && <IntroAnimation key="intro" onComplete={handleCompleteIntro} />}

      <TopBar
        activeView={activeView}
        publicCount={verdicts.length}
        onSelectView={handleSelectView}
        onReplayIntro={handleReplayIntro}
        onResetNew={handleResetNew}
      />

      <main className="flex-1">
        {activeView === 'wizard' && step !== 'result' && (
          <WizardFlow
            step={step}
            draft={draft}
            errors={errors}
            activeFocus={activeFocus}
            soundEnabled={soundEnabled}
            isSubmitting={false}
            isEditing={Boolean(editingVerdictId)}
            submitError={null}
            onChangeDraft={handleChangeDraft}
            onChangeFocus={setActiveFocus}
            onToggleSound={handleToggleSound}
            onNext={handleNextStep}
            onBack={handleBackStep}
            onJumpStep={(target) => {
              setErrors({});
              setStep(target);
            }}
          />
        )}

        {activeView === 'wizard' && step === 'result' && currentVerdict && (
          <VerdictView
            verdict={currentVerdict}
            canEdit
            totalPublicCount={verdicts.length}
            soundEnabled={soundEnabled}
            audioTarget={activeFocus}
            onSelectAudioTarget={setActiveFocus}
            onToggleSound={handleToggleSound}
            onOpenPublicWall={() => handleSelectView('public')}
            onEdit={() => handleEditVerdict(currentVerdict)}
            onStartNew={handleResetNew}
          />
        )}

        {activeView === 'public' && (
          <PublicWallView
            verdicts={verdicts}
            bannerMessage={bannerMessage}
            onDismissBanner={() => setBannerMessage(null)}
            onImportInput={handleImportInput}
            onOpenVerdict={handleOpenVerdict}
            onEditVerdict={handleEditVerdict}
            onDeleteVerdict={handleDeleteVerdict}
            onStartNew={handleResetNew}
          />
        )}

        {activeView === 'lab' && (
          <SpectrumLab
            percent={labPercent}
            soundEnabled={soundEnabled}
            onChangePercent={setLabPercent}
            onToggleSound={handleToggleSound}
          />
        )}
      </main>
    </div>
  );
}
