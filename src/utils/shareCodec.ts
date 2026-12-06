import type { HeartVerdict } from '../types/heart';

interface CompactVerdict {
  i: string;  // id
  u: string;  // userName
  c: string;  // createdAt ISO
  ln: string; // loved.name
  lp: number; // loved.percent
  lr: string; // loved.reason
  mn: string; // least.name
  mp: number; // least.percent
  mr: string; // least.reason
}

const MAX_ENCODED_LENGTH = 28_000;
const MAX_VERDICTS_PER_SHARE = 30;
const ID_SAFE_PATTERN = /^[a-zA-Z0-9_-]{4,64}$/;

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(input: string): Uint8Array {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + '='.repeat(padLen);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function encodeJson(value: unknown): string {
  const json = JSON.stringify(value);
  const bytes = new TextEncoder().encode(json);
  return bytesToBase64Url(bytes);
}

function decodeJson(encoded: string): unknown {
  if (!encoded || encoded.length > MAX_ENCODED_LENGTH) {
    throw new Error('Code trop long ou vide.');
  }
  if (!/^[A-Za-z0-9_-]+$/.test(encoded)) {
    throw new Error('Format de code invalide.');
  }
  const bytes = base64UrlToBytes(encoded);
  const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  return JSON.parse(text);
}

function sanitizeText(value: unknown, minLen: number, maxLen: number): string | null {
  if (typeof value !== 'string') return null;
  const cleaned = value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();
  if (cleaned.length < minLen || cleaned.length > maxLen) return null;
  return cleaned;
}

function sanitizePercent(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  if (value < 0 || value > 100) return null;
  return Math.round(value);
}

function sanitizeDate(value: unknown): string {
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    if (!Number.isNaN(parsed)) {
      return new Date(parsed).toISOString();
    }
  }
  return new Date().toISOString();
}

function toCompact(verdict: HeartVerdict): CompactVerdict {
  return {
    i: verdict.id,
    u: verdict.userName,
    c: verdict.createdAt,
    ln: verdict.loved.name,
    lp: verdict.loved.percent,
    lr: verdict.loved.reason,
    mn: verdict.least.name,
    mp: verdict.least.percent,
    mr: verdict.least.reason,
  };
}

function fromCompact(raw: unknown): HeartVerdict | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;

  const userName = sanitizeText(obj.u, 2, 40);
  const lovedName = sanitizeText(obj.ln, 1, 48);
  const lovedReason = sanitizeText(obj.lr, 2, 240);
  const lovedPercent = sanitizePercent(obj.lp);
  const leastName = sanitizeText(obj.mn, 1, 48);
  const leastReason = sanitizeText(obj.mr, 2, 240);
  const leastPercent = sanitizePercent(obj.mp);

  if (
    !userName ||
    !lovedName ||
    !lovedReason ||
    lovedPercent === null ||
    !leastName ||
    !leastReason ||
    leastPercent === null
  ) {
    return null;
  }

  const rawId = typeof obj.i === 'string' && ID_SAFE_PATTERN.test(obj.i) ? obj.i : null;
  const createdAt = sanitizeDate(obj.c);
  const id = rawId ?? `imp-${Date.parse(createdAt)}-${userName.length}-${lovedPercent}-${leastPercent}`;

  return {
    id,
    userName,
    createdAt,
    loved: { name: lovedName, percent: lovedPercent, reason: lovedReason },
    least: { name: leastName, percent: leastPercent, reason: leastReason },
  };
}

export function encodeSingleVerdictCode(verdict: HeartVerdict): string {
  return `PULSE-${encodeJson(toCompact(verdict))}`;
}

export function buildSingleShareUrl(verdict: HeartVerdict, baseUrl: string): string {
  const cleanBase = baseUrl.split('#')[0].split('?')[0];
  return `${cleanBase}#add=${encodeJson(toCompact(verdict))}`;
}

export function buildWallShareUrl(verdicts: HeartVerdict[], baseUrl: string): string {
  const cleanBase = baseUrl.split('#')[0].split('?')[0];
  const list = verdicts.slice(0, MAX_VERDICTS_PER_SHARE).map(toCompact);
  return `${cleanBase}#wall=${encodeJson(list)}`;
}

function extractTokensFromInput(rawInput: string): { kind: 'add' | 'wall'; payload: string }[] {
  const trimmed = rawInput.trim();
  if (!trimmed) return [];

  const tokens: { kind: 'add' | 'wall'; payload: string }[] = [];
  // Support pasting one or multiple links/codes separated by spaces or newlines
  const parts = trimmed.split(/[\s,]+/).filter(Boolean);

  for (const part of parts) {
    const wallMatch = /#?wall=([A-Za-z0-9_-]+)/.exec(part);
    if (wallMatch) {
      tokens.push({ kind: 'wall', payload: wallMatch[1] });
      continue;
    }
    const addMatch = /#?add=([A-Za-z0-9_-]+)/.exec(part);
    if (addMatch) {
      tokens.push({ kind: 'add', payload: addMatch[1] });
      continue;
    }
    const codeMatch = /^PULSE-([A-Za-z0-9_-]+)$/.exec(part);
    if (codeMatch) {
      tokens.push({ kind: 'add', payload: codeMatch[1] });
      continue;
    }
  }
  return tokens;
}

export function decodeShareInput(rawInput: string): {
  verdicts: HeartVerdict[];
  invalidCount: number;
} {
  const tokens = extractTokensFromInput(rawInput);
  if (tokens.length === 0) {
    return { verdicts: [], invalidCount: rawInput.trim() ? 1 : 0 };
  }

  const collected: HeartVerdict[] = [];
  let invalidCount = 0;

  for (const token of tokens) {
    try {
      const parsed = decodeJson(token.payload);
      if (token.kind === 'wall' && Array.isArray(parsed)) {
        const slice = parsed.slice(0, MAX_VERDICTS_PER_SHARE);
        let foundAny = false;
        for (const item of slice) {
          const valid = fromCompact(item);
          if (valid) {
            collected.push(valid);
            foundAny = true;
          } else {
            invalidCount++;
          }
        }
        if (!foundAny && slice.length === 0) invalidCount++;
      } else {
        const valid = fromCompact(parsed);
        if (valid) collected.push(valid);
        else invalidCount++;
      }
    } catch {
      invalidCount++;
    }
  }

  return { verdicts: collected, invalidCount };
}

export function mergeVerdicts(
  existing: HeartVerdict[],
  incoming: HeartVerdict[]
): { merged: HeartVerdict[]; addedCount: number; updatedCount: number } {
  const map = new Map<string, HeartVerdict>();
  for (const item of existing) {
    map.set(item.id, item);
  }

  let addedCount = 0;
  let updatedCount = 0;

  for (const item of incoming) {
    if (map.has(item.id)) {
      const prev = map.get(item.id)!;
      const changed =
        prev.userName !== item.userName ||
        prev.loved.name !== item.loved.name ||
        prev.loved.percent !== item.loved.percent ||
        prev.loved.reason !== item.loved.reason ||
        prev.least.name !== item.least.name ||
        prev.least.percent !== item.least.percent ||
        prev.least.reason !== item.least.reason;
      if (changed) {
        map.set(item.id, item);
        updatedCount++;
      }
    } else {
      map.set(item.id, item);
      addedCount++;
    }
  }

  const merged = Array.from(map.values())
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, MAX_VERDICTS_PER_SHARE);

  return { merged, addedCount, updatedCount };
}
