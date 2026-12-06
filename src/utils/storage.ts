import type { HeartVerdict } from '../types/heart';
import { clampPercent, getThermalDescriptor } from './heartMath';

const STORAGE_KEY = 'pulsation_verdicts_v1';

function isValidVerdict(item: unknown): item is HeartVerdict {
  if (!item || typeof item !== 'object') return false;
  const v = item as Record<string, unknown>;
  if (typeof v.id !== 'string' || typeof v.userName !== 'string' || typeof v.createdAt !== 'string') {
    return false;
  }
  const loved = v.loved as Record<string, unknown> | undefined;
  const least = v.least as Record<string, unknown> | undefined;
  if (!loved || !least || typeof loved !== 'object' || typeof least !== 'object') {
    return false;
  }
  return (
    typeof loved.name === 'string' &&
    typeof loved.percent === 'number' &&
    typeof loved.reason === 'string' &&
    typeof least.name === 'string' &&
    typeof least.percent === 'number' &&
    typeof least.reason === 'string'
  );
}

export function parseStoredVerdicts(raw: string | null): HeartVerdict[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidVerdict).map((v) => ({
      ...v,
      loved: { ...v.loved, percent: clampPercent(v.loved.percent) },
      least: { ...v.least, percent: clampPercent(v.least.percent) },
    }));
  } catch {
    return [];
  }
}

export function loadVerdicts(): HeartVerdict[] {
  if (typeof window === 'undefined') return [];
  try {
    return parseStoredVerdicts(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return [];
  }
}

export function persistVerdicts(verdicts: HeartVerdict[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(verdicts));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function formatFrenchDate(isoString: string): string {
  try {
    const date = new Date(isoString);
    return new Intl.DateTimeFormat('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(date);
  } catch {
    return '';
  }
}

export function formatVerdictSummary(verdict: HeartVerdict): string {
  const lovedTier = getThermalDescriptor(verdict.loved.percent).label;
  const leastTier = getThermalDescriptor(verdict.least.percent).label;
  return [
    `Pulsation — Le cœur de ${verdict.userName}`,
    '',
    `Plus aimé(e) : ${verdict.loved.name} — ${verdict.loved.percent} % (${lovedTier})`,
    `Pourquoi : « ${verdict.loved.reason} »`,
    '',
    `Moins aimé(e) : ${verdict.least.name} — ${verdict.least.percent} % (${leastTier})`,
    `Pourquoi : « ${verdict.least.reason} »`,
  ].join('\n');
}
