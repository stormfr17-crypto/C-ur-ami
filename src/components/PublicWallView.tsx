import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Link2,
  PenLine,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { HeartVerdict } from '../types/heart';
import { computeHeartVisualState } from '../utils/heartMath';
import { buildSingleShareUrl, buildWallShareUrl } from '../utils/shareCodec';
import { formatFrenchDate } from '../utils/storage';
import {
  computeWallSummaryStats,
  filterVerdicts,
  sortVerdicts,
  type WallSortMode,
} from '../utils/wallStats';
import { BeatingHeart } from './BeatingHeart';

interface PublicWallViewProps {
  verdicts: HeartVerdict[];
  bannerMessage: string | null;
  onDismissBanner: () => void;
  onImportInput: (raw: string) => { added: number; updated: number; invalid: number };
  onOpenVerdict: (verdict: HeartVerdict) => void;
  onEditVerdict: (verdict: HeartVerdict) => void;
  onDeleteVerdict: (id: string) => void;
  onStartNew: () => void;
}

const SORT_OPTIONS: { id: WallSortMode; label: string }[] = [
  { id: 'recent', label: 'Récents' },
  { id: 'gap', label: 'Plus grand écart' },
  { id: 'name', label: 'Prénom' },
];

async function copyText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    document.execCommand('copy');
    document.body.removeChild(area);
  }
}

