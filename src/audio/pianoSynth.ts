import { midiToFrequency } from '../utils/musicTheory';

const VOLUME_STORAGE_KEY = 'keysense_volume';
const DEFAULT_VOLUME = 1.0; // 100% (loud & clear; slider supports up to 150% boost)
const BASE_MASTER_GAIN = 1.45;

/**
 * Low-latency Web Audio API Piano Synthesizer
 * Produces a warm, clear acoustic/electric piano tone with a DynamicsCompressor
 * limiter so volume can be boosted cleanly without digital clipping.
 */
class PianoSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private volume: number = this.loadSavedVolume();

  private loadSavedVolume(): number {
    try {
      const raw = window.localStorage.getItem(VOLUME_STORAGE_KEY);
      if (raw !== null) {
        const parsed = parseFloat(raw);
        if (!Number.isNaN(parsed)) {
          return Math.max(0, Math.min(1.5, parsed));
        }
      }
    } catch {
      // Ignore storage access issues
    }
    return DEFAULT_VOLUME;
  }

  public getVolume(): number {
    return this.volume;
  }

  public setVolume(nextVolume: number): void {
    this.volume = Math.max(0, Math.min(1.5, nextVolume));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.volume * BASE_MASTER_GAIN,
        this.ctx.currentTime,
        0.015
      );
    }
    try {
      window.localStorage.setItem(VOLUME_STORAGE_KEY, String(this.volume));
    } catch {
      // Ignore storage access issues
    }
  }

  private ensureContext(): AudioContext {
    if (!this.ctx || this.ctx.state === 'closed') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      this.ctx = new AudioCtx({ latencyHint: 'interactive' });

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume * BASE_MASTER_GAIN;

      // Soft limiter/compressor prevents clipping even at 150% volume or full chords
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-8, this.ctx.currentTime);
      this.compressor.knee.setValueAtTime(12, this.ctx.currentTime);
      this.compressor.ratio.setValueAtTime(8, this.ctx.currentTime);
      this.compressor.attack.setValueAtTime(0.003, this.ctx.currentTime);
      this.compressor.release.setValueAtTime(0.15, this.ctx.currentTime);

      this.masterGain.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public playNote(midi: number, durationSec = 0.9, velocity = 0.9) {
    if (this.volume <= 0.001) return;
    const ctx = this.ensureContext();
    if (!this.masterGain) return;

    const now = ctx.currentTime;
    const freq = midiToFrequency(midi);

    // Voice gain envelope (punchy piano attack + fuller sustain)
    const voiceGain = ctx.createGain();
    voiceGain.gain.setValueAtTime(0.0001, now);
    voiceGain.gain.linearRampToValueAtTime(velocity * 0.85, now + 0.01);
    voiceGain.gain.exponentialRampToValueAtTime(velocity * 0.38, now + 0.22);
    voiceGain.gain.exponentialRampToValueAtTime(
      0.0008,
      now + Math.max(0.4, durationSec + 0.4)
    );

    // Brighter initial attack that warms up over time like real piano strings
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(10000, freq * 8), now);
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(520, freq * 2.5),
      now + 0.42
    );

    // Blend fundamental + rich 2nd and 3rd harmonics for clarity on phone/laptop speakers
    const osc1 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, now);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, now);
    const g2 = ctx.createGain();
    g2.gain.value = 0.35;

    const osc3 = ctx.createOscillator();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(freq * 3, now);
    const g3 = ctx.createGain();
    g3.gain.value = 0.14;

    osc1.connect(filter);
    osc2.connect(g2);
    g2.connect(filter);
    osc3.connect(g3);
    g3.connect(filter);

    filter.connect(voiceGain);
    voiceGain.connect(this.masterGain);

    const stopTime = now + Math.max(0.45, durationSec + 0.48);
    osc1.start(now);
    osc2.start(now);
    osc3.start(now);
    osc1.stop(stopTime);
    osc2.stop(stopTime);
    osc3.stop(stopTime);
  }

  public playChord(midis: number[], durationSec = 1.1, velocity = 0.8) {
    midis.forEach((m, idx) => {
      // Gentle 12ms micro-roll for natural pianist touch
      setTimeout(() => this.playNote(m, durationSec, velocity), idx * 12);
    });
  }
}

export const pianoSynth = new PianoSynth();
