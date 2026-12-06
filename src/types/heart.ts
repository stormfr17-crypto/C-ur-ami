export type AppView = 'wizard' | 'public' | 'lab';

export type WizardStep = 'name' | 'people' | 'reasons' | 'result';

export type ActiveFocus = 'loved' | 'least';

export interface PersonSentiment {
  name: string;
  percent: number;
  reason: string;
}

export interface HeartVerdict {
  id: string;
  userName: string;
  createdAt: string;
  updatedAt?: string;
  loved: PersonSentiment;
  least: PersonSentiment;
}

export interface HeartDraft {
  userName: string;
  lovedName: string;
  lovedPercent: number;
  lovedReason: string;
  leastName: string;
  leastPercent: number;
  leastReason: string;
}

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface HeartVisualState {
  percent: number;
  baseHex: string;
  highlightHex: string;
  deepHex: string;
  rimHex: string;
  glowRgba: string;
  softSurfaceRgba: string;
  rgb: RgbColor;
  bpm: number;
  beatDurationMs: number;
  beatPeakPrimary: number;
  beatPeakSecondary: number;
  rippleOpacity: number;
  label: string;
  description: string;
  particleMode: 'frost' | 'calm' | 'ember';
}

export interface ValidationErrors {
  userName?: string;
  lovedName?: string;
  lovedPercent?: string;
  leastName?: string;
  leastPercent?: string;
  lovedReason?: string;
  leastReason?: string;
}