export function PublicWallView({
  verdicts,
  bannerMessage,
  onDismissBanner,
  onImportInput,
  onOpenVerdict,
  onEditVerdict,
  onDeleteVerdict,
  onStartNew,
}: PublicWallViewProps) {
  const [sortMode, setSortMode] = useState<WallSortMode>('recent');
  const [query, setQuery] = useState('');
  const [wallCopied, setWallCopied] = useState(false);
  const [copiedCardId, setCopiedCardId] = useState<string | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);

  const stats = useMemo(() => computeWallSummaryStats(verdicts), [verdicts]);
  const avgLovedVisual = useMemo(
    () => computeHeartVisualState(stats.avgLovedPercent),
    [stats.avgLovedPercent]
  );
  const avgLeastVisual = useMemo(
    () => computeHeartVisualState(stats.avgLeastPercent),
    [stats.avgLeastPercent]
  );

  const displayed = useMemo(
    () => sortVerdicts(filterVerdicts(verdicts, query), sortMode),
    [verdicts, query, sortMode]
  );

  const handleCopyWallLink = async () => {
    const url = buildWallShareUrl(verdicts, window.location.href);
    await copyText(url);
    setWallCopied(true);
    window.setTimeout(() => setWallCopied(false), 2400);
  };

  const handleCopyCardLink = async (item: HeartVerdict) => {
    const url = buildSingleShareUrl(item, window.location.href);
    await copyText(url);
    setCopiedCardId(item.id);
    window.setTimeout(() => setCopiedCardId((cur) => (cur === item.id ? null : cur)), 2000);
  };

  const handleImportSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!importText.trim()) {
      setImportError('Colle au moins un lien ou un code PULSE- partagé par un ami.');
      return;
    }
    const result = onImportInput(importText);
    if (result.added === 0 && result.updated === 0 && result.invalid > 0) {
      setImportError('Aucun bilan valide détecté. Vérifie que le lien ou code est complet.');
      return;
    }
    setImportError(null);
    setImportText('');
    setShowImport(false);
  };

  return (
    <section
      data-testid="public-wall"
      className="animate-panel-enter mx-auto max-w-7xl px-4 sm:px-8 py-10 lg:py-14"
    >
      {/* Editorial Header */}
      <div className="space-y-6 pb-8 border-b border-white/[0.08]">
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#9DA3B0] tabular-nums">
            <span>Page partagée sans serveur</span>
            <span aria-hidden="true">·</span>
            <span>
              {verdicts.length}{' '}
              {verdicts.length > 1 ? 'participants' : 'participant'}
            </span>
          </div>
          <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.4rem] font-medium leading-[1.06] tracking-tight text-[#F5F5F7]">
            Tous les cœurs
          </h1>
          <p className="text-[15px] text-[#9DA3B0] max-w-2xl">
            Réunis ici les pourcentages, les cœurs battants et les raisons de tes amis. Chaque
            personne peut remplir son bilan ici ou t’envoyer son lien pour l’ajouter en un clic,
            puis tu partages le lien complet du mur à tout le monde.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onStartNew}
            className="inline-flex items-center gap-2 rounded-xl bg-[#F5F5F7] px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#070709] hover:bg-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>Ajouter un bilan</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => {
              setShowImport((prev) => !prev);
              setImportError(null);
            }}
            aria-expanded={showImport}
            className="inline-flex items-center gap-2 rounded-xl border border-white/[0.14] px-4 py-2.5 text-xs sm:text-sm font-medium text-[#E4E6EC] hover:border-white/30 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Importer un ami</span>
          </button>

          {verdicts.length > 0 && (
            <button
              type="button"
              onClick={() => void handleCopyWallLink()}
              className="inline-flex items-center gap-2 rounded-xl border border-white/[0.14] px-4 py-2.5 text-xs sm:text-sm font-medium text-[#E4E6EC] hover:border-white/30 hover:text-white transition-colors cursor-pointer whitespace-nowrap tabular-nums"
            >
              {wallCopied ? (
                <>
                  <Check className="h-4 w-4 text-[#86EFAC]" aria-hidden="true" />
                  <span>Lien du mur copié</span>
                </>
              ) : (
                <>
                  <Link2 className="h-4 w-4" aria-hidden="true" />
                  <span>Partager le mur ({verdicts.length})</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Arrival / import confirmation notice */}
      {bannerMessage && (
        <div
          role="status"
          className="mt-6 flex items-center justify-between gap-3 rounded-xl border border-white/[0.14] bg-[#12141B] px-4 py-3 text-sm text-[#E9EBF0]"
        >
          <span>{bannerMessage}</span>
          <button
            type="button"
            onClick={onDismissBanner}
            aria-label="Fermer la notification"
            className="text-[#9DA3B0] hover:text-white transition-colors cursor-pointer p-1"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Inline import panel (accepts 1 or multiple #add / #wall links or PULSE- codes) */}
      {showImport && (
        <form
          onSubmit={handleImportSubmit}
          className="animate-panel-enter mt-6 rounded-2xl border border-white/[0.12] bg-[#0B0C10] p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-[#F5F5F7]">
                Importer les bilans de tes amis
              </h2>
              <p className="mt-1 text-xs text-[#9DA3B0]">
                Colle un ou plusieurs liens partagés (ou codes PULSE-), un par ligne, pour les
                afficher ensemble sur cette page.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowImport(false);
                setImportError(null);
              }}
              aria-label="Fermer le panneau d’importation"
              className="text-[#9DA3B0] hover:text-white transition-colors cursor-pointer p-1"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <textarea
            id="import-share-textarea"
            rows={3}
            value={importText}
            onChange={(e) => {
              setImportText(e.target.value);
              setImportError(null);
            }}
            aria-label="Liens ou codes de bilans à importer"
            placeholder="https://tonpseudo.github.io/pulsation/#add=...&#10;PULSE-..."
            className="w-full resize-y rounded-xl border border-white/[0.12] bg-[#070709] px-4 py-3 font-mono text-xs leading-relaxed text-[#F5F5F7] placeholder:text-[#5C6170] focus:border-white/40 focus:outline-none"
          />

          {importError && (
            <p role="alert" className="text-xs text-[#FF7A8A]">
              {importError}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => {
                setShowImport(false);
                setImportError(null);
              }}
              className="rounded-xl border border-white/[0.12] px-4 py-2 text-xs font-medium text-[#C9CDD8] hover:border-white/30 hover:text-white transition-colors cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#F5F5F7] px-4 py-2 text-xs font-semibold text-[#070709] hover:bg-white transition-colors cursor-pointer"
            >
              Ajouter au mur
            </button>
          </div>
        </form>
      )}

      {/* Group summary KPI strip (unboxed editorial row) */}
      {verdicts.length > 0 && (
        <dl className="grid grid-cols-2 lg:grid-cols-4 gap-6 py-7 border-b border-white/[0.08] tabular-nums">
          <div>
            <dt className="text-xs text-[#7D8392]">Participants</dt>
            <dd className="mt-1.5 font-mono text-2xl sm:text-3xl font-semibold text-[#F5F5F7]">
              {stats.count}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#7D8392]">Moyenne plus aimé(e)</dt>
            <dd
              className="mt-1.5 font-mono text-2xl sm:text-3xl font-semibold"
              style={{ color: avgLovedVisual.highlightHex }}
            >
              {stats.avgLovedPercent} %
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#7D8392]">Moyenne moins aimé(e)</dt>
            <dd
              className="mt-1.5 font-mono text-2xl sm:text-3xl font-semibold"
              style={{ color: avgLeastVisual.highlightHex }}
            >
              {stats.avgLeastPercent} %
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#7D8392]">Plus grand écart</dt>
            <dd className="mt-1.5 flex items-baseline gap-2">
              <span className="font-mono text-2xl sm:text-3xl font-semibold text-[#F5F5F7]">
                {stats.maxGap} pts
              </span>
              <span className="text-xs text-[#9DA3B0] truncate">{stats.maxGapOwner}</span>
            </dd>
          </div>
        </dl>
      )}

      {/* Filter & sort toolbar */}
      {verdicts.length > 0 && (
        <div className="mt-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="relative w-full sm:max-w-xs">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6E7483]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher un prénom ou un mot…"
              aria-label="Rechercher un participant ou une raison"
              className="w-full rounded-xl border border-white/[0.10] bg-[#0B0C10] pl-10 pr-4 py-2 text-sm text-[#F5F5F7] placeholder:text-[#5C6170] focus:border-white/35 focus:outline-none transition-colors"
            />
          </div>

          <div
            role="group"
            aria-label="Trier les bilans"
            className="inline-flex items-center gap-1 rounded-xl border border-white/[0.08] bg-[#0B0C10] p-1 self-start sm:self-auto"
          >
            {SORT_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSortMode(opt.id)}
                aria-pressed={sortMode === opt.id}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  sortMode === opt.id
                    ? 'bg-[#1D1F28] text-[#F5F5F7]'
                    : 'text-[#8C92A1] hover:text-[#F5F5F7]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Empty State */}
      {verdicts.length === 0 ? (
        <div className="mt-12 rounded-3xl border border-white/[0.08] bg-[#0B0C10] px-6 py-20 text-center">
          <h2 className="font-display text-3xl text-[#F5F5F7]">
            Aucun bilan sur le mur pour l’instant
          </h2>
          <p className="mt-3 text-sm text-[#9DA3B0] max-w-md mx-auto leading-relaxed">
            Remplis ton propre bilan ou clique sur « Importer un ami » pour coller les liens
            envoyés par tes amis et comparer vos trois cœurs côte à côte.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onStartNew}
              className="inline-flex items-center gap-2 rounded-xl bg-[#F5F5F7] px-5 py-3 text-sm font-semibold text-[#070709] hover:bg-white transition-colors cursor-pointer"
            >
              <span>Commencer le premier bilan</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setShowImport(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-white/[0.14] px-5 py-3 text-sm font-medium text-[#E4E6EC] hover:border-white/30 hover:text-white transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Importer un lien</span>
            </button>
          </div>
        </div>
      ) : displayed.length === 0 ? (
        <div className="mt-12 rounded-2xl border border-white/[0.08] bg-[#0B0C10] px-6 py-14 text-center">
          <p className="text-base text-[#E4E6EC]">
            Aucun résultat ne correspond à « {query.trim()} ».
          </p>
          <button
            type="button"
            onClick={() => setQuery('')}
            className="mt-4 text-xs font-medium text-[#9DA3B0] hover:text-white underline underline-offset-4 cursor-pointer"
          >
            Effacer la recherche
          </button>
        </div>
      ) : (
        <>
          {/* 3-Column Editorial Showcase Grid (all 3 participants side-by-side at 1440px) */}
          <div
            data-testid="public-wall-grid"
            className="mt-8 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 items-stretch"
          >
            {displayed.map((item, idx) => {
              const lovedVisual = computeHeartVisualState(item.loved.percent);
              const leastVisual = computeHeartVisualState(item.least.percent);
              const gap = Math.abs(item.loved.percent - item.least.percent);
              const indexLabel = String(idx + 1).padStart(2, '0');
              const isCopied = copiedCardId === item.id;

              return (
                <article
                  key={item.id}
                  data-testid="public-verdict-card"
                  className="obsidian-grain flex flex-col justify-between rounded-3xl border border-white/[0.09] bg-[#0B0C10] p-6"
                >
                  <div>
                    {/* Card top meta + author name */}
                    <div className="flex items-start justify-between gap-3 pb-4 border-b border-white/[0.08]">
                      <div className="min-w-0">
                        <p className="text-xs text-[#7D8392] tabular-nums">
                          {indexLabel}. · {formatFrenchDate(item.createdAt)} · Écart {gap} pts
                        </p>
                        <h2 className="mt-1 font-display text-2xl font-medium tracking-tight text-[#F5F5F7] truncate">
                          {item.userName}
                        </h2>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onEditVerdict(item)}
                          aria-label={`Modifier le bilan de ${item.userName}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.12] text-[#C9CDD8] hover:border-white/30 hover:text-white transition-colors cursor-pointer"
                        >
                          <PenLine className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteVerdict(item.id)}
                          aria-label={`Supprimer le bilan de ${item.userName}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.12] text-[#C9CDD8] hover:border-[#FF7A8A]/45 hover:text-[#FF7A8A] transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    {/* Dual Live Mini Beating Hearts side by side */}
                    <div className="mt-5 grid grid-cols-2 gap-4">
                      <div className="flex flex-col items-center text-center min-w-0">
                        <span className="text-[11px] text-[#7D8392]">Plus aimé(e)</span>
                        <BeatingHeart
                          percent={item.loved.percent}
                          size="xs"
                          showEcg={false}
                          showReadout={false}
                          className="my-1"
                        />
                        <p className="font-display text-lg font-medium text-[#F5F5F7] truncate w-full">
                          {item.loved.name}
                        </p>
                        <p
                          className="font-mono text-lg font-semibold tabular-nums"
                          style={{ color: lovedVisual.highlightHex }}
                        >
                          {item.loved.percent} %
                        </p>
                        <p className="text-[11px] text-[#8C92A1] tabular-nums">
                          {lovedVisual.label} · {lovedVisual.bpm} BPM
                        </p>
                      </div>

                      <div className="flex flex-col items-center text-center min-w-0">
                        <span className="text-[11px] text-[#7D8392]">Moins aimé(e)</span>
                        <BeatingHeart
                          percent={item.least.percent}
                          size="xs"
                          showEcg={false}
                          showReadout={false}
                          className="my-1"
                        />
                        <p className="font-display text-lg font-medium text-[#F5F5F7] truncate w-full">
                          {item.least.name}
                        </p>
                        <p
                          className="font-mono text-lg font-semibold tabular-nums"
                          style={{ color: leastVisual.highlightHex }}
                        >
                          {item.least.percent} %
                        </p>
                        <p className="text-[11px] text-[#8C92A1] tabular-nums">
                          {leastVisual.label} · {leastVisual.bpm} BPM
                        </p>
                      </div>
                    </div>

                    {/* Mini spectrum axis showing both dots */}
                    <div className="mt-5 px-1">
                      <div className="relative h-1.5 w-full rounded-full bg-gradient-to-r from-[#1464F6] via-[#7E3AD6] to-[#E51538]">
                        <span
                          title={`${item.least.name} : ${item.least.percent} %`}
                          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-3 w-3 rounded-full border-2 border-[#070709]"
                          style={{
                            left: `${item.least.percent}%`,
                            backgroundColor: leastVisual.highlightHex,
                          }}
                        />
                        <span
                          title={`${item.loved.name} : ${item.loved.percent} %`}
                          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-3 w-3 rounded-full bg-[#F5F5F7] border-2 border-[#070709]"
                          style={{ left: `${item.loved.percent}%` }}
                        />
                      </div>
                    </div>

                    {/* Both "Pourquoi" reasons displayed in full */}
                    <div className="mt-6 space-y-4 pt-5 border-t border-white/[0.08]">
                      <div>
                        <p className="text-[11px] text-[#8C92A1]">
                          Pourquoi {item.loved.name} ({item.loved.percent} %)
                        </p>
                        <blockquote className="mt-1 font-display italic text-[15px] leading-relaxed text-[#E9EBF0] break-words">
                          « {item.loved.reason} »
                        </blockquote>
                      </div>

                      <div className="pt-3 border-t border-white/[0.06]">
                        <p className="text-[11px] text-[#8C92A1]">
                          Pourquoi {item.least.name} ({item.least.percent} %)
                        </p>
                        <blockquote className="mt-1 font-display italic text-[15px] leading-relaxed text-[#D7DBE6] break-words">
                          « {item.least.reason} »
                        </blockquote>
                      </div>
                    </div>
                  </div>

                  <div className="mt-6 pt-4 border-t border-white/[0.08] flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => void handleCopyCardLink(item)}
                      className="inline-flex items-center gap-1.5 text-xs text-[#9DA3B0] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {isCopied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[#86EFAC]" aria-hidden="true" />
                          <span>Lien copié</span>
                        </>
                      ) : (
                        <>
                          <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Copier le lien</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenVerdict(item)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F5F5F7] hover:text-white underline-offset-4 hover:underline cursor-pointer whitespace-nowrap"
                    >
                      <span>Ouvrir en grand</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Comparative Overview Table when 2+ participants */}
          {displayed.length >= 2 && (
            <div className="mt-12 pt-8 border-t border-white/[0.08]">
              <h2 className="font-display text-2xl font-medium text-[#F5F5F7] mb-5">
                Récapitulatif des pourcentages
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm tabular-nums">
                  <thead>
                    <tr className="border-b border-white/[0.10] text-xs font-medium text-[#8C92A1]">
                      <th className="py-3 pr-4">Participant</th>
                      <th className="py-3 px-4">Plus aimé(e)</th>
                      <th className="py-3 px-4 text-right">%</th>
                      <th className="py-3 px-4">Moins aimé(e)</th>
                      <th className="py-3 px-4 text-right">%</th>
                      <th className="py-3 pl-4 text-right">Écart</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.07]">
                    {displayed.map((item) => {
                      const lv = computeHeartVisualState(item.loved.percent);
                      const bv = computeHeartVisualState(item.least.percent);
                      const gap = Math.abs(item.loved.percent - item.least.percent);
                      return (
                        <tr
                          key={item.id}
                          className="hover:bg-white/[0.02] transition-colors"
                        >
                          <td className="py-3.5 pr-4 font-medium text-[#F5F5F7] whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => onOpenVerdict(item)}
                              className="hover:underline underline-offset-4 cursor-pointer"
                            >
                              {item.userName}
                            </button>
                          </td>
                          <td className="py-3.5 px-4 text-[#D7DBE6] whitespace-nowrap">
                            {item.loved.name}
                          </td>
                          <td
                            className="py-3.5 px-4 text-right font-mono font-semibold whitespace-nowrap"
                            style={{ color: lv.highlightHex }}
                          >
                            {item.loved.percent} %
                          </td>
                          <td className="py-3.5 px-4 text-[#D7DBE6] whitespace-nowrap">
                            {item.least.name}
                          </td>
                          <td
                            className="py-3.5 px-4 text-right font-mono font-semibold whitespace-nowrap"
                            style={{ color: bv.highlightHex }}
                          >
                            {item.least.percent} %
                          </td>
                          <td className="py-3.5 pl-4 text-right font-mono text-[#9DA3B0] whitespace-nowrap">
                            {gap} pts
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
