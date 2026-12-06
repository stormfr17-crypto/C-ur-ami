import type { HeartDraft, HeartVisualState, RgbColor, ValidationErrors } from '../types/heart';

interface ColorStop {
  at: number;
  base: RgbColor;
  highlight: RgbColor;
  deep: RgbColor;
  rim: RgbColor;
}

/**
 * Curated perceptual stops from pure glacial blue (0%)
 * through indigo, velvet violet, and deep rose to blazing ruby red (100%).
 */
const HEART_COLOR_STOPS: ColorStop[] = [
  {
    at: 0,
    base: { r: 20, g: 100, b: 246 },       // #1464F6 pure intense blue
    highlight: { r: 106, g: 200, b: 255 }, // #6AC8FF crisp ice highlight
    deep: { r: 11, g: 38, b: 116 },        // #0B2674 deep abyssal blue
    rim: { r: 168, g: 226, b: 255 },       // #A8E2FF frost specular
  },
  {
    at: 25,
    base: { r: 59, g: 92, b: 240 },        // #3B5CF0 cool cobalt
    highlight: { r: 129, g: 162, b: 255 }, // #81A2FF
    deep: { r: 25, g: 34, b: 118 },        // #192276
    rim: { r: 184, g: 203, b: 255 },
  },
  {
    at: 50,
    base: { r: 126, g: 58, b: 214 },       // #7E3AD6 twilight plum
    highlight: { r: 194, g: 132, b: 252 }, // #C284FC
    deep: { r: 56, g: 21, b: 102 },        // #381566
    rim: { r: 224, g: 186, b: 255 },
  },
  {
    at: 75,
    base: { r: 204, g: 34, b: 114 },       // #CC2272 warm carmine rose
    highlight: { r: 255, g: 118, b: 170 }, // #FF76AA
    deep: { r: 96, g: 12, b: 54 },         // #600C36
    rim: { r: 255, g: 178, b: 206 },
  },
  {
    at: 100,
    base: { r: 229, g: 21, b: 56 },        // #E51538 blazing ruby red
    highlight: { r: 255, g: 104, b: 118 }, // #FF6876 warm scarlet highlight
    deep: { r: 105, g: 7, b: 24 },         // #690718 dark oxblood
    rim: { r: 255, g: 176, b: 180 },       // #FFB0B4 crimson specular
  },
];

export function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(Math.min(100, Math.max(0, value)));
}

