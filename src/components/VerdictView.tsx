import { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Link2,
  PenLine,
  RotateCcw,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { ActiveFocus, HeartVerdict } from '../types/heart';
import { computeHeartVisualState, getContrastSummary } from '../utils/heartMath';
import { downloadVerdictPoster } from '../utils/posterExport';
import { buildSingleShareUrl } from '../utils/shareCodec';
import { formatFrenchDate, formatVerdictSummary } from '../utils/storage';
import { BeatingHeart } from './BeatingHeart';

interface VerdictViewProps {
  verdict: HeartVerdict;
  canEdit: boolean;
  totalPublicCount: number;
  soundEnabled: boolean;
  audioTarget: ActiveFocus;
  onSelectAudioTarget: (target: ActiveFocus) => void;
  onToggleSound: () => void;
  onOpenPublicWall: () => void;
  onEdit: () => void;
  onStartNew: () => void;
}

export function VerdictView({
  verdict,
  canEdit,
  totalPublicCount,
  soundEnabled,
  audioTarget,
  onSelectAudioTarget,
  onToggleSound,
  onOpenPublicWall,
  onEdit,
  onStartNew,
}: VerdictViewProps) {
  const [copied, setCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);

  const lovedVisual = computeHeartVisualState(verdict.loved.percent);
  const leastVisual = computeHeartVisualState(verdict.least.percent);
  const contrast = getContrastSummary(verdict.loved.percent, verdict.least.percent);

  const handleCopyShareLink = async () => {
    const url = buildSingleShareUrl(verdict, window.location.href);
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const area = document.createElement('textarea');
      area.value = url;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
    }
    setLinkCopied(true);
    window.setTimeout(() => setLinkCopied(false), 2400);
  };

  const handleCopy = async () => {
    const text = formatVerdictSummary(verdict);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback copy via temporary textarea
      const area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  return (
    <section className="animate-panel-enter mx-auto max-w-7xl px-4 sm:px-8 py-10 lg:py-14">
      {/* Editorial headline */}
      <div className="space-y-6 pb-8 border-b border-white/[0.08]">
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#9DA3B0] tabular-nums">
            <span>Ajouté au mur public</span>
            <span aria-hidden="true">·</span>
            <span>{formatFrenchDate(verdict.createdAt)}</span>
            <span aria-hidden="true">·</span>
            <span>Écart de {contrast.gap} points</span>
          </div>
          <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-medium leading-[1.06] tracking-tight text-[#F5F5F7]">
            Le cœur de {verdict.userName}
          </h1>
          <p className="text-[15px] text-[#9DA3B0] max-w-2xl">{contrast.headline}</p>
        </div>

        {/* Clean single-line action strip */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenPublicWall}
            className="inline-flex items-center gap-2 rounded-xl bg-[#F5F5F7] px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#070709] hover:bg-white transition-colors cursor-pointer whitespace-nowrap tabular-nums"
          >
            <Users className="h-4 w-4" aria-hidden="true" />
            <span>
              Voir tous les bilans{totalPublicCount > 0 ? ` (${totalPublicCount})` : ''}
            </span>
          </button>

          <button
            type="button"
            onClick={() => void handleCopyShareLink()}
            className="inline-flex items-center gap-2 rounded-xl border border-white/[0.14] px-4 py-2.5 text-xs sm:text-sm font-medium text-[#E4E6EC] hover:border-white/30 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            {linkCopied ? (
              <>
                <Check className="h-4 w-4 text-[#86EFAC]" aria-hidden="true" />
                <span>Lien copié</span>
              </>
            ) : (
              <>
                <Link2 className="h-4 w-4" aria-hidden="true" />
                <span>Partager mon bilan</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => downloadVerdictPoster(verdict)}
            className="inline-flex items-center gap-2 rounded-xl border border-white/[0.14] px-4 py-2.5 text-xs sm:text-sm font-medium text-[#E4E6EC] hover:border-white/30 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Télécharger l’affiche</span>
          </button>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-2 rounded-xl border border-white/[0.14] px-4 py-2.5 text-xs sm:text-sm font-medium text-[#E4E6EC] hover:border-white/30 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-[#86EFAC]" aria-hidden="true" />
                <span>Texte copié</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" aria-hidden="true" />
                <span>Copier le texte</span>
              </>
            )}
          </button>

          {canEdit && (
            <button
              type="button"
              onClick={onEdit}
              className="inline-flex items-center gap-2 rounded-xl border border-white/[0.14] px-4 py-2.5 text-xs sm:text-sm font-medium text-[#E4E6EC] hover:border-white/30 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <PenLine className="h-4 w-4" aria-hidden="true" />
              <span>Modifier</span>
            </button>
          )}

          <button
            type="button"
            onClick={onStartNew}
            className="inline-flex items-center gap-2 rounded-xl border border-white/[0.14] px-4 py-2.5 text-xs sm:text-sm font-medium text-[#E4E6EC] hover:border-white/30 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Nouvelle personne</span>
          </button>
        </div>
      </div>

      {/* Dual Live Beating Hearts Showcase */}
      <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8 items-stretch">
        {/* Card 1: Most loved */}
        <article className="obsidian-grain flex flex-col justify-between rounded-3xl border border-white/[0.09] bg-[#0B0C10] p-6 sm:p-10">
          <div className="flex items-center justify-between gap-4">
            <span className="text-xs font-medium text-[#9DA3B0]">
              01. La personne que tu aimes le plus
            </span>
            <button
              type="button"
              onClick={() => {
                if (soundEnabled && audioTarget === 'loved') {
                  onToggleSound();
                } else {
                  onSelectAudioTarget('loved');
                  if (!soundEnabled) onToggleSound();
                }
              }}
              aria-label={
                soundEnabled && audioTarget === 'loved'
                  ? `Couper le battement de ${verdict.loved.name}`
                  : `Écouter le battement de ${verdict.loved.name}`
              }
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9DA3B0] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              {soundEnabled && audioTarget === 'loved' ? (
                <Volume2 className="h-3.5 w-3.5 text-[#F5F5F7]" aria-hidden="true" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{soundEnabled && audioTarget === 'loved' ? 'En écoute' : 'Écouter'}</span>
            </button>
          </div>

          <div className="my-6 flex flex-col items-center">
            <BeatingHeart
              testId="verdict-loved-heart"
              percent={verdict.loved.percent}
              size="md"
              showEcg
              showReadout={false}
            />
            <h2 className="mt-4 font-display text-3xl sm:text-4xl font-medium tracking-tight text-[#F5F5F7] text-center">
              {verdict.loved.name}
            </h2>
            <div className="mt-2 flex items-center justify-center gap-2.5 text-sm tabular-nums">
              <span
                className="font-mono text-2xl sm:text-3xl font-semibold"
                style={{ color: lovedVisual.highlightHex }}
              >
                {verdict.loved.percent} %
              </span>
              <span className="text-white/20" aria-hidden="true">
                ·
              </span>
              <span className="text-[#E4E6EC]">{lovedVisual.label}</span>
              <span className="text-white/20" aria-hidden="true">
                ·
              </span>
              <span className="font-mono text-xs text-[#9DA3B0]">{lovedVisual.bpm} BPM</span>
            </div>
          </div>

          <div className="pt-6 border-t border-white/[0.08] text-center">
            <p className="text-xs text-[#7D8392] mb-2">Pourquoi</p>
            <blockquote className="font-display italic text-lg sm:text-xl leading-relaxed text-[#E9EBF0] break-words">
              « {verdict.loved.reason} »
            </blockquote>
          </div>
        </article>

        {/* Card 2: Least loved */}
        <article className="obsidian-grain flex flex-col justify-between rounded-3xl border border-white/[0.09] bg-[#0B0C10] p-6 sm:p-10">
          <div className="flex items-center justify-between gap-4">
            <span className="text-xs font-medium text-[#9DA3B0]">
              02. La personne que tu aimes le moins
            </span>
            <button
              type="button"
              onClick={() => {
                if (soundEnabled && audioTarget === 'least') {
                  onToggleSound();
                } else {
                  onSelectAudioTarget('least');
                  if (!soundEnabled) onToggleSound();
                }
              }}
              aria-label={
                soundEnabled && audioTarget === 'least'
                  ? `Couper le battement de ${verdict.least.name}`
                  : `Écouter le battement de ${verdict.least.name}`
              }
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9DA3B0] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              {soundEnabled && audioTarget === 'least' ? (
                <Volume2 className="h-3.5 w-3.5 text-[#F5F5F7]" aria-hidden="true" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{soundEnabled && audioTarget === 'least' ? 'En écoute' : 'Écouter'}</span>
            </button>
          </div>

          <div className="my-6 flex flex-col items-center">
            <BeatingHeart
              testId="verdict-least-heart"
              percent={verdict.least.percent}
              size="md"
              showEcg
              showReadout={false}
            />
            <h2 className="mt-4 font-display text-3xl sm:text-4xl font-medium tracking-tight text-[#F5F5F7] text-center">
              {verdict.least.name}
            </h2>
            <div className="mt-2 flex items-center justify-center gap-2.5 text-sm tabular-nums">
              <span
                className="font-mono text-2xl sm:text-3xl font-semibold"
                style={{ color: leastVisual.highlightHex }}
              >
                {verdict.least.percent} %
              </span>
              <span className="text-white/20" aria-hidden="true">
                ·
              </span>
              <span className="text-[#E4E6EC]">{leastVisual.label}</span>
              <span className="text-white/20" aria-hidden="true">
                ·
              </span>
              <span className="font-mono text-xs text-[#9DA3B0]">{leastVisual.bpm} BPM</span>
            </div>
          </div>

          <div className="pt-6 border-t border-white/[0.08] text-center">
            <p className="text-xs text-[#7D8392] mb-2">Pourquoi</p>
            <blockquote className="font-display italic text-lg sm:text-xl leading-relaxed text-[#E9EBF0] break-words">
              « {verdict.least.reason} »
            </blockquote>
          </div>
        </article>
      </div>

      {/* Continuous Blue-to-Red Thermal Spectrum Comparison */}
      <div className="mt-8 rounded-2xl border border-white/[0.08] bg-[#0B0C10] px-6 sm:px-10 py-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-8">
          <h3 className="text-sm font-medium text-[#F5F5F7]">
            Position sur le spectre émotionnel
          </h3>
          <span className="font-mono text-xs text-[#9DA3B0] tabular-nums">
            {verdict.least.name} {verdict.least.percent} % · {verdict.loved.name}{' '}
            {verdict.loved.percent} %
          </span>
        </div>

        <div className="relative pt-8 pb-9">
          <div className="h-2 w-full rounded-full bg-gradient-to-r from-[#1464F6] via-[#7E3AD6] to-[#E51538]" />

          {/* Exact-coordinate dot & edge-safe label: Loved person */}
          <span
            aria-hidden="true"
            className="absolute top-[28px] -translate-x-1/2 h-4 w-4 rounded-full bg-[#F5F5F7] border-2 border-[#070709] shadow"
            style={{ left: `${verdict.loved.percent}%` }}
          />
          <span
            className={`absolute top-0 font-mono text-[11px] font-medium text-[#F5F5F7] whitespace-nowrap tabular-nums ${
              verdict.loved.percent <= 12
                ? 'translate-x-0'
                : verdict.loved.percent >= 88
                  ? '-translate-x-full'
                  : '-translate-x-1/2'
            }`}
            style={{ left: `${verdict.loved.percent}%` }}
          >
            {verdict.loved.name} ({verdict.loved.percent} %)
          </span>

          {/* Exact-coordinate dot & edge-safe label: Least-loved person */}
          <span
            aria-hidden="true"
            className="absolute bottom-[32px] -translate-x-1/2 h-4 w-4 rounded-full border-2 border-[#070709] shadow"
            style={{
              left: `${verdict.least.percent}%`,
              backgroundColor: leastVisual.highlightHex,
            }}
          />
          <span
            className={`absolute bottom-0 font-mono text-[11px] font-medium text-[#C9CDD8] whitespace-nowrap tabular-nums ${
              verdict.least.percent <= 12
                ? 'translate-x-0'
                : verdict.least.percent >= 88
                  ? '-translate-x-full'
                  : '-translate-x-1/2'
            }`}
            style={{ left: `${verdict.least.percent}%` }}
          >
            {verdict.least.name} ({verdict.least.percent} %)
          </span>
        </div>

        <div className="mt-2 flex items-center justify-between text-xs font-mono text-[#7D8392] tabular-nums">
          <span>0 % · Bleu glacial</span>
          <span className="hidden sm:inline">50 % · Nuancé</span>
          <span>100 % · Rouge ardent</span>
        </div>
      </div>
    </section>
  );
}
