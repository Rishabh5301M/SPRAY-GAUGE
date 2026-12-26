export type MetronomeSound = "woodblock" | "click" | "ping" | "drum";

export const METRONOME_SOUNDS: ReadonlyArray<{
  id: MetronomeSound;
  label: string;
  description: string;
}> = [
  { id: "woodblock", label: "Woodblock", description: "Crisp mid-high tone for outdoor wind & pump noise" },
  { id: "click", label: "Click", description: "Sharp transient pulse" },
  { id: "ping", label: "Ping", description: "Clear harmonic sine chime" },
  { id: "drum", label: "Drum", description: "Low punchy cadence beat" },
];

export interface MetronomeOptions {
  bpm: number;
  sound: MetronomeSound;
  volume: number; // 0..1
  haptics: boolean;
  onBeat?: (beatIndex: number) => void; // 0, 1, 2, 3 (Beat 0 is accented LEFT)
}

/**
 * Pure Web Audio API lookahead scheduler (zero external audio files, 100% offline).
 * Call `start()` inside a user gesture so iOS Safari / Android Chrome resume AudioContext cleanly.
 */
export class FieldMetronomeEngine {
  private ctx: AudioContext | null = null;
  private isRunning = false;
  private timerId: number | null = null;
  private nextNoteTime = 0;
  private beatIndex = 0;

  private bpm = 70;
  private sound: MetronomeSound = "woodblock";
  private volume = 0.8;
  private haptics = true;
  private onBeat?: (beatIndex: number) => void;

  private readonly lookaheadMs = 25;
  private readonly scheduleAheadSec = 0.12;

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public updateOptions(opts: Partial<MetronomeOptions>) {
    if (typeof opts.bpm === "number" && Number.isFinite(opts.bpm)) {
      this.bpm = Math.max(40, Math.min(140, opts.bpm));
    }
    if (opts.sound) this.sound = opts.sound;
    if (typeof opts.volume === "number") {
      this.volume = Math.max(0, Math.min(1, opts.volume));
    }
    if (typeof opts.haptics === "boolean") {
      this.haptics = opts.haptics;
    }
    if (opts.onBeat !== undefined) {
      this.onBeat = opts.onBeat;
    }
  }

  public previewSound(sound: MetronomeSound, volume = this.volume) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.scheduleClick(ctx, ctx.currentTime + 0.01, true, sound, volume);
  }

  public start(opts: MetronomeOptions) {
    this.updateOptions(opts);
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (this.isRunning) {
      this.stop();
    }

    this.isRunning = true;
    this.beatIndex = 0;
    this.nextNoteTime = ctx.currentTime + 0.04;

    this.timerId = window.setInterval(() => {
      if (!this.isRunning || !this.ctx) return;
      while (this.nextNoteTime < this.ctx.currentTime + this.scheduleAheadSec) {
        const beat = this.beatIndex;
        const isAccent = beat === 0;
        const scheduledTime = this.nextNoteTime;

        this.scheduleClick(this.ctx, scheduledTime, isAccent, this.sound, this.volume);

        // Fire UI beat callback & haptics near the actual audio moment
        const delayMs = Math.max(0, (scheduledTime - this.ctx.currentTime) * 1000);
        window.setTimeout(() => {
          if (!this.isRunning) return;
          this.onBeat?.(beat);
          if (this.haptics && typeof navigator !== "undefined" && "vibrate" in navigator) {
            try {
              navigator.vibrate(isAccent ? 35 : 22);
            } catch {
              // Ignore unsupported vibration calls
            }
          }
        }, delayMs);

        const secondsPerBeat = 60 / this.bpm;
        this.nextNoteTime += secondsPerBeat;
        this.beatIndex = (this.beatIndex + 1) % 4;
      }
    }, this.lookaheadMs);
  }

  public stop() {
    this.isRunning = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  public dispose() {
    this.stop();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }

  private scheduleClick(
    ctx: AudioContext,
    time: number,
    isAccent: boolean,
    sound: MetronomeSound,
    volume: number
  ) {
    const gainLevel = Math.max(0.001, volume * (isAccent ? 1.0 : 0.68));
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    switch (sound) {
      case "woodblock": {
        osc.type = "triangle";
        const startFreq = isAccent ? 1180 : 880;
        osc.frequency.setValueAtTime(startFreq, time);
        osc.frequency.exponentialRampToValueAtTime(startFreq * 0.55, time + 0.055);
        gain.gain.setValueAtTime(0.001, time);
        gain.gain.linearRampToValueAtTime(gainLevel * 0.9, time + 0.004);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.075);
        osc.start(time);
        osc.stop(time + 0.08);
        break;
      }
      case "click": {
        osc.type = "square";
        osc.frequency.setValueAtTime(isAccent ? 1900 : 1320, time);
        gain.gain.setValueAtTime(0.001, time);
        gain.gain.linearRampToValueAtTime(gainLevel * 0.55, time + 0.002);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.025);
        osc.start(time);
        osc.stop(time + 0.03);
        break;
      }
      case "ping": {
        osc.type = "sine";
        osc.frequency.setValueAtTime(isAccent ? 1046.5 : 784.0, time);
        gain.gain.setValueAtTime(0.001, time);
        gain.gain.linearRampToValueAtTime(gainLevel * 0.75, time + 0.006);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.22);
        osc.start(time);
        osc.stop(time + 0.24);
        break;
      }
      case "drum": {
        osc.type = "sine";
        const base = isAccent ? 210 : 155;
        osc.frequency.setValueAtTime(base, time);
        osc.frequency.exponentialRampToValueAtTime(52, time + 0.12);
        gain.gain.setValueAtTime(0.001, time);
        gain.gain.linearRampToValueAtTime(gainLevel * 1.0, time + 0.005);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.16);
        osc.start(time);
        osc.stop(time + 0.18);
        break;
      }
    }
  }
}
