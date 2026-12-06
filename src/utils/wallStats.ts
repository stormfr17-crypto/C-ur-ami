import type { HeartVerdict } from '../types/heart';

export type WallSortMode = 'recent' | 'gap' | 'name';

export interface WallSummaryStats {
  count: number;
  avgLovedPercent: number;
  avgLeastPercent: number;
  maxGap: number;
  maxGapOwner: string;
}

export function computeWallSummaryStats(verdicts: HeartVerdict[]): WallSummaryStats {
  if (verdicts.length === 0) {
    return {
      count: 0,
      avgLovedPercent: 0,
      avgLeastPercent: 0,
      maxGap: 0,
      maxGapOwner: '',
    };
  }

  let lovedSum = 0;
  let leastSum = 0;
  let maxGap = -1;
  let maxGapOwner = '';

  for (const item of verdicts) {
    lovedSum += item.loved.percent;
    leastSum += item.least.percent;
    const gap = Math.abs(item.loved.percent - item.least.percent);
    if (gap > maxGap) {
      maxGap = gap;
      maxGapOwner = item.userName;
    }
  }

  return {
    count: verdicts.length,
    avgLovedPercent: Math.round(lovedSum / verdicts.length),
    avgLeastPercent: Math.round(leastSum / verdicts.length),
    maxGap,
    maxGapOwner,
  };
}

export function sortVerdicts(verdicts: HeartVerdict[], mode: WallSortMode): HeartVerdict[] {
  const copy = [...verdicts];
  if (mode === 'recent') {
    return copy.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }
  if (mode === 'gap') {
    return copy.sort((a, b) => {
      const gapDiff =
        Math.abs(b.loved.percent - b.least.percent) -
        Math.abs(a.loved.percent - a.least.percent);
      if (gapDiff !== 0) return gapDiff;
      return Date.parse(b.createdAt) - Date.parse(a.createdAt);
    });
  }
  return copy.sort((a, b) =>
    a.userName.localeCompare(b.userName, 'fr', { sensitivity: 'base' })
  );
}

export function filterVerdicts(verdicts: HeartVerdict[], query: string): HeartVerdict[] {
  const normalized = query.trim().toLocaleLowerCase('fr');
  if (!normalized) return verdicts;
  return verdicts.filter((item) => {
    const haystack = [
      item.userName,
      item.loved.name,
      item.least.name,
      item.loved.reason,
      item.least.reason,
    ]
      .join(' ')
      .toLocaleLowerCase('fr');
    return haystack.includes(normalized);
  });
}
