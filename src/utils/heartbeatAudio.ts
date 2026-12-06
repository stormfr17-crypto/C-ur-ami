/**
 * Lightweight Web Audio API heartbeat synthesizer (soft low-frequency lub-dub).
 * Stays silent unless explicitly enabled by user interaction.
 */
class HeartbeatAudioEngine {
  private ctx: AudioContext | null = null;
  private timerId: number | null = null;
  private enabled = false;
  private bpm = 72;
  private intensity = 0.5;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return null;
      this.ctx = new AudioCtor();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private triggerThump(offsetSec: number, freqStart: number, gainPeak: number): void {
    const ctx = this.ctx;
    if (!ctx) return;

    const now = ctx.currentTime + offsetSec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.14);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(125, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.19);
  }

  private scheduleBeat = (): void => {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const gainBase = 0.08 + this.intensity * 0.12;
    const beatMs = Math.round(60000 / Math.max(38, Math.min(130, this.bpm)));
    const secondOffsetSec = Math.min(0.28, (beatMs / 1000) * 0.24);

    // Lub
    this.triggerThump(0, 62 + this.intensity * 18, gainBase);
    // Dub
    this.triggerThump(secondOffsetSec, 50 + this.intensity * 14, gainBase * 0.68);

    this.timerId = window.setTimeout(this.scheduleBeat, beatMs);
  };

  public start(bpm: number, percent: number): void {
    this.bpm = bpm;
    this.intensity = Math.min(1, Math.max(0, percent / 100));
    this.enabled = true;
    this.ensureContext();
    if (this.timerId !== null) {
      window.clearTimeout(this.timerId);
    }
    this.scheduleBeat();
  }

  public update(bpm: number, percent: number): void {
    this.bpm = bpm;
    this.intensity = Math.min(1, Math.max(0, percent / 100));
  }

  public stop(): void {
    this.enabled = false;
    if (this.timerId !== null) {
      window.clearTimeout(this.timerId);
      this.timerId = null;
    }
  }
}

export const heartbeatAudio = new HeartbeatAudioEngine();