export function rgbToHex({ r, g, b }: RgbColor): string {
  const toHex = (channel: number) =>
    Math.round(Math.min(255, Math.max(0, channel)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRgb(c1: RgbColor, c2: RgbColor, t: number): RgbColor {
  return {
    r: Math.round(lerp(c1.r, c2.r, t)),
    g: Math.round(lerp(c1.g, c2.g, t)),
    b: Math.round(lerp(c1.b, c2.b, t)),
  };
}

export function interpolateHeartColors(rawPercent: number): {
  base: RgbColor;
  highlight: RgbColor;
  deep: RgbColor;
  rim: RgbColor;
} {
  const p = clampPercent(rawPercent);

  for (let i = 0; i < HEART_COLOR_STOPS.length - 1; i++) {
    const start = HEART_COLOR_STOPS[i];
    const end = HEART_COLOR_STOPS[i + 1];
    if (p >= start.at && p <= end.at) {
      const span = end.at - start.at;
      const t = span === 0 ? 0 : (p - start.at) / span;
      return {
        base: lerpRgb(start.base, end.base, t),
        highlight: lerpRgb(start.highlight, end.highlight, t),
        deep: lerpRgb(start.deep, end.deep, t),
        rim: lerpRgb(start.rim, end.rim, t),
      };
    }
  }

  const last = HEART_COLOR_STOPS[HEART_COLOR_STOPS.length - 1];
  return {
    base: { ...last.base },
    highlight: { ...last.highlight },
    deep: { ...last.deep },
    rim: { ...last.rim },
  };
}

export function getHeartbeatBpm(rawPercent: number): number {
  const p = clampPercent(rawPercent);
  // Slow frozen pulse at 0% (42 BPM) up to passionate 116 BPM at 100%
  return Math.round(42 + (p / 100) * 74);
}

export function getThermalDescriptor(rawPercent: number): {
  label: string;
  description: string;
  particleMode: 'frost' | 'calm' | 'ember';
} {
  const p = clampPercent(rawPercent);
  if (p === 0) {
    return {
      label: 'Glacial',
      description: 'Zéro degré. Le cœur est figé dans un bleu polaire.',
      particleMode: 'frost',
    };
  }
  if (p <= 20) {
    return {
      label: 'Givré',
      description: 'Une distance froide et un pouls presque immobile.',
      particleMode: 'frost',
    };
  }
  if (p <= 40) {
    return {
      label: 'Frais',
      description: 'Le bleu recule légèrement, mais la réserve domine.',
      particleMode: 'frost',
    };
  }
  if (p <= 59) {
    return {
      label: 'Nuancé',
      description: 'Entre glace et chaleur, un équilibre suspendu.',
      particleMode: 'calm',
    };
  }
  if (p <= 79) {
    return {
      label: 'Chaleureux',
      description: 'Le pouls s’accélère, le rose gagne tout le cœur.',
      particleMode: 'ember',
    };
  }
  if (p <= 94) {
    return {
      label: 'Ardent',
      description: 'Un attachement fort qui teinte le rythme de rouge.',
      particleMode: 'ember',
    };
  }
  return {
    label: 'Fusionnel',
    description: 'Rouge absolu. Un battement vif et sans retenue.',
    particleMode: 'ember',
  };
}

export function computeHeartVisualState(rawPercent: number): HeartVisualState {
  const percent = clampPercent(rawPercent);
  const { base, highlight, deep, rim } = interpolateHeartColors(percent);
  const bpm = getHeartbeatBpm(percent);
  const beatDurationMs = Math.round(60000 / bpm);
  const intensity = percent / 100;
  const descriptor = getThermalDescriptor(percent);

  return {
    percent,
    baseHex: rgbToHex(base),
    highlightHex: rgbToHex(highlight),
    deepHex: rgbToHex(deep),
    rimHex: rgbToHex(rim),
    glowRgba: `rgba(${base.r}, ${base.g}, ${base.b}, ${(0.18 + intensity * 0.14).toFixed(3)})`,
    softSurfaceRgba: `rgba(${base.r}, ${base.g}, ${base.b}, 0.10)`,
    rgb: base,
    bpm,
    beatDurationMs,
    beatPeakPrimary: Number((1.035 + intensity * 0.085).toFixed(3)),
    beatPeakSecondary: Number((1.018 + intensity * 0.05).toFixed(3)),
    rippleOpacity: Number((0.18 + intensity * 0.28).toFixed(3)),
    label: descriptor.label,
    description: descriptor.description,
    particleMode: descriptor.particleMode,
  };
}

/**
 * Generates a realistic P-QRS-T electrocardiogram sample for a normalized phase [0, 1).
 * Amplitude scales gently with emotional intensity (0% = shallow, 100% = tall crisp spike).
 */
export function sampleEcgWave(phase: number, rawPercent: number): number {
  const p = ((phase % 1) + 1) % 1;
  const amp = 0.35 + (clampPercent(rawPercent) / 100) * 0.65;

  // P wave (small rounded bump)
  if (p >= 0.08 && p < 0.16) {
    const t = (p - 0.08) / 0.08;
    return Math.sin(t * Math.PI) * 0.14 * amp;
  }
  // Q dip
  if (p >= 0.20 && p < 0.23) {
    const t = (p - 0.20) / 0.03;
    return -Math.sin(t * Math.PI) * 0.18 * amp;
  }
  // R spike (tall main beat)
  if (p >= 0.23 && p < 0.28) {
    const t = (p - 0.23) / 0.05;
    return Math.sin(t * Math.PI) * 1.0 * amp;
  }
  // S dip
  if (p >= 0.28 && p < 0.32) {
    const t = (p - 0.28) / 0.04;
    return -Math.sin(t * Math.PI) * 0.32 * amp;
  }
  // T wave (recovery bump)
  if (p >= 0.42 && p < 0.56) {
    const t = (p - 0.42) / 0.14;
    return Math.sin(t * Math.PI) * 0.24 * amp;
  }
  return 0;
}

export function getContrastSummary(lovedPercent: number, leastPercent: number): {
  gap: number;
  headline: string;
} {
  const high = clampPercent(lovedPercent);
  const low = clampPercent(leastPercent);
  const gap = Math.abs(high - low);

  if (gap >= 85) {
    return {
      gap,
      headline: 'Un contraste extrême, du givre pur au rouge absolu.',
    };
  }
  if (gap >= 55) {
    return {
      gap,
      headline: 'Deux pôles nettement tranchés dans ton cœur.',
    };
  }
  if (gap >= 25) {
    return {
      gap,
      headline: 'Une préférence claire, sans excès brutal.',
    };
  }
  return {
    gap,
    headline: 'Deux intensités étonnamment proches sur le nuancier.',
  };
}

export function validateNameStep(userName: string): ValidationErrors {
  const trimmed = userName.trim();
  if (!trimmed) {
    return { userName: 'Entre ton prénom pour commencer.' };
  }
  if (trimmed.length < 2) {
    return { userName: 'Ton prénom doit contenir au moins 2 lettres.' };
  }
  return {};
}

export function validatePeopleStep(draft: Pick<HeartDraft, 'lovedName' | 'lovedPercent' | 'leastName' | 'leastPercent'>): ValidationErrors {
  const errors: ValidationErrors = {};
  if (!draft.lovedName.trim()) {
    errors.lovedName = 'Indique la personne que tu aimes le plus.';
  }
  if (!draft.leastName.trim()) {
    errors.leastName = 'Indique la personne que tu aimes le moins.';
  }
  if (!Number.isFinite(draft.lovedPercent) || draft.lovedPercent < 0 || draft.lovedPercent > 100) {
    errors.lovedPercent = 'Choisis un pourcentage entre 0 et 100.';
  }
  if (!Number.isFinite(draft.leastPercent) || draft.leastPercent < 0 || draft.leastPercent > 100) {
    errors.leastPercent = 'Choisis un pourcentage entre 0 et 100.';
  }
  return errors;
}

export function validateReasonsStep(draft: Pick<HeartDraft, 'lovedReason' | 'leastReason'>): ValidationErrors {
  const errors: ValidationErrors = {};
  if (draft.lovedReason.trim().length < 2) {
    errors.lovedReason = 'Explique en quelques mots pourquoi tu l’aimes le plus.';
  }
  if (draft.leastReason.trim().length < 2) {
    errors.leastReason = 'Explique en quelques mots pourquoi tu l’aimes le moins.';
  }
  return errors;
}

export function hasErrors(errors: ValidationErrors): boolean {
  return Object.keys(errors).length > 0;
}
